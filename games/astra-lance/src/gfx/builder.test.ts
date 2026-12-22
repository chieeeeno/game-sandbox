/** 形状を組み立てる道具のテスト。 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { MeshBuilder, signedVolume, splitGeometry } from './builder';

/**
 * 頂点の値に異常がなく、向きの長さが 1 であることを確かめる。
 * @param geometry 調べる形状
 */
function expectHealthy(geometry: BufferGeometry): void {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  expect(position.count % 3).toBe(0);
  const n = new Vector3();
  for (let i = 0; i < position.count; i++) {
    expect(Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i))).toBe(true);
    expect(n.fromBufferAttribute(normal, i).length()).toBeCloseTo(1, 3);
  }
}

describe('MeshBuilder', () => {
  it('どの部品も面が外を向く', () => {
    const parts: Record<string, (b: MeshBuilder) => void> = {
      box: (b) => b.box(1, 2, 3),
      hull: (b) => b.hull([{ z: -2, w: 1, h: 1 }, { z: 2, w: 2, h: 1.5 }], 0.2),
      hullReversed: (b) => b.hull([{ z: 2, w: 1, h: 1 }, { z: -2, w: 2, h: 1.5 }], 0.2),
      loft: (b) => b.loft([{ z: -3, w: 0.1, h: 0.1 }, { z: 0, w: 2, h: 1 }, { z: 3, w: 1, h: 1 }]),
      wing: (b) => b.wing({ at: [1, 0, 0], chord: 2, thickness: 0.3 }, { at: [5, 0.5, 1], chord: 1, thickness: 0.1 }),
      tube: (b) => b.tube(1, 2, 3, 12),
      sphere: (b) => b.sphere(1, 2),
      ring: (b) => b.ring(3, 0.4, 24),
    };
    for (const [name, build] of Object.entries(parts)) {
      const builder = new MeshBuilder();
      build(builder);
      const geometry = builder.build();
      expectHealthy(geometry);
      expect(signedVolume(geometry.getAttribute('position').array), name).toBeGreaterThan(0);
    }
  });

  it('左右対称に足しても、反転した側の面が裏返らない', () => {
    const builder = new MeshBuilder().mirror(() => undefined);
    builder.mirror(() => builder.box(1, 1, 1, { at: [3, 0, 0] }));
    const geometry = builder.build();
    expect(signedVolume(geometry.getAttribute('position').array)).toBeCloseTo(2);
    geometry.computeBoundingBox();
    expect(geometry.boundingBox!.min.x).toBeCloseTo(-3.5);
    expect(geometry.boundingBox!.max.x).toBeCloseTo(3.5);
  });

  it('向きの計算が面の表側と一致する', () => {
    const geometry = new MeshBuilder().box(2, 2, 2, { rotate: [0.3, 0.5, 0.1], scale: [1, 2, 1] }).build();
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    for (let i = 0; i < position.count; i++) {
      const p = new Vector3().fromBufferAttribute(position, i);
      const n = new Vector3().fromBufferAttribute(normal, i);
      expect(p.dot(n)).toBeGreaterThan(0);
    }
  });

  it('円筒は前側と後ろ側の半径を取り違えない', () => {
    const geometry = new MeshBuilder().tube(1, 3, 4, 16).build();
    const position = geometry.getAttribute('position');
    let front = 0;
    let back = 0;
    for (let i = 0; i < position.count; i++) {
      const radius = Math.hypot(position.getX(i), position.getY(i));
      if (position.getZ(i) < 0) front = Math.max(front, radius);
      else back = Math.max(back, radius);
    }
    expect(front).toBeCloseTo(1);
    expect(back).toBeCloseTo(3);
  });

  it('光る強さとつやを頂点に持たせる', () => {
    const geometry = new MeshBuilder().box(1, 1, 1, { glow: 2.5, gloss: 1 }).build();
    const surface = geometry.getAttribute('aSurface');
    expect(surface.getX(0)).toBeCloseTo(2.5);
    expect(surface.getY(0)).toBeCloseTo(1);
  });

  it('形状を前後に切り分けても、面と付属の値が失われない', () => {
    const whole = new MeshBuilder().box(1, 1, 1, { at: [0, 0, -5], glow: 2 }).box(1, 1, 1, { at: [0, 0, 5] }).build();
    const [front, back] = splitGeometry(whole, 0);
    expect(front.getAttribute('position').count).toBe(36);
    expect(back.getAttribute('position').count).toBe(36);
    expect(front.getAttribute('aSurface').getX(0)).toBe(2);
    expect(back.getAttribute('position').getZ(0)).toBeGreaterThan(0);
  });
});
