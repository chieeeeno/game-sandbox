/** 敵 1 体の動きと状態。 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, damp } from '../core/math';
import { RailFrame } from '../core/rail';
import type { DogfightBrain } from './dogfight';
import { ENEMY_SPECS, FireControl } from './enemySpecs';
import type { EnemyKind, EnemySpec } from './enemySpecs';
import type { FormationSlot, TimedPath } from './patterns';
import type { HitKind, Target } from './target';
import type { View } from './views';
import type { World } from './world';

/** 敵の動き方。 */
export type Motion =
  /** 自機と一緒に進みながら、決められた道筋を飛ぶ。 */
  | { readonly kind: 'path'; readonly path: TimedPath; readonly slot: FormationSlot }
  /** その場に固定されている。 */
  | { readonly kind: 'anchor'; readonly distance: number; readonly base: Quaternion }
  /** 自由に飛び回る。 */
  | { readonly kind: 'dogfight'; readonly brain: DogfightBrain };

/** 計算用の一時領域。 */
const local = new Vector3();
/** 計算用の一時領域。 */
const ahead = new Vector3();
/** 計算用の一時領域。 */
const facing = new Vector3();
/** 計算用の一時領域。 */
const upward = new Vector3();
/** 計算用の一時領域。 */
const matrix = new Matrix4();
/** 計算用の一時領域。 */
const rotation = new Quaternion();
/** 計算用の一時領域。 */
const frame = new RailFrame();
/** 原点。 */
const ORIGIN = new Vector3();

/** 敵 1 体。 */
export class Enemy implements Target {
  /** 性能。 */
  readonly spec: EnemySpec;
  /** 位置。 */
  readonly position = new Vector3();
  /** 速度。 */
  readonly velocity = new Vector3();
  /** 向き。 */
  readonly quaternion = new Quaternion();
  /** 前方の向き。 */
  readonly heading = new Vector3(0, 0, 1);
  /** 耐久力。 */
  hp: number;
  /** 耐久力の最大値。 */
  readonly maxHp: number;
  /** 生きているか。 */
  alive = true;
  /** 倒されずに立ち去ったか。 */
  escaped = false;
  /** 現れてからの時間（秒）。 */
  age = 0;
  /** 被弾の点滅の強さ。 */
  flash = 0;
  /** 撃つタイミング。 */
  private readonly gun: FireControl | null;
  /** 位置を一度でも決めたか。 */
  private placed = false;

  /**
   * @param kind 種類
   * @param motion 動き方
   * @param view 表示物
   * @param health 耐久力の倍率
   * @param fireRate 撃つ頻度の倍率
   * @param fireOffset 編隊の中で撃つ時刻をずらす時間（秒）
   */
  constructor(
    readonly kind: EnemyKind,
    readonly motion: Motion,
    readonly view: View,
    health: number,
    fireRate: number,
    fireOffset = 0,
  ) {
    this.spec = ENEMY_SPECS[kind];
    this.maxHp = this.spec.hp * health;
    this.hp = this.maxHp;
    this.gun = this.spec.fire ? new FireControl(this.spec.fire, fireRate, fireOffset) : null;
    view.object.scale.setScalar(this.spec.scale);
    // 位置が決まるまでは表示しない
    view.object.visible = false;
  }

  /** 当たり判定の半径。 */
  get radius(): number {
    return this.spec.radius;
  }

  /** ロックオンできるか。出番を待っている間はできない。 */
  get lockable(): boolean {
    return this.placed;
  }

  /** 同時にロックオンできる数。 */
  get maxLocks(): number {
    return this.spec.maxLocks;
  }

  /** 残りの耐久力の割合。 */
  get ratio(): number {
    return clamp(this.hp / this.maxHp, 0, 1);
  }

  /** @inheritdoc */
  hit(damage: number, _at: Vector3, _kind: HitKind): void {
    if (!this.alive || !this.placed) return;
    this.hp -= damage;
    this.flash = 1;
    if (this.hp <= 0) this.alive = false;
  }

  /**
   * 1 フレーム分動かす。
   * @param dt 経過秒数
   * @param world 周りの状況
   */
  update(dt: number, world: World): void {
    this.age += dt;
    this.flash = Math.max(0, this.flash - dt * 9);
    const motion = this.motion;
    if (motion.kind === 'path') this.followPath(dt, world, motion.path, motion.slot);
    else if (motion.kind === 'anchor') this.stayAnchored(dt, world, motion.distance, motion.base);
    else this.fly(dt, world, motion.brain);
    if (!this.placed || !this.alive) return;
    this.updateGun(dt, world);
    const { object } = this.view;
    object.visible = true;
    object.position.copy(this.position);
    object.quaternion.copy(this.quaternion);
    this.view.setFlash(this.flash);
  }

