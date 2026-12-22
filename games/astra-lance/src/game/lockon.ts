/**
 * ミサイルのロックオン。
 *
 * ボタンを押している間、照準に入った敵を次々に捉え、離すと一斉に撃つ。
 */
import { Vector3 } from 'three';
import { LOCK_ON } from './balance';

/** ロックオンできる相手。 */
export interface LockTarget {
  /** 位置。 */
  readonly position: Vector3;
  /** 生きているか。 */
  readonly alive: boolean;
  /** 今ロックオンできる状態か。 */
  readonly lockable: boolean;
  /** 同時に何発まで重ねて狙えるか。 */
  readonly maxLocks: number;
  /** 半径。 */
  readonly radius: number;
}

/** 1 回の更新で起きたこと。 */
export interface LockResult<T> {
  /** 新しく捉えた相手。 */
  readonly added: T | null;
  /** 撃つ相手の一覧。ボタンを離した瞬間だけ入る。 */
  readonly launch: readonly T[] | null;
  /** ボタンを離したが、誰も捉えていなかった。 */
  readonly empty: boolean;
}

/** ロックオンの状態を管理する。 */
export class LockOnSystem<T extends LockTarget> {
  /** 現在捉えている相手。重ねて狙った分だけ同じ相手が並ぶ。 */
  readonly locks: T[] = [];
  /** 次に捉えられるまでの残り時間（秒）。 */
  private wait = 0;
  /** 前回の更新でボタンが押されていたか。 */
  private wasHolding = false;
  /** 計算用の一時領域。 */
  private readonly offset = new Vector3();

  /**
   * 状態を進める。
   * @param dt 経過秒数
   * @param holding ボタンを押しているか
   * @param origin 自機の位置
   * @param aim 照準の向き（長さ 1）
   * @param targets 相手の候補
   * @param capacity 今撃てる最大の数
   * @param cone 捉えられる角度（ラジアン）
   * @returns 起きたこと
   */
  update(
    dt: number,
    holding: boolean,
    origin: Vector3,
    aim: Vector3,
    targets: Iterable<T>,
    capacity: number,
    cone: number = LOCK_ON.cone,
  ): LockResult<T> {
    for (let i = this.locks.length - 1; i >= 0; i--) {
      const target = this.locks[i] as T;
      if (!target.alive || !target.lockable) this.locks.splice(i, 1);
    }
    if (!holding) {
      const released = this.wasHolding;
      this.wasHolding = false;
      this.wait = 0;
      if (!released) return { added: null, launch: null, empty: false };
      const launch = this.locks.splice(0);
      return { added: null, launch: launch.length > 0 ? launch : null, empty: launch.length === 0 };
    }
    this.wasHolding = true;
    this.wait -= dt;
    if (this.wait > 0 || this.locks.length >= capacity) return { added: null, launch: null, empty: false };
    const target = this.pick(origin, aim, targets, cone);
    if (!target) return { added: null, launch: null, empty: false };
    this.locks.push(target);
    this.wait = LOCK_ON.interval;
    return { added: target, launch: null, empty: false };
  }

  /** 捉えている相手をすべて外す。 */
  clear(): void {
    this.locks.length = 0;
    this.wasHolding = false;
    this.wait = 0;
  }

  /**
   * 次に捉える相手を選ぶ。まだ狙っていない相手を優先する。
   * @param origin 自機の位置
   * @param aim 照準の向き
   * @param targets 相手の候補
   * @param cone 捉えられる角度
   * @returns 選んだ相手。いなければ null
   */
  private pick(origin: Vector3, aim: Vector3, targets: Iterable<T>, cone: number): T | null {
    let best: T | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const target of targets) {
      if (!target.alive || !target.lockable) continue;
      const already = this.locks.reduce((n, lock) => (lock === target ? n + 1 : n), 0);
      if (already >= target.maxLocks) continue;
      this.offset.copy(target.position).sub(origin);
      const distance = this.offset.length();
      if (distance > LOCK_ON.range || distance < 1) continue;
      const angle = Math.acos(Math.min(1, this.offset.dot(aim) / distance)) - Math.atan(target.radius / distance) * 0.7;
      if (angle > cone) continue;
      const score = angle + distance * 0.0004 + already * 10;
      if (score < bestScore) {
        bestScore = score;
        best = target;
      }
    }
    return best;
  }
}
