/** 得点と星。 */
import { CHAIN_BONUS, SPARE_BONUS } from './balance';

/** もらった星の数。0 はまだクリアしていない。 */
export type Stars = 0 | 1 | 2 | 3;

/** 1 ステージの結果。 */
export interface StageResult {
  /** クリアしたか。 */
  readonly cleared: boolean;
  /** 残ったもちうさのボーナスを含む得点。 */
  readonly score: number;
  /** 残ったもちうさのボーナス。 */
  readonly bonus: number;
  /** 星の数。 */
  readonly stars: Stars;
}

/** 得点から星の数を決める。クリアしていれば必ず 1 つはもらえる。 */
export function starsFor(score: number, thresholds: readonly [number, number]): Exclude<Stars, 0> {
  return score >= thresholds[1] ? 3 : score >= thresholds[0] ? 2 : 1;
}

/**
 * 「れんさ」のボーナス。1 匹のもちうさでまとめて倒すほど、1 ひきごとに増えていく。
 * @param count その 1 匹で倒したたぬきの数
 */
export function chainBonus(count: number): number {
  return Math.max(0, count - 1) * CHAIN_BONUS;
}

/** 次の星までに足りない得点。もう 3 つ取っていれば null。 */
export function pointsToNextStar(score: number, thresholds: readonly [number, number]): { readonly stars: 2 | 3; readonly points: number } | null {
  const stars = starsFor(score, thresholds);
  return stars === 3 ? null : stars === 2 ? { stars: 3, points: thresholds[1] - score } : { stars: 2, points: thresholds[0] - score };
}

/** 結果をまとめる。 */
export function summarize(cleared: boolean, earned: number, spare: number, thresholds: readonly [number, number]): StageResult {
  const bonus = cleared ? spare * SPARE_BONUS : 0;
  const score = earned + bonus;
  return { cleared, score, bonus, stars: cleared ? starsFor(score, thresholds) : 0 };
}
