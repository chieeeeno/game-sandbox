/** 得点とコイン。 */
import { FEVER } from './balance';

/** パンのレベルごとの、1 つの点。 */
export function basePoints(level: number): number {
  return 200 + (level - 1) * 25;
}

/** 長くつなぐほど、1 つあたりの点が高くなる。3 つなら 1 倍。 */
export function chainBonus(count: number): number {
  const extra = Math.max(0, count - 3);
  return 1 + extra * 0.25 + extra * extra * 0.035;
}

/** コンボが続くほど高くなる。50 コンボで 2 倍になり、そこからは変わらない。 */
export function comboBonus(combo: number): number {
  return 1 + Math.min(combo, 50) * 0.02;
}

/** 消したときの点。切りのよい 10 点きざみにする。 */
export function points(base: number, bonus: number, combo: number, fever: boolean): number {
  return Math.round((base * bonus * comboBonus(combo) * (fever ? FEVER.rate : 1)) / 10) * 10;
}

/** つないだ数に応じてもらえるコイン。 */
export function chainCoins(count: number): number {
  return [0, 0, 0, 1, 2, 3, 5, 7, 10][count] ?? 10 + (count - 8) * 3;
}

/** 得点に応じて、最後にもらえるコイン。 */
export function scoreCoins(score: number): number {
  return Math.floor(score / 4000);
}
