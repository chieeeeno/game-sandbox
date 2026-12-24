import { describe, expect, it } from 'vitest';
import { CHAIN_BONUS, SPARE_BONUS } from './balance';
import { chainBonus, pointsToNextStar, starsFor, summarize } from './scoring';

describe('星', () => {
  it('得点に応じて 1〜3 個', () => {
    expect(starsFor(0, [10000, 20000])).toBe(1);
    expect(starsFor(10000, [10000, 20000])).toBe(2);
    expect(starsFor(19999, [10000, 20000])).toBe(2);
    expect(starsFor(20000, [10000, 20000])).toBe(3);
  });
});

describe('結果', () => {
  it('残ったもちうさの数だけボーナスがつき、星の判定にも入る', () => {
    expect(summarize(true, 6000, 2, [10000, 20000])).toEqual({ cleared: true, score: 6000 + 2 * SPARE_BONUS, bonus: 2 * SPARE_BONUS, stars: 3 });
  });

  it('クリアできなかったら、星もボーナスもない', () => {
    expect(summarize(false, 50000, 0, [10000, 20000])).toEqual({ cleared: false, score: 50000, bonus: 0, stars: 0 });
  });
});

describe('れんさ', () => {
  it('2 ひき目からボーナスがつき、続くほど増える', () => {
    expect([0, 1, 2, 3, 4].map(chainBonus)).toEqual([0, 0, CHAIN_BONUS, CHAIN_BONUS * 2, CHAIN_BONUS * 3]);
  });
});

describe('次の星まで', () => {
  it('足りない得点を教える。3 つ取っていれば何も言わない', () => {
    expect(pointsToNextStar(4000, [10000, 20000])).toEqual({ stars: 2, points: 6000 });
    expect(pointsToNextStar(10000, [10000, 20000])).toEqual({ stars: 3, points: 10000 });
    expect(pointsToNextStar(20000, [10000, 20000])).toBeNull();
  });
});
