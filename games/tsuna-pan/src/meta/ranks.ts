/** ランク。1 回の得点が、どれくらいのうでまえかを称号で伝える。 */

/** 称号 1 つ。 */
export interface Rank {
  readonly name: string;
  /** この点から。 */
  readonly score: number;
  /** 初めて届いたときにもらえるコイン。 */
  readonly reward: number;
}

/** すべての称号。低い順。点は `pnpm balance` の結果を目安に、初めての人が 3〜4 番目に届くくらいにしている。 */
export const RANKS: readonly Rank[] = [
  { name: 'みならい', score: 0, reward: 0 },
  { name: 'おてつだい', score: 20_000, reward: 40 },
  { name: 'パンこね がかり', score: 45_000, reward: 60 },
  { name: 'オーブン がかり', score: 80_000, reward: 80 },
  { name: 'パンやさん', score: 130_000, reward: 100 },
  { name: 'にんきの パンやさん', score: 200_000, reward: 150 },
  { name: 'まちの めいじん', score: 300_000, reward: 200 },
  { name: 'パンの たつじん', score: 450_000, reward: 250 },
  { name: 'パンマスター', score: 700_000, reward: 300 },
  { name: 'でんせつの パンマスター', score: 1_000_000, reward: 500 },
];

/** その点の称号が、下から何番目か。 */
export function rankOf(score: number): number {
  return RANKS.filter((rank) => score >= rank.score).length - 1;
}

/** 次の称号までの進み具合。いちばん上なら、次はない。 */
export function rankProgress(score: number): { readonly next: Rank | null; readonly rate: number; readonly left: number } {
  const index = rankOf(score);
  const next = RANKS[index + 1] ?? null;
  if (!next) return { next, rate: 1, left: 0 };
  const from = RANKS[index]!.score;
  return { next, rate: (score - from) / (next.score - from), left: next.score - score };
}

/** 最高点が before から after に伸びたときにもらえるコイン。飛びこえた称号のぶんも、まとめてもらえる。 */
export function rankReward(before: number, after: number): number {
  return RANKS.slice(rankOf(before) + 1, rankOf(after) + 1).reduce((sum, rank) => sum + rank.reward, 0);
}
