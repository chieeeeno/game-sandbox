/** 音の再生まわりのテスト。 */
import { describe, expect, it } from 'vitest';
import { SoundLimiter } from './limiter';
import { mixInto, normalize } from './music';

describe('SoundLimiter', () => {
  it('短い間隔で同じ音を重ねない', () => {
    const limiter = new SoundLimiter();
    expect(limiter.allow('laser', 0, 0.2)).toBe(true);
    expect(limiter.allow('laser', 0.02, 0.2)).toBe(false);
    expect(limiter.allow('hit', 0.02, 0.1)).toBe(true);
    expect(limiter.allow('laser', 0.06, 0.2)).toBe(true);
  });

  it('同時に鳴る数には上限があり、鳴り終わればまた鳴らせる', () => {
    const limiter = new SoundLimiter();
    let allowed = 0;
    for (let i = 0; i < 60; i++) if (limiter.allow('select', i * 0.001, 1)) allowed++;
    expect(allowed).toBeLessThan(40);
    expect(limiter.allow('select', 0.07, 1)).toBe(false);
    expect(limiter.allow('select', 1.2, 1)).toBe(true);
  });
});

describe('区切りごとに合成した音をつなぐ', () => {
  it('決まった位置に足し、曲の終わりを越えた余韻は始まりに回り込む', () => {
    const loop = new Float32Array(6);
    mixInto(loop, new Float32Array([1, 2, 3]), 0);
    mixInto(loop, new Float32Array([10, 20, 30, 40]), 3);
    expect([...loop]).toEqual([41, 2, 3, 10, 20, 30]);
  });

  it('左右の釣り合いを保ったまま、最大値をそろえる', () => {
    const left = new Float32Array([0.2, -0.4]);
    const right = new Float32Array([0.1, 0.2]);
    normalize([left, right], 0.8);
    expect(left[1]).toBeCloseTo(-0.8);
    expect(right[1]).toBeCloseTo(0.4);
  });
});
