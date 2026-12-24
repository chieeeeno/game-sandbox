import { describe, expect, it } from 'vitest';
import { BREAD_KINDS, BREADS, STARTERS } from '../game/breads';
import { companions } from './companions';

describe('一緒に入るパン', () => {
  it('持っているパンから 4 種類。自分のパンは入らない', () => {
    for (const lead of STARTERS) {
      const others = companions(lead, STARTERS, 1);
      expect(others).toHaveLength(4);
      expect(others).not.toContain(lead);
      expect(new Set(others).size).toBe(4);
    }
  });

  it('全部持っていれば、似た色のパンは同時に出ない', () => {
    for (const lead of BREAD_KINDS) {
      for (let seed = 1; seed <= 20; seed++) {
        const tones = [lead, ...companions(lead, BREAD_KINDS, seed)].map((kind) => BREADS[kind].tone);
        expect(new Set(tones).size).toBe(5);
      }
    }
  });

  it('遊ぶたびに顔ぶれが変わる', () => {
    const sets = new Set(Array.from({ length: 20 }, (_, i) => [...companions('tsuna', BREAD_KINDS, i)].sort().join()));
    expect(sets.size).toBeGreaterThan(5);
  });
});
