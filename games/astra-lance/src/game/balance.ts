/** 難しさや手触りを決める数値。調整するときは、まずここを見る。 */
import type { Difficulty } from '../core/storage';

/** 難易度ごとの倍率。 */
export interface DifficultyTuning {
  /** 自機が受けるダメージの倍率。 */
  readonly damage: number;
  /** 敵の弾の速さの倍率。 */
  readonly shotSpeed: number;
  /** 敵が撃つ頻度の倍率。 */
  readonly fireRate: number;
  /** 敵の耐久力の倍率。 */
  readonly health: number;
  /** 照準の補助の強さの倍率。 */
  readonly assist: number;
  /** 得点の倍率。 */
  readonly score: number;
}

/** 難易度ごとの設定。 */
export const DIFFICULTY_TUNING: Readonly<Record<Difficulty, DifficultyTuning>> = {
  easy: { damage: 0.55, shotSpeed: 0.82, fireRate: 0.7, health: 0.8, assist: 1.35, score: 0.8 },
  normal: { damage: 1, shotSpeed: 1, fireRate: 1, health: 1, assist: 1, score: 1 },
  hard: { damage: 1.4, shotSpeed: 1.16, fireRate: 1.35, health: 1.2, assist: 0.8, score: 1.4 },
};

/** 自機の数値。 */
export const PLAYER = {
  /** 耐久力の最大値。 */
  maxHp: 100,
  /** 当たり判定の半径。 */
  radius: 1.7,
  /** 被弾した後に無敵になる時間（秒）。 */
  invulnerableTime: 0.9,
  /** 回避行動の長さ（秒）。 */
  rollTime: 0.62,
  /** 回避行動の後、次に使えるまでの時間（秒）。 */
  rollCooldown: 0.4,
  /** 回避中に敵の弾を弾く半径。 */
  deflectRadius: 6.5,
  /** 持てるミサイルの最大数（最初の状態）。 */
  missiles: 8,
  /** 持てるミサイルの最大数の上限。 */
  missilesLimit: 12,
  /** ミサイル 1 発が補充されるまでの時間（秒）。 */
  missileReload: 0.85,
  /** 機銃の段階の上限。 */
  maxGunLevel: 3,
} as const;

/** 機銃の段階ごとの数値。 */
export const GUN_LEVELS = [
  { interval: 0.095, damage: 9, barrels: 2 },
  { interval: 0.085, damage: 11, barrels: 2 },
  { interval: 0.075, damage: 11, barrels: 4 },
] as const;

/** 機銃の弾の速さ。 */
export const GUN_SHOT_SPEED = 460;

/** ミサイル 1 発の威力。 */
export const MISSILE_DAMAGE = 62;

/** ロックオンの数値。 */
export const LOCK_ON = {
  /** 狙える角度（ラジアン）。 */
  cone: 0.2,
  /** 狙える距離。 */
  range: 420,
  /** 次の敵を捉えるまでの時間（秒）。 */
  interval: 0.085,
} as const;

/** レール上で自機が動ける範囲（中心からの距離）。 */
export const RAIL_WINDOW = { x: 19, y: 11 } as const;
