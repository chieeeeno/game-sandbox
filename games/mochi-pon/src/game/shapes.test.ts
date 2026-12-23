import { describe, expect, it } from 'vitest';
import { domePoints, insetConvex, polygonArea, roofPoints, sittingCircle } from './shapes';

describe('insetConvex', () => {
  it('四角形を全方向から同じだけ縮める', () => {
    const square = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 2 }, { x: 0, y: 2 }];
    const inner = insetConvex(square, 0.5);
    const expected = [{ x: 0.5, y: 0.5 }, { x: 3.5, y: 0.5 }, { x: 3.5, y: 1.5 }, { x: 0.5, y: 1.5 }];
    inner.forEach((p, i) => {
      expect(p.x).toBeCloseTo(expected[i]!.x);
      expect(p.y).toBeCloseTo(expected[i]!.y);
    });
  });

  it('屋根を縮めても、底辺は底辺のまま内側に入る', () => {
    const inner = insetConvex(roofPoints(3, 1.5), 0.1);
    expect(inner[0]!.y).toBeCloseTo(-0.65);
    expect(inner[1]!.y).toBeCloseTo(-0.65);
    expect(polygonArea(inner)).toBeLessThan(polygonArea(roofPoints(3, 1.5)));
    expect(polygonArea(inner)).toBeGreaterThan(0);
  });
});

describe('domePoints', () => {
  it('囲む四角形に収まり、上が丸く、反時計回りに並ぶ', () => {
    const points = domePoints(2, 1);
    expect(polygonArea(points)).toBeGreaterThan(1);
    for (const { x, y } of points) expect([Math.abs(x) <= 1, Math.abs(y) <= 0.5]).toEqual([true, true]);
    const top = Math.max(...points.map((p) => p.y));
    expect(Math.max(...points.filter((p) => p.y === top).map((p) => p.x))).toBeLessThan(0.3);
  });
});

describe('sittingCircle', () => {
  const points = sittingCircle(1, 0.86);

  it('物理エンジンが受け付ける頂点の数に収まり、反時計回りに並ぶ', () => {
    expect(points.length).toBeLessThanOrEqual(12);
    expect(polygonArea(points)).toBeGreaterThan(0);
  });

  it('底に平らな面がある', () => {
    const lowest = Math.min(...points.map((p) => p.y));
    const onBottom = points.filter((p) => Math.abs(p.y - lowest) < 1e-9);
    expect(lowest).toBeCloseTo(-0.86);
    expect(onBottom).toHaveLength(2);
  });

  it('ほぼ円と同じ大きさになる', () => {
    expect(polygonArea(points)).toBeGreaterThan(Math.PI * 0.85);
    expect(polygonArea(points)).toBeLessThan(Math.PI);
  });
});
