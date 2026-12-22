/**
 * 自機の操縦。
 *
 * 道中はレールに沿って自動で前へ進み（RailFlight）、
 * ボス戦では好きな向きに飛び回れる（ArenaFlight）。
 */
import { Euler, Quaternion, Vector3 } from 'three';
import { clamp, damp, smoothstep, wrapAngle } from '../core/math';
import { Rail, RailFrame } from '../core/rail';
import { RAIL_WINDOW } from './balance';
import type { Player } from './player';

/** 操縦に必要な操作内容。 */
export interface FlightControl {
  /** 左右の操作（右が正）。 */
  readonly steerX: number;
  /** 上下の操作（上が正）。 */
  readonly steerY: number;
  /** マウスで操作しているときの、画面上の位置（-1〜1）。それ以外は null。 */
  readonly pointer: { readonly x: number; readonly y: number } | null;
  /** マウスが指している先のワールド座標。それ以外は null。 */
  readonly aimPoint: Vector3 | null;
}

/** 計算用の一時領域。 */
const turn = new Quaternion();
/** 計算用の一時領域。 */
const euler = new Euler(0, 0, 0, 'YXZ');
/** 計算用の一時領域。 */
const vector = new Vector3();

/** レールに沿った飛行。 */
export class RailFlight {
  /** レールの上を進んだ距離。 */
  distance = 0;
  /** 中心からの左右のずれ。 */
  x = 0;
  /** 中心からの上下のずれ。 */
  y = 0;
  /** 左右の速さ。 */
  vx = 0;
  /** 上下の速さ。 */
  vy = 0;
  /** 機首の左右の向き（右が負）。 */
  yaw = 0;
  /** 機首の上下の向き（上が正）。 */
  pitch = 0;
  /** 現在の前進の速さ。 */
  speed: number;
  /** 演出などで変える速さの倍率。 */
  factor = 1;
  /** 現在地点でのレールの向き。 */
  readonly frame = new RailFrame();
  /** 前進による速度。敵や弾もこの速度に乗って動く。 */
  readonly carrier = new Vector3();

  /**
   * @param rail 進むレール
   * @param cruise 通常の前進の速さ
   */
  constructor(
    readonly rail: Rail,
    readonly cruise: number,
  ) {
    this.speed = cruise;
    rail.sample(0, this.frame);
  }

  /**
   * 指定した場所から始める。
   * @param distance 進んだ距離
   */
  reset(distance: number): void {
    this.distance = distance;
    this.x = this.y = this.vx = this.vy = this.yaw = this.pitch = 0;
    this.speed = this.cruise * this.factor;
    this.rail.sample(distance, this.frame);
  }

  /**
   * 1 フレーム分動かし、自機の位置と向きを書き込む。
   * @param dt 経過秒数
   * @param control 操作内容
   * @param player 自機
   */
  update(dt: number, control: FlightControl, player: Player): void {
    const target = this.cruise * this.factor * (player.boosting ? 1.65 : player.braking ? 0.55 : 1);
    this.speed = damp(this.speed, target, 3.2, dt);
    this.distance += this.speed * dt;
    this.rail.sample(this.distance, this.frame);
    this.carrier.copy(this.frame.forward).multiplyScalar(this.speed);

    let steerX = control.steerX;
    let steerY = control.steerY;
    if (control.pointer) {
      // マウスの指す位置まで自機を寄せる
      steerX = clamp((control.pointer.x * RAIL_WINDOW.x * 1.1 - this.x) / 7, -1, 1);
      steerY = clamp((control.pointer.y * RAIL_WINDOW.y * 1.15 - this.y) / 5, -1, 1);
    }
    const agility = player.rolling ? 1.5 : 1;
    this.vx = damp(this.vx, steerX * 31 * agility, 7.5, dt);
    this.vy = damp(this.vy, steerY * 25 * agility, 7.5, dt);
    this.x = clamp(this.x + this.vx * dt, -RAIL_WINDOW.x, RAIL_WINDOW.x);
    this.y = clamp(this.y + this.vy * dt, -RAIL_WINDOW.y, RAIL_WINDOW.y);
    if (Math.abs(this.x) >= RAIL_WINDOW.x) this.vx = 0;
    if (Math.abs(this.y) >= RAIL_WINDOW.y) this.vy = 0;

    const { frame } = this;
    player.position.copy(frame.position).addScaledVector(frame.right, this.x).addScaledVector(frame.up, this.y);
    player.velocity.copy(this.carrier).addScaledVector(frame.right, this.vx).addScaledVector(frame.up, this.vy);

    let yaw = -steerX * 0.36;
    let pitch = steerY * 0.3;
    if (control.aimPoint) {
      // マウスでは、指した先へそのまま撃てるように機首を向ける
      vector.copy(control.aimPoint).sub(player.position).normalize();
      yaw = clamp(-Math.asin(clamp(vector.dot(frame.right), -1, 1)), -0.6, 0.6);
      pitch = clamp(Math.asin(clamp(vector.dot(frame.up), -1, 1)), -0.5, 0.5);
    }
    const follow = control.aimPoint ? 16 : 7;
    this.yaw = damp(this.yaw, yaw, follow, dt);
    this.pitch = damp(this.pitch, pitch, follow, dt);
    player.bank = damp(player.bank, clamp(-this.vx * 0.027, -0.85, 0.85), 8, dt);

    turn.setFromEuler(euler.set(this.pitch, this.yaw, 0));
    player.forward.set(0, 0, -1).applyQuaternion(turn).applyQuaternion(frame.quaternion);
    player.aim.copy(player.forward);
    turn.setFromEuler(euler.set(this.pitch, this.yaw, player.bank + player.rollAngle));
    player.quaternion.copy(frame.quaternion).multiply(turn);
  }
}

