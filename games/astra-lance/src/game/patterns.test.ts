/** 敵の編隊と飛び方のテスト。 */
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createFormation, createPath, TimedPath } from './patterns';
import type { Formation, PatternName } from './patterns';

/** すべての飛び方。 */
const PATTERNS: PatternName[] = ['sweep', 'hover', 'dive', 'overtake', 'rise', 'approach', 'weave'];
/** すべての並び方。 */
const FORMATIONS: Formation[] = ['line', 'vee', 'ring', 'column', 'wall'];

describe('TimedPath', () => {
  it('指定した時刻に指定した点を通る', () => {
    const path = new TimedPath([
      { t: 0, x: 0, y: 0, z: 0 },
      { t: 1, x: 10, y: 5, z: -3 },
      { t: 3, x: 20, y: 0, z: 9 },
    ]);
    expect(path.evaluate(1, new Vector3())).toMatchObject({ x: 10, y: 5, z: -3 });
    expect(path.evaluate(99, new Vector3()).x).toBeCloseTo(20);
    expect(path.evaluate(-1, new Vector3()).x).toBeCloseTo(0);
  });

  it('点が足りない、または時刻が逆なら作れない', () => {
    expect(() => new TimedPath([{ t: 0, x: 0, y: 0, z: 0 }])).toThrow();
    expect(
      () =>
        new TimedPath([
          { t: 1, x: 0, y: 0, z: 0 },
          { t: 1, x: 1, y: 0, z: 0 },
        ]),
    ).toThrow();
  });
});

describe('飛び方', () => {
  it.each(PATTERNS)('%s は急に位置が飛ばず、画面の中を通る', (name) => {
    for (const side of [1, -1] as const) {
      const path = createPath(name, { x: 8, y: 4, z: 80, hold: 2, side });
      const previous = path.evaluate(0, new Vector3());
      const current = new Vector3();
      let visible = false;
      for (let t = 1 / 60; t <= path.duration; t += 1 / 60) {
        path.evaluate(t, current);
        expect(current.distanceTo(previous)).toBeLessThan(7);
        if (current.z > 20 && Math.abs(current.x) < current.z * 0.6 && Math.abs(current.y) < current.z * 0.4) visible = true;
        previous.copy(current);
      }
      expect(visible).toBe(true);
    }
  });

  it('approach は狭い通路からはみ出さない', () => {
    const path = createPath('approach', { x: 12, y: 7, z: 90, hold: 3, side: 1 });
    const p = new Vector3();
    for (let t = 0; t <= path.duration; t += 0.05) {
      path.evaluate(t, p);
      expect(Math.abs(p.x)).toBeLessThan(18);
      expect(Math.abs(p.y)).toBeLessThan(12);
    }
  });
});

describe('編隊', () => {
  it.each(FORMATIONS)('%s は指定した数だけ並び、重ならない', (formation) => {
    const slots = createFormation(formation, 6, 10);
    expect(slots).toHaveLength(6);
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        const a = slots[i]!;
        const b = slots[j]!;
        const gap = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) + Math.abs(a.delay - b.delay) * 40;
        expect(gap).toBeGreaterThan(5);
      }
    }
  });
});
