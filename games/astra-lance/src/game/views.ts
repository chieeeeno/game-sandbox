/** ゲームの計算と表示物をつなぐ約束。テストでは表示のない代わりを使う。 */
import { Object3D } from 'three';
import type { PickupKind } from './director';
import type { EnemyKind } from './enemySpecs';

/** 表示物。 */
export interface View {
  /** 場面に置かれるもの。 */
  readonly object: Object3D;
  /** 砲台の旋回部分のように、別に動く部分。なければ null。 */
  readonly head: Object3D | null;
  /**
   * 被弾時の点滅の強さを変える。
   * @param value 強さ（0〜1）
   */
  setFlash(value: number): void;
  /** 使い終わったことを伝える。 */
  release(): void;
}

/** 表示物を用意する。 */
export interface ViewFactory {
  /**
   * 敵の表示物を用意する。
   * @param kind 敵の種類
   */
  enemy(kind: EnemyKind): View;
  /**
   * 品物の表示物を用意する。
   * @param kind 品物の種類
   */
  pickup(kind: PickupKind): View;
}

/**
 * 何も表示しない代わりの表示物を作る。
 * @returns 表示物
 */
export function createEmptyView(): View {
  return { object: new Object3D(), head: new Object3D(), setFlash: () => undefined, release: () => undefined };
}

/** 何も表示しない代わり。テストで使う。 */
export const EMPTY_VIEWS: ViewFactory = { enemy: createEmptyView, pickup: createEmptyView };
