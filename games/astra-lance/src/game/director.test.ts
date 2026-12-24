/** ステージの進行係のテスト。 */
import { describe, expect, it } from 'vitest';
import { Director } from './director';
import type { StageEvent } from './director';

/** テスト用の出来事。わざと順番を崩してある。 */
const EVENTS: StageEvent[] = [
  { at: 300, type: 'boss' },
  { at: 100, type: 'cue', cue: 'a' },
  { at: 100, type: 'speed', factor: 1.5 },
  { at: 200, type: 'checkpoint' },
];

describe('Director', () => {
  it('距離の順に、1 回ずつ起こす', () => {
    const director = new Director(EVENTS);
    expect(director.advance(50)).toHaveLength(0);
    expect(director.advance(150).map((e) => e.type)).toEqual(['cue', 'speed']);
    expect(director.advance(160)).toHaveLength(0);
    expect(director.advance(1000).map((e) => e.type)).toEqual(['checkpoint', 'boss']);
    expect(director.remaining).toBe(0);
  });

  it('途中から始めると、それより前の出来事は起こらない', () => {
    const director = new Director(EVENTS);
    director.seek(200);
    expect(director.advance(1000).map((e) => e.type)).toEqual(['checkpoint', 'boss']);
    director.seek(9999);
    expect(director.remaining).toBe(0);
  });

  it('途中から始めるときの速さが分かる', () => {
    const director = new Director(EVENTS);
    expect(director.speedAt(50)).toBe(1);
    expect(director.speedAt(250)).toBe(1.5);
  });
});
