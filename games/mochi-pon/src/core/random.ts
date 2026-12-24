/** 種を決めると毎回同じ並びになる乱数。景色や破片の散り方に使う。 */

/** 0 以上 1 未満の乱数を返す関数。 */
export type Random = () => number;

/** 乱数を作る（mulberry32）。 */
export function createRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** min 以上 max 未満の乱数。 */
export function range(random: Random, min: number, max: number): number {
  return min + (max - min) * random();
}

/** 一覧から 1 つ選ぶ。 */
export function pick<T>(random: Random, items: readonly T[]): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error('空の一覧からは選べません');
  return item;
}
