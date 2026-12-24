/** カメラの動き。自機を追いかけ、加速や衝撃を画面の揺れや画角で伝える。 */
import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { clamp, damp, valueNoise3 } from '../core/math';
import { RailFrame } from '../core/rail';
import type { ArenaFlight, RailFlight } from './flight';
import type { Player } from './player';

/** 横方向に見える角度の目標（ラジアン）。 */
const HORIZONTAL_FOV = (94 * Math.PI) / 180;

/**
 * 画面の縦横比から、縦の画角を決める。横長の画面ほど縦の画角を狭くして、横の見える範囲をそろえる。
 * @param aspect 横と縦の比
 * @returns 縦の画角（度）
 */
export function verticalFov(aspect: number): number {
  const fov = (2 * Math.atan(Math.tan(HORIZONTAL_FOV / 2) / aspect) * 180) / Math.PI;
  return clamp(fov, 50, 74);
}

/** 計算用の一時領域。 */
const target = new Vector3();
/** 計算用の一時領域。 */
const goal = new Quaternion();
/** 計算用の一時領域。 */
const tilt = new Quaternion();
/** 計算用の一時領域。 */
const matrix = new Matrix4();
/** 前後の軸。 */
const AXIS_Z = new Vector3(0, 0, 1);

/** 自機を追うカメラ。 */
export class CameraRig {
  /** 揺れの残り（0〜1）。 */
  trauma = 0;
  /** レール上でのカメラの左右のずれ。 */
  private x = 0;
  /** レール上でのカメラの上下のずれ。 */
  private y = 0;
  /** カメラの傾き。 */
  private roll = 0;
  /** 加速による引き。 */
  private pull = 0;
  /** ボス戦でのカメラの向き。 */
  private readonly rotation = new Quaternion();
  /** 経過時間（秒）。 */
  private time = 0;
  /** 手前のレールの枠。 */
  private readonly behind = new RailFrame();
  /** 奥のレールの枠。 */
  private readonly ahead = new RailFrame();

  /**
   * @param camera 動かすカメラ
   */
  constructor(private readonly camera: PerspectiveCamera) {}

  /**
   * 画面を揺らす。
   * @param amount 強さ（0〜1）
   */
  shake(amount: number): void {
    this.trauma = clamp(this.trauma + amount, 0, 1);
  }

  /**
   * レール上の自機を追う。
   * @param dt 経過秒数
   * @param flight 操縦の状態
   * @param player 自機
   */
  followRail(dt: number, flight: RailFlight, player: Player): void {
    this.x = damp(this.x, flight.x * 0.7, 5.5, dt);
    // 上下は画面が狭いので、左右より速く追いかける
    this.y = damp(this.y, flight.y * 0.74, 9, dt);
    this.pull = damp(this.pull, player.thrust, 4, dt);
    const distance = 15.5 + this.pull * 3.6;
    const { rail } = flight;
    const behind = rail.sample(flight.distance - distance, this.behind);
    const ahead = rail.sample(flight.distance + 58, this.ahead);
    this.camera.position
      .copy(behind.position)
      .addScaledVector(behind.right, this.x)
      // 下へ動いたときほど低い位置から見て、自機が画面の下に外れないようにする
      .addScaledVector(behind.up, this.y * 1.1 + 3.4);
    target
      .copy(ahead.position)
      .addScaledVector(ahead.right, this.x * 0.86 + flight.x * 0.1)
      .addScaledVector(ahead.up, this.y * 0.86 + flight.y * 0.1);
    matrix.lookAt(this.camera.position, target, behind.up);
    this.camera.quaternion.setFromRotationMatrix(matrix);
    // 曲がり道では、道に合わせて画面を少し傾ける
    this.roll = damp(this.roll, -flight.vx * 0.0024 - rail.turnRate(flight.distance, 90) * 0.42, 4, dt);
    this.finish(dt);
  }

  /**
   * 自由に飛ぶ自機を追う。
   * @param dt 経過秒数
   * @param flight 操縦の状態
   * @param player 自機
   */
  followArena(dt: number, flight: ArenaFlight, player: Player): void {
    this.pull = damp(this.pull, player.thrust, 4, dt);
    matrix.lookAt(target.set(0, 0, 0), player.forward, this.behind.up.set(0, 1, 0));
    goal.setFromRotationMatrix(matrix);
    this.rotation.slerp(goal, 1 - Math.exp(-5.2 * dt));
    this.camera.quaternion.copy(this.rotation);
    this.camera.position
      .set(0, 4.3, 17.5 + this.pull * 4.5)
      .applyQuaternion(this.rotation)
      .add(player.position);
    this.roll = damp(this.roll, flight.yawRate * 0.16, 4, dt);
    this.finish(dt);
  }

  /**
   * 次に追うときに急に動かないよう、現在のカメラの状態を引き継ぐ。
   * @param forward 自機の向き。省略すると現在のカメラの向きを使う
   */
  align(forward?: Vector3): void {
    this.x = 0;
    this.y = 0;
    this.roll = 0;
    if (forward) {
      matrix.lookAt(target.set(0, 0, 0), forward, this.behind.up.set(0, 1, 0));
      this.rotation.setFromRotationMatrix(matrix);
    } else {
      this.rotation.copy(this.camera.quaternion);
    }
  }

  /**
   * 傾き・揺れ・画角を加えて仕上げる。
   * @param dt 経過秒数
   */
  finish(dt: number): void {
    this.time += dt;
    this.camera.quaternion.multiply(tilt.setFromAxisAngle(AXIS_Z, this.roll));
    this.applyShake(dt);
    const fov = verticalFov(this.camera.aspect) * (1 + Math.max(0, this.pull) * 0.2 - Math.max(0, -this.pull) * 0.06);
    if (Math.abs(fov - this.camera.fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.updateMatrixWorld();
  }

  /**
   * 揺れを加え、少しずつ収める。
   * @param dt 経過秒数
   */
  applyShake(dt: number): void {
    if (this.trauma <= 0) return;
    const power = this.trauma * this.trauma;
    const wave = (seed: number): number => valueNoise3(this.time * 26, seed, 0) * 2 - 1;
    this.camera.translateX(wave(1) * power * 0.9);
    this.camera.translateY(wave(2) * power * 0.9);
    this.camera.quaternion.multiply(tilt.setFromAxisAngle(AXIS_Z, wave(3) * power * 0.05));
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
  }
}
