/** 軌跡のテスト。 */
import { Color, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { TrailSystem } from './trails';

/** テストで使う軌跡の見た目。 */
const OPTIONS = { color: new Color(1, 1, 1), width: 1, life: 1 };

describe('TrailSystem', () => {
  it('進むにつれて点が増え、上限を超えない', () => {
    const system = new TrailSystem(4, 12);
    const trail = system.create(OPTIONS);
    for (let i = 0; i < 200; i++) {
      trail.extend(new Vector3(0, 0, -i));
      system.update(1 / 60);
      expect(trail.points.length).toBeLessThanOrEqual(12);
      expect(trail.points.length).toBe(trail.ages.length);
    }
    expect(trail.points.length).toBeGreaterThan(8);
    expect(trail.points[0]!.z).toBe(-199);
  });

  it('離した軌跡は寿命が来ると消える', () => {
    const system = new TrailSystem(4, 12);
    const trail = system.create(OPTIONS);
    trail.extend(new Vector3());
    trail.release();
    system.update(0.5);
    expect(system.count).toBe(1);
    system.update(0.6);
    expect(system.count).toBe(0);
  });

  it('上限を超えると古いものから置き換え、値に異常が出ない', () => {
    const system = new TrailSystem(3, 8);
    for (let i = 0; i < 6; i++) system.create(OPTIONS).extend(new Vector3(i, 0, 0));
    system.update(0.1);
    expect(system.count).toBe(3);
    const positions = system.mesh.geometry.getAttribute('position').array;
    expect(Array.from(positions).every(Number.isFinite)).toBe(true);
  });
});
