/** 得点・連続撃墜・評価の計算。 */
import { clamp } from '../core/math';
import type { Rank } from '../core/storage';

/** 連続撃墜が途切れるまでの時間（秒）。 */
export const CHAIN_WINDOW = 3.2;

/** ステージの結果。 */
export interface StageResult {
  /** 得点の合計。 */
  readonly score: number;
  /** 撃墜した数。 */
  readonly kills: number;
  /** 出てきた敵の数。 */
  readonly spawned: number;
  /** 最も長い連続撃墜。 */
  readonly maxChain: number;
  /** 受けたダメージの合計。 */
  readonly damageTaken: number;
  /** やり直した回数。 */
  readonly retries: number;
  /** かかった時間（秒）。 */
  readonly time: number;
  /** 撃墜率のボーナス。 */
  readonly killBonus: number;
  /** 被弾の少なさのボーナス。 */
  readonly safetyBonus: number;
  /** 評価。 */
  readonly rank: Rank;
}

/** やり直しのために控えておく値。 */
export interface ScoreSnapshot {
  /** 得点。 */
  readonly score: number;
  /** 撃墜した数。 */
  readonly kills: number;
  /** 出てきた敵の数。 */
  readonly spawned: number;
}

/** 得点を数える。 */
export class ScoreKeeper {
  /** 現在の得点。 */
  score = 0;
  /** 現在の連続撃墜の数。 */
  chain = 0;
  /** 最も長い連続撃墜。 */
  maxChain = 0;
  /** 撃墜した数。 */
  kills = 0;
  /** 出てきた敵の数。 */
  spawned = 0;
  /** 受けたダメージの合計。 */
  damageTaken = 0;
  /** やり直した回数。 */
  retries = 0;
  /** かかった時間（秒）。 */
  time = 0;
  /** 連続撃墜が途切れるまでの残り時間（秒）。 */
  private chainTime = 0;

  /**
   * @param multiplier 難易度による得点の倍率
   */
  constructor(private readonly multiplier = 1) {}

  /** 連続撃墜による倍率。5 機ごとに 0.5 倍ずつ増える。 */
  get chainMultiplier(): number {
    return Math.min(4, 1 + Math.floor(this.chain / 5) * 0.5);
  }

  /** 連続撃墜の残り時間の割合（0〜1）。 */
  get chainRatio(): number {
    return this.chain > 0 ? clamp(this.chainTime / CHAIN_WINDOW, 0, 1) : 0;
  }

  /**
   * 時間を進める。
   * @param dt 経過秒数
   */
  update(dt: number): void {
    this.time += dt;
    if (this.chain === 0) return;
    this.chainTime -= dt;
    if (this.chainTime <= 0) this.chain = 0;
  }

  /**
   * 撃墜を記録する。
   * @param base 敵の基本点
   * @param counted 撃墜数に含めるか。撃ち落としたミサイルやボスの部品は、連続撃墜だけに数える
   * @returns 実際に入った点
   */
  addKill(base: number, counted = true): number {
    if (counted) this.kills++;
    this.chain++;
    this.chainTime = CHAIN_WINDOW;
    this.maxChain = Math.max(this.maxChain, this.chain);
    return this.add(base * this.chainMultiplier);
  }

  /**
   * 撃墜以外の得点を足す。
   * @param base 基本点
   * @returns 実際に入った点
   */
  add(base: number): number {
    const points = Math.round(base * this.multiplier);
    this.score += points;
    return points;
  }

  /**
   * 現在の値を控える。
   * @returns 控えた値
   */
  snapshot(): ScoreSnapshot {
    return { score: this.score, kills: this.kills, spawned: this.spawned };
  }

  /**
   * 控えた値に戻し、やり直しの回数を増やす。被弾の記録は戻さない。
   * @param saved 控えた値
   */
  retryFrom(saved: ScoreSnapshot): void {
    this.score = saved.score;
    this.kills = saved.kills;
    this.spawned = saved.spawned;
    this.chain = 0;
    this.retries++;
  }

  /** 撃墜率（0〜1）。 */
  get killRate(): number {
    return this.spawned > 0 ? clamp(this.kills / this.spawned, 0, 1) : 0;
  }

  /**
   * ステージの結果をまとめる。
   * @returns 結果
   */
  finish(): StageResult {
    const killBonus = Math.round(this.killRate * 10000 * this.multiplier);
    const safetyBonus = Math.round(clamp(1 - this.damageTaken / 300, 0, 1) * 8000 * this.multiplier);
    return {
      score: this.score + killBonus + safetyBonus,
      kills: this.kills,
      spawned: this.spawned,
      maxChain: this.maxChain,
      damageTaken: Math.round(this.damageTaken),
      retries: this.retries,
      time: this.time,
      killBonus,
      safetyBonus,
      rank: evaluateRank(this.killRate, this.damageTaken, this.retries),
    };
  }
}

/**
 * 撃墜率・被弾・やり直しの回数から評価を決める。
 * @param killRate 撃墜率（0〜1）
 * @param damageTaken 受けたダメージの合計
 * @param retries やり直した回数
 * @returns 評価
 */
export function evaluateRank(killRate: number, damageTaken: number, retries: number): Rank {
  const points = killRate * 70 + clamp(1 - damageTaken / 320, 0, 1) * 30 - retries * 15;
  if (points >= 84) return 'S';
  if (points >= 70) return 'A';
  if (points >= 54) return 'B';
  if (points >= 36) return 'C';
  return 'D';
}
