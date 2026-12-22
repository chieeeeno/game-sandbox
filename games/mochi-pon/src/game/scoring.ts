/** 得点と星。 */
import { SPARE_BONUS } from './balance';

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

/** 結果をまとめる。 */
export function summarize(cleared: boolean, earned: number, spare: number, thresholds: readonly [number, number]): StageResult {
  const bonus = cleared ? spare * SPARE_BONUS : 0;
  const score = earned + bonus;
  return { cleared, score, bonus, stars: cleared ? starsFor(score, thresholds) : 0 };
}
