import { describe, expect, it } from 'vitest';
import { cuesBetween, stepSeconds } from './player';
import { SONGS } from './songs';

const { spring, clear } = SONGS;
const lap = spring.length * stepSeconds(spring);

describe('曲の予約', () => {
  it('細かく区切って予約しても、音が抜けたり重なったりしない', () => {
    const whole = cuesBetween(spring, 0, lap);
    const pieces = [];
    for (let i = 0; i < 100; i++) pieces.push(...cuesBetween(spring, (lap * i) / 100, (lap * (i + 1)) / 100));
    const key = (c: (typeof whole)[number]): string => `${c.time.toFixed(4)}/${c.instrument}/${c.pitch}`;
    expect(pieces.map(key).sort()).toEqual(whole.map(key).sort());
  });

  it('曲の終わりまで来たら、頭から繰り返す', () => {
    const first = cuesBetween(spring, 0, 1);
    const second = cuesBetween(spring, lap, lap + 1);
    expect(second.map((c) => [c.pitch, +(c.time - lap).toFixed(6)])).toEqual(first.map((c) => [c.pitch, +c.time.toFixed(6)]));
  });

  it('繰り返しのつなぎ目をまたいで予約できる', () => {
    const cues = cuesBetween(spring, lap - 1, lap + 1);
    expect(cues.some((c) => c.time < lap)).toBe(true);
    expect(cues.some((c) => c.time >= lap)).toBe(true);
  });

  it('クリアの曲は 1 回だけで終わる', () => {
    const length = clear.length * stepSeconds(clear);
    expect(cuesBetween(clear, 0, length).length).toBeGreaterThan(0);
    expect(cuesBetween(clear, length, length * 5)).toEqual([]);
  });
});
