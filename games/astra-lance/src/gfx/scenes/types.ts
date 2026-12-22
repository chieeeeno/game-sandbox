/** ステージの景色に共通の約束。 */
import type { Group, PerspectiveCamera, Vector3 } from 'three';
import type { Obstacle } from '../../game/collision';
import type { LightingTheme } from '../graphics';
import type { SkyTheme } from '../sky/sky';

/** 毎フレーム渡される状況。 */
export interface SceneState {
  /** 経過秒数。 */
  readonly dt: number;
  /** 経過時間（秒）。 */
  readonly time: number;
  /** 自機のレール上の距離。 */
  readonly distance: number;
  /** 自機の位置。 */
  readonly player: Vector3;
  /** カメラ。 */
  readonly camera: PerspectiveCamera;
}

/** 画面全体の色調。 */
export interface Grade {
  /** 露出。 */
  readonly exposure: number;
  /** 彩度。 */
  readonly saturation: number;
  /** 明暗の差。 */
  readonly contrast: number;
  /** 光のにじみ。 */
  readonly bloom: number;
  /** 全体に掛ける色。 */
  readonly tint: readonly [number, number, number];
  /** 流れる塵の色。 */
  readonly dust: number;
}

/** 空・明かり・色調の一式。 */
export interface Atmosphere {
  /** 空。 */
  readonly sky: SkyTheme;
  /** 明かり。 */
  readonly lighting: LightingTheme;
  /** 色調。 */
  readonly grade: Grade;
}

/** ステージの景色。 */
export interface StageScene {
  /** 場面に置く表示物。 */
  readonly group: Group;
  /** 自機や弾が当たる物。 */
  readonly obstacles: Obstacle[];
  /**
   * 毎フレームの動きを進める。
   * @param state 状況
   */
  update(state: SceneState): void;
  /**
   * ステージの進行係からの合図を受け取る。
   * @param name 合図の名前
   */
  cue(name: string): void;
  /** 使い終わった資源を解放する。 */
  dispose(): void;
}
