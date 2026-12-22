/** 追いかけるミサイル。自機のものは敵を、敵のものは自機を追う。 */
import { Vector3 } from 'three';
import { damp } from '../core/math';
import { rotateTowards } from './homing';
import type { Side } from './shots';
import type { HitKind, Target } from './target';

/** ミサイルが追いかける相手。 */
export interface MissileGoal {
  /** 位置。 */
  readonly position: Vector3;
  /** 追いかけ続けてよいか。 */
  readonly alive: boolean;
}

/** ミサイルの性能。 */
export interface MissileSpec {
  /** 最高の速さ。 */
  readonly speed: number;
  /** 曲がる速さの上限（ラジアン毎秒）。 */
  readonly turn: number;
  /** 寿命（秒）。 */
  readonly life: number;
  /** 威力。 */
  readonly damage: number;
  /** 当たり判定の半径。 */
  readonly radius: number;
}

/** 自機のミサイルの性能。 */
export const PLAYER_MISSILE: MissileSpec = { speed: 300, turn: 7.5, life: 4.2, damage: 62, radius: 2 };

/** 敵のミサイルの性能。 */
export const ENEMY_MISSILE: MissileSpec = { speed: 74, turn: 1.15, life: 6.5, damage: 13, radius: 2.4 };

/** 計算用の一時領域。 */
const desired = new Vector3();

/** 追いかけるミサイル。敵のものは撃ち落とせる。 */
export class Missile implements Target {
  /** 位置。 */
  readonly position = new Vector3();
  /** 1 つ前のフレームの位置。 */
  readonly previous = new Vector3();
  /** ワールド座標での速度。 */
  readonly velocity = new Vector3();
  /** 飛んでいる向き。 */
  readonly direction = new Vector3();
  /** 飛んでいるか。 */
  alive = true;
  /** 撃ってからの時間（秒）。 */
  age = 0;
  /** 自機の前進を基準にした現在の速さ。 */
  speed: number;
  /** 撃ち落とされて壊れたか。寿命で消えたときは false のまま。 */
  shotDown = false;

  /**
   * @param side どちらが撃ったか
   * @param spec 性能
   * @param position 撃った位置
   * @param direction 撃った向き
   * @param goal 追いかける相手。いなければ null
   */
  constructor(
    readonly side: Side,
    readonly spec: MissileSpec,
    position: Vector3,
    direction: Vector3,
    public goal: MissileGoal | null,
  ) {
    this.position.copy(position);
    this.previous.copy(position);
    this.direction.copy(direction).normalize();
    this.speed = spec.speed * 0.28;
  }

  /** 当たり判定の半径。 */
  get radius(): number {
    return this.spec.radius;
  }

  /** ロックオンできるか。敵のミサイルだけが対象になる。 */
  get lockable(): boolean {
    return this.side === 'enemy';
  }

  /** 同時にロックオンできる数。 */
  get maxLocks(): number {
    return 1;
  }

  /** 残りの耐久力の割合。1 発で壊れるので、常に 1。 */
  get ratio(): number {
    return 1;
  }

  /** @inheritdoc */
  hit(_damage: number, _at: Vector3, _kind: HitKind): void {
    this.alive = false;
    this.shotDown = true;
  }

  /**
   * 1 フレーム分動かす。
   * @param dt 経過秒数
   * @param carrier 自機の前進の速度
   */
  update(dt: number, carrier: Vector3): void {
    this.age += dt;
    if (this.age > this.spec.life) {
      this.alive = false;
      return;
    }
    if (this.goal && !this.goal.alive) this.goal = null;
    this.speed = damp(this.speed, this.spec.speed, 2.6, dt);
    if (this.goal) {
      desired.copy(this.goal.position).sub(this.position);
      const distance = desired.length();
      if (distance > 0.01) {
        desired.divideScalar(distance);
        // 撃った直後は大きく広がり、だんだん鋭く曲がるようになる
        const eager = this.side === 'player' ? Math.min(1, 0.12 + this.age * 1.9) : 1;
        rotateTowards(this.direction, desired, this.spec.turn * eager * dt);
      }
    }
    this.velocity.copy(this.direction).multiplyScalar(this.speed).add(carrier);
    this.previous.copy(this.position);
    this.position.addScaledVector(this.velocity, dt);
  }
}
