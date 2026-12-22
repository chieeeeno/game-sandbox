/** 音の再生まわりのテスト。 */
import { describe, expect, it } from 'vitest';
import { SoundLimiter } from './limiter';
import { foldTail } from './music';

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

describe('foldTail', () => {
  it('はみ出した余韻を始まりに重ね、音量をそろえる', () => {
    const source = new Float32Array([0.1, 0.2, 0.3, 0.4, 0.5, 0.1]);
    const [loop] = foldTail([source], 4);
    // 先頭の 2 つに 0.5 と 0.1 が重なり、最大の 0.6 が 0.86 になるようにそろう
    expect(loop).toHaveLength(4);
    expect(loop![0]).toBeCloseTo(0.86);
    expect(loop![1]).toBeCloseTo((0.3 / 0.6) * 0.86);
    expect(loop![3]).toBeCloseTo((0.4 / 0.6) * 0.86);
  });
});
