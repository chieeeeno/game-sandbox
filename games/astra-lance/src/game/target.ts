/** 撃てる相手（敵・敵のミサイル・ボスの部品）に共通の約束。 */
import type { Vector3 } from 'three';

/** 何で攻撃されたか。 */
export type HitKind = 'gun' | 'missile' | 'ram';

/** 撃てる相手。 */
export interface Target {
  /** 位置。 */
  readonly position: Vector3;
  /** 速度。 */
  readonly velocity: Vector3;
  /** 当たり判定の半径。 */
  readonly radius: number;
  /** 生きているか。 */
  readonly alive: boolean;
  /** 今ロックオンできる状態か。 */
  readonly lockable: boolean;
  /** 同時に何発までロックオンできるか。 */
  readonly maxLocks: number;
  /** 残りの耐久力の割合（0〜1）。 */
  readonly ratio: number;
  /**
   * 攻撃を受ける。
   * @param damage 威力
   * @param at 当たった位置
   * @param kind 攻撃の種類
   */
  hit(damage: number, at: Vector3, kind: HitKind): void;
}
