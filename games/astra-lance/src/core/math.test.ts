/** 数値計算の道具箱のテスト。 */
import { describe, expect, it } from 'vitest';
import {
  approach,
  clamp,
  damp,
  easeInOutCubic,
  easeOutCubic,
  fbm3,
  hash3,
  lerp,
  Random,
  remap,
  saturate,
  smoothstep,
  valueNoise3,
  wrapAngle,
} from './math';

describe('範囲と補間', () => {
  it('clamp と saturate は範囲の外に出さない', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-5, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
    expect(saturate(1.5)).toBe(1);
  });

  it('lerp と remap は両端で正しい値になる', () => {
    expect(lerp(10, 20, 0)).toBe(10);
    expect(lerp(10, 20, 1)).toBe(20);
    expect(remap(5, 0, 10, 100, 200)).toBe(150);
    expect(remap(99, 0, 10, 100, 200)).toBe(200);
  });

  it('smoothstep は境界で 0 と 1、中央で 0.5 になる', () => {
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 2)).toBe(1);
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5);
  });

  it('イージングは 0 から始まり 1 で終わる', () => {
    for (const ease of [easeOutCubic, easeInOutCubic]) {
      expect(ease(0)).toBeCloseTo(0);
      expect(ease(1)).toBeCloseTo(1);
    }
  });
});

describe('追従', () => {
  it('damp はフレームの刻み方が違っても同じ結果になる', () => {
    let fine = 0;
    for (let i = 0; i < 120; i++) fine = damp(fine, 10, 4, 1 / 120);
    let coarse = 0;
    for (let i = 0; i < 30; i++) coarse = damp(coarse, 10, 4, 1 / 30);
    expect(fine).toBeCloseTo(coarse, 6);
  });

  it('approach は目標を通り過ぎない', () => {
    expect(approach(0, 1, 5)).toBe(1);
    expect(approach(0, 10, 3)).toBe(3);
    expect(approach(0, -10, 3)).toBe(-3);
  });

  it('wrapAngle は -π〜π に収める', () => {
    expect(wrapAngle(Math.PI * 3.5)).toBeCloseTo(-Math.PI / 2);
    expect(wrapAngle(-Math.PI * 2.25)).toBeCloseTo(-Math.PI / 4);
  });
});

describe('乱数とノイズ', () => {
  it('同じ種なら同じ並び、違う種なら違う並びになる', () => {
    const sequence = (seed: number): number[] => {
      const random = new Random(seed);
      return Array.from({ length: 8 }, () => random.next());
    };
    expect(sequence(42)).toEqual(sequence(42));
    expect(sequence(42)).not.toEqual(sequence(43));
  });

  it('範囲指定の乱数は範囲を守る', () => {
    const random = new Random(7);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      const real = random.range(-2, 3);
      expect(real).toBeGreaterThanOrEqual(-2);
      expect(real).toBeLessThan(3);
      seen.add(random.int(1, 3));
    }
    expect([...seen].sort()).toEqual([1, 2, 3]);
  });

  it('hash3 は 0〜1 に偏りなく散らばる', () => {
    let sum = 0;
    for (let i = 0; i < 1000; i++) sum += hash3(i, i * 3, -i);
    expect(sum / 1000).toBeGreaterThan(0.45);
    expect(sum / 1000).toBeLessThan(0.55);
  });

  it('ノイズは連続していて、周期を指定すると継ぎ目なく繰り返す', () => {
    expect(Math.abs(valueNoise3(1.0, 0.3, 0.7) - valueNoise3(1.0001, 0.3, 0.7))).toBeLessThan(0.001);
    expect(valueNoise3(0.25, 0.5, 0, 4)).toBeCloseTo(valueNoise3(4.25, 0.5, 0, 4));
    expect(fbm3(0.1, 0.2, 0, 4, 8)).toBeCloseTo(fbm3(8.1, 8.2, 0, 4, 8));
    const value = fbm3(3.3, 1.2, 9.1, 5);
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThanOrEqual(1);
  });
});
