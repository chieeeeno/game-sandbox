/** 効果音の波形のテスト。 */
import { describe, expect, it } from 'vitest';
import { DRUM_IDS, renderDrum, renderEngineLoop, renderSound, SOUND_IDS } from './dsp';

/** テストで使う 1 秒あたりの標本数。 */
const RATE = 22050;

/**
 * 波形の最大値を求める。
 * @param samples 波形
 * @returns 最大値
 */
function peak(samples: Float32Array): number {
  return samples.reduce((highest, value) => Math.max(highest, Math.abs(value)), 0);
}

/**
 * 波形の一部の大きさを求める。
 * @param samples 波形
 * @param from 始まりの割合
 * @param to 終わりの割合
 * @returns 二乗平均の平方根
 */
function loudness(samples: Float32Array, from: number, to: number): number {
  const part = samples.slice(Math.floor(samples.length * from), Math.floor(samples.length * to));
  return Math.sqrt(part.reduce((sum, v) => sum + v * v, 0) / part.length);
}

describe('効果音', () => {
  it.each(SOUND_IDS)('%s は音割れせず、始まりと終わりで雑音が出ない', (id) => {
    const samples = renderSound(id, RATE);
    expect(samples.every(Number.isFinite)).toBe(true);
    expect(peak(samples)).toBeCloseTo(0.9, 2);
    expect(Math.abs(samples[0]!)).toBeLessThan(0.01);
    expect(Math.abs(samples[samples.length - 1]!)).toBeLessThan(0.01);
  });

  it('爆発音は大きいほど長く響き、だんだん小さくなる', () => {
    const small = renderSound('explosionSmall', RATE);
    const large = renderSound('explosionLarge', RATE);
    expect(large.length).toBeGreaterThan(small.length * 3);
    expect(loudness(large, 0, 0.1)).toBeGreaterThan(loudness(large, 0.8, 0.9) * 3);
  });

  it('同じ音は何度作っても同じ波形になる', () => {
    expect(renderSound('laser', RATE)).toEqual(renderSound('laser', RATE));
  });
});

describe('噴射音', () => {
  it('つなぎ目で値が飛ばず、繰り返しても途切れない', () => {
    const loop = renderEngineLoop(RATE);
    let inner = 0;
    for (let i = 1000; i < 3000; i++) inner = Math.max(inner, Math.abs(loop[i]! - loop[i - 1]!));
    expect(Math.abs(loop[0]! - loop[loop.length - 1]!)).toBeLessThan(inner * 1.5);
    expect(peak(loop)).toBeCloseTo(0.8, 2);
  });
});

describe('打楽器', () => {
  it.each(DRUM_IDS)('%s は鳴り始めが最も大きい', (id) => {
    const samples = renderDrum(id, RATE);
    expect(samples.every(Number.isFinite)).toBe(true);
    expect(loudness(samples, 0, 0.35)).toBeGreaterThan(loudness(samples, 0.65, 1));
  });
});
