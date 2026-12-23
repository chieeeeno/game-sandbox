import { describe, expect, it } from 'vitest';
import { FEVER, popDelay } from './balance';
import { basePoints, chainBonus, chainCoins, comboBonus, points, scoreCoins } from './scoring';

describe('得点', () => {
  it('長くつなぐほど、1 つあたりの点が高くなる', () => {
    expect(chainBonus(3)).toBe(1);
    for (let n = 4; n < 30; n++) expect(chainBonus(n) - chainBonus(n - 1)).toBeGreaterThan(chainBonus(n - 1) - chainBonus(n - 2) - 1e-9);
    // 6 つを 1 回の方が、3 つを 2 回より高い
    expect(6 * chainBonus(6)).toBeGreaterThan(2 * 3 * chainBonus(3));
  });

  it('コンボの倍率は 2 倍で止まる', () => {
    expect([comboBonus(0), comboBonus(25), comboBonus(50), comboBonus(400)]).toEqual([1, 1.5, 2, 2]);
  });

  it('フィーバーでは何倍にもなり、10 点きざみになる', () => {
    expect(points(600, 1, 0, false)).toBe(600);
    expect(points(600, 1, 0, true)).toBe(600 * FEVER.rate);
    expect(points(613, 1.3, 7, false) % 10).toBe(0);
  });

  it('レベルが上がると、1 つの点も上がる', () => {
    expect(basePoints(2)).toBeGreaterThan(basePoints(1));
  });
});

describe('コイン', () => {
  it('長くつなぐほど、たくさんもらえる', () => {
    const coins = Array.from({ length: 20 }, (_, i) => chainCoins(i));
    expect(coins.slice(0, 3)).toEqual([0, 0, 0]);
    for (let n = 3; n < 20; n++) expect(coins[n]!).toBeGreaterThan(coins[n - 1]!);
  });

  it('得点に応じて、最後にもらえる', () => {
    expect([scoreCoins(0), scoreCoins(3999), scoreCoins(80_000)]).toEqual([0, 0, 20]);
  });
});

describe('消える間合い', () => {
  it('順番に消え、長くつないだときほど速くなる', () => {
    const delays = Array.from({ length: 30 }, (_, i) => popDelay(i));
    for (let i = 1; i < 30; i++) expect(delays[i]!).toBeGreaterThan(delays[i - 1]!);
    expect(delays[1]! - delays[0]!).toBeGreaterThan(delays[20]! - delays[19]!);
    expect(delays[29]!).toBeLessThan(1);
  });
});
