import { describe, expect, it } from 'vitest';
import { FrameWatch } from './frameWatch';

function run(watch: FrameWatch, frames: number, frameTime: number, quality: number): number {
  let q = quality;
  for (let i = 0; i < frames; i++) q = watch.judge(frameTime, q);
  return q;
}

describe('FrameWatch', () => {
  it('なめらかに動いていれば、画質を下げない', () => {
    expect(run(new FrameWatch(), 1000, 1 / 60, 1)).toBe(1);
  });

  it('遅いコマが続いたら、画質を 1 段下げる', () => {
    const watch = new FrameWatch();
    expect(run(watch, 60, 1 / 30, 1)).toBe(0.8);
    expect(run(watch, 600, 1 / 60, 0.8)).toBe(0.8);
  });

  it('ときどき引っかかるだけなら下げない', () => {
    const watch = new FrameWatch();
    let q = 1;
    for (let i = 0; i < 600; i++) q = watch.judge(i % 4 === 0 ? 1 / 20 : 1 / 60, q);
    expect(q).toBe(1);
  });

  it('下げても速くならないなら、毎秒 30 コマの制限とみなして画質を戻す', () => {
    const watch = new FrameWatch();
    const q = run(watch, 1000, 1 / 30, 1);
    expect(q).toBe(1);
    expect(run(watch, 1000, 1 / 30, q)).toBe(1);
  });

  it('別のタブから戻ったときの長いコマは数えない', () => {
    expect(run(new FrameWatch(), 500, 5, 1)).toBe(1);
  });
});