/** 自由に飛び回る飛行。 */
export class ArenaFlight {
  /** 機首の左右の向き（ラジアン）。 */
  yaw = 0;
  /** 機首の上下の向き（ラジアン）。 */
  pitch = 0;
  /** 左右に曲がる速さ（ラジアン毎秒）。 */
  yawRate = 0;
  /** 上下に曲がる速さ（ラジアン毎秒）。 */
  pitchRate = 0;
  /** 前進の速さ。 */
  speed: number;
  /** 戦域の外へ出て、自動で戻っている最中か。 */
  returning = false;
  /** 操作していない時間（秒）。 */
  private idle = 0;

  /**
   * @param center 戦域の中心
   * @param radius 戦域の半径
   * @param cruise 通常の速さ
   */
  constructor(
    readonly center: Vector3,
    readonly radius: number,
    readonly cruise = 66,
  ) {
    this.speed = cruise;
  }

  /**
   * 指定した向きで飛び始める。
   * @param forward 機首の向き
   */
  begin(forward: Vector3): void {
    this.yaw = Math.atan2(-forward.x, -forward.z);
    this.pitch = Math.asin(clamp(forward.y, -1, 1));
    this.yawRate = 0;
    this.pitchRate = 0;
    this.returning = false;
  }

  /**
   * 指定した場所へ向かうための操作量を求める。
   * @param from 現在の位置
   * @param target 向かう場所
   * @param strength 操作の強さの上限
   * @returns 左右と上下の操作量
   */
  steerTowards(from: Vector3, target: Vector3, strength: number): { x: number; y: number } {
    vector.copy(target).sub(from).normalize();
    const yawError = wrapAngle(Math.atan2(-vector.x, -vector.z) - this.yaw);
    const pitchError = Math.asin(clamp(vector.y, -1, 1)) - this.pitch;
    return {
      x: clamp(-yawError * 2.2, -strength, strength),
      y: clamp(pitchError * 2.2, -strength, strength),
    };
  }

  /**
   * 1 フレーム分動かし、自機の位置と向きを書き込む。
   * @param dt 経過秒数
   * @param control 操作内容
   * @param player 自機
   * @param assist 機首を向ける補助の対象。補助しないときは null
   */
  update(dt: number, control: FlightControl, player: Player, assist: Vector3 | null): void {
    let steerX = control.steerX;
    let steerY = control.steerY;
    if (control.pointer) {
      const shape = (v: number): number => Math.sign(v) * smoothstep(0.05, 0.85, Math.abs(v));
      steerX = shape(control.pointer.x);
      steerY = shape(control.pointer.y);
    }
    const touching = Math.hypot(steerX, steerY) > 0.08;
    this.idle = touching ? 0 : this.idle + dt;

    const away = player.position.distanceTo(this.center);
    if (away > this.radius) this.returning = true;
    if (this.returning) {
      const auto = this.steerTowards(player.position, this.center, 1);
      steerX = auto.x;
      steerY = auto.y;
      if (away < this.radius * 0.88) this.returning = false;
    } else if (assist && this.idle > 0.3) {
      // 手を離している間だけ、敵の方へゆっくり機首を向ける
      const auto = this.steerTowards(player.position, assist, 0.5);
      steerX = auto.x;
      steerY = auto.y;
    }

    // 減速すると小回りが利き、加速すると大回りになる
    const agility = (player.braking ? 1.5 : player.boosting ? 0.78 : 1) * (this.returning ? 1.4 : 1);
    this.yawRate = damp(this.yawRate, -steerX * 1.25 * agility, 5.5, dt);
    this.pitchRate = damp(this.pitchRate, steerY * 1.05 * agility, 5.5, dt);
    this.yaw = wrapAngle(this.yaw + this.yawRate * dt);
    this.pitch = clamp(this.pitch + this.pitchRate * dt, -1.3, 1.3);
    if (Math.abs(this.pitch) >= 1.3) this.pitchRate = 0;

    const target = this.cruise * (player.boosting ? 1.95 : player.braking ? 0.5 : 1);
    this.speed = damp(this.speed, target, 2.8, dt);
    turn.setFromEuler(euler.set(this.pitch, this.yaw, 0));
    player.forward.set(0, 0, -1).applyQuaternion(turn);
    player.velocity.copy(player.forward).multiplyScalar(this.speed);
    if (player.rolling) {
      // 回避中は横へ滑る
      player.velocity.addScaledVector(vector.set(1, 0, 0).applyQuaternion(turn), player.rollDirection * 46);
    }
    player.position.addScaledVector(player.velocity, dt);
    player.bank = damp(player.bank, clamp(this.yawRate * 0.78, -1.15, 1.15), 6, dt);
    player.quaternion.setFromEuler(euler.set(this.pitch, this.yaw, player.bank + player.rollAngle));
    if (control.aimPoint && !this.returning) player.aim.copy(control.aimPoint).sub(player.position).normalize();
    else player.aim.copy(player.forward);
  }
}