  /**
   * 決められた道筋を飛ぶ。
   * @param dt 経過秒数
   * @param world 周りの状況
   * @param path 道筋
   * @param slot 編隊の中でのずれ
   */
  private followPath(dt: number, world: World, path: TimedPath, slot: FormationSlot): void {
    const time = this.age - slot.delay;
    if (time < 0 || !world.rail) return;
    if (time > path.duration) {
      this.alive = false;
      this.escaped = true;
      return;
    }
    path.evaluate(time, local);
    path.evaluate(Math.min(path.duration, time + 0.12), ahead);
    ahead.sub(local).divideScalar(0.12);
    const previousX = this.position.x;
    const previousY = this.position.y;
    const previousZ = this.position.z;
    world.rail.toWorld(world.railDistance + local.z + slot.z, local.x + slot.x, local.y + slot.y, this.position);
    if (this.placed && dt > 0) {
      this.velocity.set(
        (this.position.x - previousX) / dt,
        (this.position.y - previousY) / dt,
        (this.position.z - previousZ) / dt,
      );
    } else {
      this.velocity.copy(world.carrier);
    }
    // 大きく動いている間は進む向きへ、留まっている間は自機へ機首を向ける
    world.rail.sample(world.railDistance + local.z, frame);
    const pace = ahead.length();
    facing.copy(world.player.position).sub(this.position).normalize();
    if (pace > 26) {
      const blend = clamp((pace - 26) / 40, 0, 1);
      upward
        .copy(frame.right)
        .multiplyScalar(ahead.x)
        .addScaledVector(frame.up, ahead.y)
        .addScaledVector(frame.forward, ahead.z)
        .normalize();
      facing.lerp(upward, blend).normalize();
    }
    this.lookAlong(dt, facing, frame.up, clamp(-ahead.x * 0.014, -0.9, 0.9), this.placed ? 7 : 1000);
    this.placed = true;
  }

  /**
   * その場に留まる。砲台は旋回部分だけを自機へ向ける。
   * @param dt 経過秒数
   * @param world 周りの状況
   * @param distance 置かれた距離
   * @param base 土台の向き
   */
  private stayAnchored(dt: number, world: World, distance: number, base: Quaternion): void {
    this.placed = true;
    this.velocity.set(0, 0, 0);
    this.quaternion.copy(base);
    if (world.rail && world.railDistance > distance + 24) {
      this.alive = false;
      this.escaped = true;
      return;
    }
    const head = this.view.head;
    if (this.kind === 'turret' && head) {
      // 土台を基準にした向きへ直してから、旋回部分を回す
      facing.copy(world.player.position).addScaledVector(world.player.velocity, 0.2).sub(this.position).normalize();
      this.heading.copy(facing);
      facing.applyQuaternion(rotation.copy(base).invert());
      matrix.lookAt(ORIGIN, facing, upward.set(0, 1, 0));
      head.quaternion.slerp(rotation.setFromRotationMatrix(matrix), 1 - Math.exp(-6 * dt));
    } else if (this.kind === 'mine') {
      rotation.setFromAxisAngle(upward.set(0.3, 1, 0.2).normalize(), this.age * 0.9);
      this.quaternion.multiply(rotation);
    }
  }

  /**
   * 自由に飛び回る。
   * @param dt 経過秒数
   * @param world 周りの状況
   * @param brain 判断
   */
  private fly(dt: number, world: World, brain: DogfightBrain): void {
    const before = this.heading.x * this.velocity.z - this.heading.z * this.velocity.x;
    brain.update(dt, this.position, this.heading, world.player.position);
    const speed = damp(this.velocity.length(), brain.speed, 2, dt);
    this.velocity.copy(this.heading).multiplyScalar(speed);
    this.position.addScaledVector(this.velocity, dt);
    this.lookAlong(dt, this.heading, upward.set(0, 1, 0), clamp(before * 0.05, -1, 1), this.placed ? 8 : 1000);
    this.placed = true;
  }

  /**
   * 指定した向きへ機首を向け、傾きを加える。
   * @param dt 経過秒数
   * @param direction 向き
   * @param up 上方向
   * @param bank 傾き
   * @param rate 追従の強さ
   */
  private lookAlong(dt: number, direction: Vector3, up: Vector3, bank: number, rate: number): void {
    // three.js の lookAt は +Z を手前に向けるので、-Z が前になるよう原点から見た向きで計算する
    matrix.lookAt(ORIGIN, direction, up);
    rotation.setFromRotationMatrix(matrix);
    rotation.multiply(TURN.setFromAxisAngle(AXIS_Z, bank));
    this.quaternion.slerp(rotation, 1 - Math.exp(-rate * dt));
    if (this.motion.kind !== 'dogfight') this.heading.set(0, 0, -1).applyQuaternion(this.quaternion);
  }

  /**
   * 撃つ時刻が来ていれば撃つ。
   * @param dt 経過秒数
   * @param world 周りの状況
   */
  private updateGun(dt: number, world: World): void {
    if (!this.gun || !this.spec.fire || !world.player.alive) return;
    if (this.motion.kind === 'dogfight') {
      if (!this.motion.brain.canFire(this.position, this.heading, world.player.position)) return;
    } else {
      // 近すぎる敵や、画面の後ろの敵は撃たない
      const gap = local.copy(this.position).sub(world.player.position).dot(world.forward);
      if (gap < 34 || gap > 330) return;
    }
    if (this.gun.update(dt)) world.enemyFire(this.position, this.spec.fire.shot, this.heading);
  }

  /** 表示物を片付ける。 */
  dispose(): void {
    this.view.release();
  }
}

/** 計算用の一時領域。 */
const TURN = new Quaternion();
/** 前後の軸。 */
const AXIS_Z = new Vector3(0, 0, 1);
