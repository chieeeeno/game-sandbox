/** 当たり判定の形を作る。 */
import type { Vec } from '../core/math';

/**
 * 凸多角形の各辺を内側へ d だけずらす。
 *
 * planck の多角形は、厚さ 0.01m の見えない皮をかぶっている。そのまま使うと
 * 積み木どうしの間にすき間ができるので、皮のぶんだけ小さく作っておく。
 * @param points 反時計回りに並べた頂点
 */
export function insetConvex(points: readonly Vec[], d: number): Vec[] {
  const lines = points.map((a, i) => {
    const b = points[(i + 1) % points.length]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    // 反時計回りなので、内側は進む向きの左
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    return { x: a.x + nx * d, y: a.y + ny * d, dx: b.x - a.x, dy: b.y - a.y };
  });
  return lines.map((line, i) => {
    const prev = lines[(i + lines.length - 1) % lines.length]!;
    const cross = prev.dx * line.dy - prev.dy * line.dx;
    const t = ((line.x - prev.x) * line.dy - (line.y - prev.y) * line.dx) / cross;
    return { x: prev.x + prev.dx * t, y: prev.y + prev.dy * t };
  });
}

/** 二等辺三角形の屋根。中心は、底辺の中央から h/2 だけ上。 */
export function roofPoints(w: number, h: number): Vec[] {
  return [
    { x: -w / 2, y: -h / 2 },
    { x: w / 2, y: -h / 2 },
    { x: 0, y: h / 2 },
  ];
}

/** きのこの笠のような、上が丸い形。肩をなだらかにして、横から当たった物も上へはねさせる。中心は、囲む四角形のまんなか。 */
export function domePoints(w: number, h: number): Vec[] {
  return [
    { x: -w / 2, y: -h * 0.28 },
    { x: w / 2, y: -h * 0.28 },
    { x: w * 0.4, y: h * 0.1 },
    { x: w * 0.22, y: h * 0.38 },
    { x: w * 0.07, y: h / 2 },
    { x: -w * 0.07, y: h / 2 },
    { x: -w * 0.22, y: h * 0.38 },
    { x: -w * 0.4, y: h * 0.1 },
  ];
}

/**
 * 底だけが平らな、丸に近い多角形。
 * ただの丸だと少しの揺れで転がり出てしまうので、座っていられるようにする。
 * @param r 半径
 * @param flat 底の平らな部分の、中心からの深さ（半径に対する割合）
 */
export function sittingCircle(r: number, flat = 0.86): Vec[] {
  const bottom = -r * flat;
  const half = Math.sqrt(r * r - bottom * bottom);
  const start = Math.atan2(bottom, half);
  const end = Math.PI - start;
  const count = 9;
  const points: Vec[] = [];
  for (let i = 0; i <= count; i++) {
    const a = start + ((end - start) * i) / count;
    points.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
  }
  return points;
}

/** 多角形の面積。反時計回りなら正。 */
export function polygonArea(points: readonly Vec[]): number {
  return points.reduce((sum, a, i) => {
    const b = points[(i + 1) % points.length]!;
    return sum + (a.x * b.y - b.x * a.y) / 2;
  }, 0);
}
