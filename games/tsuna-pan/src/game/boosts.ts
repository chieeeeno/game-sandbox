/** 遊ぶ前にコインで選べる、おたすけ。 */

/** おたすけの種類。 */
export type BoostId = 'time' | 'four' | 'bombs';

/** おたすけ。 */
export interface Boost {
  readonly name: string;
  readonly text: string;
  readonly price: number;
}

/** すべてのおたすけ。 */
export const BOOSTS: Readonly<Record<BoostId, Boost>> = {
  time: { name: 'じかん プラス', text: 'じかんが 5びょう ふえる', price: 60 },
  bombs: { name: 'ボム スタート', text: 'はじめから ボムが 3こ', price: 80 },
  four: { name: '4しゅるい', text: 'でてくる パンが 1しゅるい へる', price: 150 },
};

/** 並べる順。 */
export const BOOST_IDS = Object.keys(BOOSTS) as readonly BoostId[];

/** おたすけの効き目。 */
export const BOOST_EFFECT = { seconds: 5, bombs: 3 } as const;
