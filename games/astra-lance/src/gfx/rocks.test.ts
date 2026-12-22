/** 小惑星のテスト。 */
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Rail, RailFrame } from '../core/rail';
import { createCaveGeometry, createRockGeometry, scatterRocks } from './rocks';

/** テストで使うレール。 */
const rail = new Rail([new Vector3(0, 0, 0), new Vector3(80, 20, -1000), new Vector3(-60, 0, -2000)]);

describe('岩の形', () => {
  it('種ごとに形が変わり、極端な出っ張りがない', () => {
    const a = createRockGeometry(1, 5);
    const b = createRockGeometry(2, 5);
    expect(a.getAttribute('position').array).not.toEqual(b.getAttribute('position').array);
    const p = new Vector3();
    const position = a.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const radius = p.fromBufferAttribute(position, i).length();
      expect(radius).toBeGreaterThan(0.3);
      expect(radius).toBeLessThan(1.9);
    }
  });
});

describe('岩の配置', () => {
  it('自機の通り道には岩を置かない', () => {
    const rocks = scatterRocks(rail, {
      seed: 1,
      from: 100,
      to: 1900,
      count: 300,
      clearance: 26,
      spread: 300,
      minRadius: 2,
      maxRadius: 60,
    });
    expect(rocks.length).toBeGreaterThan(200);
    const frame = new RailFrame();
    for (const rock of rocks) {
      let nearest = Number.POSITIVE_INFINITY;
      for (let d = 0; d <= rail.length; d += 10) nearest = Math.min(nearest, rail.sample(d, frame).position.distanceTo(rock.position));
      expect(nearest - rock.radius).toBeGreaterThan(16);
    }
  });
});

describe('洞窟', () => {
  it('面が内側を向き、自機が通れる広さがある', () => {
    const geometry = createCaveGeometry(rail, 300, 900, 34);
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const frame = new RailFrame();
    const p = new Vector3();
    const n = new Vector3();
    let inward = 0;
    for (let i = 0; i < position.count; i += 7) {
      p.fromBufferAttribute(position, i);
      n.fromBufferAttribute(normal, i);
      let nearest = Number.POSITIVE_INFINITY;
      const center = new Vector3();
      for (let d = 250; d <= 950; d += 10) {
        const gap = rail.sample(d, frame).position.distanceTo(p);
        if (gap < nearest) {
          nearest = gap;
          center.copy(frame.position);
        }
      }
      expect(nearest).toBeGreaterThan(23);
      if (n.dot(center.sub(p)) > 0) inward++;
    }
    expect(inward / Math.ceil(position.count / 7)).toBeGreaterThan(0.95);
  });
});
