import { describe, expect, it } from 'vitest';
import { createRandom, pick, range } from './random';

describe('乱数', () => {
  it('同じ種からは同じ並びが出る', () => {
    const a = createRandom(42);
    const b = createRandom(42);
    expect(Array.from({ length: 5 }, a)).toEqual(Array.from({ length: 5 }, b));
  });

  it('違う種からは違う並びが出る', () => {
    expect(createRandom(1)()).not.toBe(createRandom(2)());
  });

  it('0 以上 1 未満に、かたよらずに散らばる', () => {
    const random = createRandom(7);
    const values = Array.from({ length: 4000 }, random);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
    expect(values.reduce((sum, v) => sum + v, 0) / values.length).toBeCloseTo(0.5, 1);
  });

  it('範囲と一覧から選べる', () => {
    const random = createRandom(3);
    for (let i = 0; i < 100; i++) {
      const v = range(random, -2, 3);
      expect(v).toBeGreaterThanOrEqual(-2);
      expect(v).toBeLessThan(3);
      expect(['a', 'b']).toContain(pick(random, ['a', 'b']));
    }
  });

  it('空の一覧から選ぼうとしたら、黙って undefined を返さずに失敗する', () => {
    expect(() => pick(createRandom(1), [])).toThrow();
  });
});
