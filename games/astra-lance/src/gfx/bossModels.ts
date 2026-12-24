/** ボスの部品の形。 */
import type { BufferGeometry } from 'three';
import { Random } from '../core/math';
import { MeshBuilder } from './builder';
import { ENEMY } from './ships';

/** 採掘機の黄色い装甲。 */
const MINER = 0xc9912c;
/** 警告の縞の黒。 */
const STRIPE = 0x1b1d22;
/** 鉄の灰色。 */
const STEEL = 0x7c828d;
/** 暗い鉄。 */
const IRON = 0x34383f;

/**
 * 機械蛇の胴体の節を作る。
 * @param core 弱点の核を持つか
 * @returns 形状
 */
export function buildSerpentSegment(core: boolean): BufferGeometry {
  const b = new MeshBuilder();
  // 節どうしをつなぐ関節
  b.sphere(4.6, 2, { at: [0, 0, 7.5], color: IRON });
  b.tube(5.2, 5.2, 12, 12, { color: IRON });
  if (core) {
    // 装甲の切れ目から、冷却核の光が漏れる
    b.tube(7.1, 7.1, 4.6, 18, { color: ENEMY.core, glow: 3.6 });
    b.ring(7.4, 0.7, 24, { at: [0, 0, -2.6], color: STEEL });
    b.ring(7.4, 0.7, 24, { at: [0, 0, 2.6], color: STEEL });
  }
  for (let i = 0; i < 6; i++) {
    b.group([0, 0, 0], [0, 0, (i / 6) * Math.PI * 2], 1, () => {
      const plates = core
        ? ([
            [-6.2, -2.9],
            [2.9, 6.2],
          ] as const)
        : ([[-6.4, 6.4]] as const);
      for (const [from, to] of plates) {
        b.hull(
          [
            { z: from, w: 6.6, h: 1.4, y: 6.6 },
            { z: (from + to) / 2, w: 8.4, h: 2.5, y: 7.5 },
            { z: to, w: 7.2, h: 1.6, y: 6.8 },
          ],
          0.22,
          { color: i % 2 ? MINER : STEEL },
        );
      }
      if (i % 2) {
        for (const z of [-4.6, 4.6]) {
          b.box(6.4, 0.3, 0.7, { at: [0, 8.55, z], rotate: [0, 0.5, 0], color: STRIPE });
        }
      }
    });
  }
  // 背と左右のひれ
  for (const angle of [0, 2.1, -2.1]) {
    b.group([0, 0, 0], [0, 0, angle], 1, () => {
      b.wing(
        { at: [0, 7.6, -3.6], chord: 7.6, thickness: 1.4 },
        { at: [0, 14.2, 3.4], chord: 2.6, thickness: 0.4 },
        { color: IRON },
      );
      b.box(0.5, 0.5, 2.4, { at: [0, 13.9, 4.6], color: ENEMY.glow, glow: 3 });
    });
  }
  return b.build();
}

/**
 * 機械蛇の頭の本体を作る。前に回転する掘削盤が付く。
 * @returns 形状
 */
export function buildSerpentHead(): BufferGeometry {
  const b = new MeshBuilder();
  b.hull(
    [
      { z: -9, w: 17, h: 15 },
      { z: -2, w: 21, h: 18.5, y: 0.6 },
      { z: 8, w: 17, h: 15, y: 0.4 },
      { z: 14, w: 9, h: 8 },
    ],
    0.26,
    { color: MINER },
  );
  b.hull(
    [
      { z: -7, w: 9, h: 3, y: 9.6 },
      { z: 2, w: 12, h: 5, y: 10.8 },
      { z: 12, w: 6, h: 2.6, y: 8 },
    ],
    0.26,
    { color: IRON },
  );
  b.tube(9.4, 9.9, 3.4, 22, { at: [0, 0, -10], color: STEEL });
  b.mirror(() => {
    // 縦に並んだ赤い目
    for (let i = 0; i < 3; i++) {
      b.box(0.6, 1.1, 3.4, { at: [10.5, 4.2 - i * 2.3, -3.4 + i * 1.1], rotate: [0, 0.12, 0], color: ENEMY.glow, glow: 7 });
    }
    b.wing(
      { at: [9, 2, 0], chord: 11, thickness: 2 },
      { at: [21, 9, 12], chord: 3.4, thickness: 0.5 },
      { color: IRON },
    );
    b.wing(
      { at: [9, -3, 0], chord: 10, thickness: 2 },
      { at: [19, -9, 12], chord: 3, thickness: 0.5 },
      { color: IRON },
    );
    b.box(0.7, 0.7, 3, { at: [21, 9, 13.6], color: ENEMY.glow, glow: 4 });
    b.tube(1.1, 1.4, 8, 10, { at: [8.4, -7.4, -6], color: STEEL });
    for (let i = 0; i < 4; i++) b.box(4.4, 0.4, 0.9, { at: [4.4, 9.55, -6.4 + i * 2.4], rotate: [0, 0.5, 0], color: STRIPE });
  });
  return b.build();
}

/**
 * 頭の奥にある炉心を作る。装甲が開くと見える。
 * @returns 形状
 */
export function buildSerpentHeart(): BufferGeometry {
  const b = new MeshBuilder();
  b.sphere(6.2, 3, { at: [0, 0, -9.5], color: ENEMY.core, glow: 4.5 });
  b.ring(7.2, 0.8, 28, { at: [0, 0, -11.8], color: STEEL });
  return b.build();
}

/**
 * 頭の前で回る掘削盤の 4 分の 1 を作る。装甲を兼ねていて、開くと炉心が見える。
 * @returns 形状
 */
export function buildSerpentJaw(): BufferGeometry {
  const b = new MeshBuilder();
  // 右上の 4 分の 1 を作る。原点は外側の蝶番の位置
  b.group([-6.4, -6.4, 0], [0, 0, 0], 1, () => {
    for (let i = 0; i < 4; i++) {
      const angle = ((i + 0.5) / 4) * (Math.PI / 2);
      b.group([0, 0, 0], [0, 0, angle], 1, () => {
        b.hull(
          [
            { z: -2.8, w: 7.6, h: 1.5, x: 4.4 },
            { z: 0.6, w: 8.8, h: 3.6, x: 4.8 },
          ],
          0.2,
          { color: i % 2 ? MINER : IRON },
        );
        for (let k = 0; k < 3; k++) {
          b.tube(0.05, 0.85, 2.6, 6, { at: [2.4 + k * 2.6, 0, -3.8], color: 0xc4c9d2 });
        }
      });
    }
    b.box(0.6, 8, 0.6, { at: [0.6, 4.4, -2.7], color: ENEMY.glow, glow: 4 });
  });
  return b.build();
}

/**
 * 機械蛇の尾を作る。
 * @returns 形状
 */
export function buildSerpentTail(): BufferGeometry {
  const b = new MeshBuilder();
  b.hull(
    [
      { z: -7, w: 12, h: 12 },
      { z: 4, w: 9, h: 9 },
      { z: 22, w: 1, h: 1 },
    ],
    0.28,
    { color: STEEL },
  );
  for (let i = 0; i < 4; i++) {
    b.group([0, 0, 0], [0, 0, (i / 4) * Math.PI * 2 + Math.PI / 4], 1, () => {
      b.wing(
        { at: [0, 4.6, -4], chord: 12, thickness: 1.6 },
        { at: [0, 14, 12], chord: 4, thickness: 0.4 },
        { color: MINER },
      );
    });
  }
  b.tube(1.4, 1.4, 0.4, 10, { at: [0, 0, 20], color: ENEMY.glow, glow: 6 });
  return b.build();
}

/**
 * 旗艦の上に載る大型の砲台を作る。
 * @returns 土台と旋回部分の形状
 */
export function buildHeavyTurret(): { base: BufferGeometry; head: BufferGeometry } {
  const base = new MeshBuilder();
  base.group([0, 0, 0], [Math.PI / 2, 0, 0], 1, () => {
    base.tube(6.4, 8.2, 2.4, 10, { at: [0, 0, -1], color: ENEMY.dark });
    base.ring(6.6, 0.32, 30, { at: [0, 0, -2.4], color: ENEMY.glow, glow: 3 });
  });
  const head = new MeshBuilder();
  head.hull(
    [
      { z: -6.4, w: 5.4, h: 2.6, y: 0.4 },
      { z: -1.6, w: 9.4, h: 4.8, y: 0.8 },
      { z: 5.4, w: 8.6, h: 4.6, y: 0.8 },
      { z: 7.6, w: 5.6, h: 2.6, y: 0.6 },
    ],
    0.24,
    { color: ENEMY.hull },
  );
  head.box(4, 0.5, 0.5, { at: [0, 2.2, -4.6], rotate: [0.4, 0, 0], color: ENEMY.glow, glow: 7 });
  for (const x of [-2.4, 0, 2.4]) {
    head.tube(0.62, 0.85, 12, 12, { at: [x, 0.7, -11], color: ENEMY.trim });
    head.tube(0.95, 0.95, 1.8, 12, { at: [x, 0.7, -16.6], color: ENEMY.dark });
  }
  head.mirror(() => {
    head.hull([{ z: -3.6, w: 1.8, h: 4 }, { z: 4, w: 1.8, h: 4.4 }], 0.2, { at: [5.2, 0.7, 0], color: ENEMY.red });
  });
  return { base: base.build(), head: head.build() };
}

/**
 * 防御膜を張る発生器を作る。
 * @returns 形状
 */
export function buildShieldGenerator(): BufferGeometry {
  const b = new MeshBuilder();
  b.group([0, 0, 0], [Math.PI / 2, 0, 0], 1, () => {
    b.tube(5, 8, 5, 8, { at: [0, 0, -1.6], color: ENEMY.dark });
    b.tube(3, 4, 4, 8, { at: [0, 0, -5.6], color: ENEMY.trim });
  });
  b.sphere(5.4, 3, { at: [0, 12, 0], color: 0xff7a3c, glow: 2.8 });
  for (let i = 0; i < 4; i++) {
    b.group([0, 12, 0], [0, (i / 4) * Math.PI * 2, 0], 1, () => {
      b.wing(
        { at: [2.6, -7, -0.8], chord: 1.8, thickness: 1 },
        { at: [8.4, 0, -0.8], chord: 1.6, thickness: 0.8 },
        { color: ENEMY.hull },
      );
      b.wing(
        { at: [8.4, 0, -0.8], chord: 1.6, thickness: 0.8 },
        { at: [4.4, 7.6, -0.6], chord: 1, thickness: 0.4 },
        { color: ENEMY.red },
      );
    });
  }
  return b.build();
}

/**
 * 要塞の中枢を囲む輪を作る。
 * @param radius 半径
 * @param seed 形を変えるための値
 * @returns 形状
 */
export function buildCoreRing(radius: number, seed: number): BufferGeometry {
  const b = new MeshBuilder();
  const random = new Random(seed);
  const count = Math.round(radius / 2.6);
  for (let i = 0; i < count; i++) {
    b.group([0, 0, 0], [0, 0, (i / count) * Math.PI * 2], 1, () => {
      const width = ((Math.PI * 2 * radius) / count) * 0.94;
      const depth = random.range(5, 8);
      b.hull(
        [
          { z: -depth / 2, w: width, h: 3 },
          { z: 0, w: width, h: 5.4 },
          { z: depth / 2, w: width, h: 3 },
        ],
        0.2,
        { at: [0, radius, 0], color: random.pick([0x9298a6, 0x6d7382, 0x4a4f5b, 0x9298a6]) },
      );
      if (i % 3 === 0) b.box(width * 0.7, 0.5, 1, { at: [0, radius - 2.8, 0], color: 0xb68cff, glow: 4 });
      if (random.chance(0.4)) b.box(width * 0.4, 2.4, depth * 0.6, { at: [0, radius + 3.2, 0], color: 0x3b3f49 });
    });
  }
  return b.build();
}

/**
 * 輪に付いた制御ノードを作る。
 * @returns 形状
 */
export function buildCoreNode(): BufferGeometry {
  const b = new MeshBuilder();
  b.sphere(4.6, 2, { color: 0xc08cff, glow: 3.2 });
  for (const [x, y] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    b.hull(
      [
        { z: -7, w: 1.6, h: 1.6, x: x * 3.4, y: y * 3.4 },
        { z: 0, w: 3.2, h: 3.2, x: x * 6.2, y: y * 6.2 },
        { z: 7, w: 1.6, h: 1.6, x: x * 3.4, y: y * 3.4 },
      ],
      0.24,
      { color: 0x8b91a0 },
    );
  }
  return b.build();
}

/**
 * 中枢の球を覆う装甲板を作る。20 枚で球になり、外側へ動かすと開く。
 * @param radius 球の半径
 * @returns 装甲板ごとの形状と、外側の向き
 */
export function buildCorePlates(radius: number): { geometry: BufferGeometry; outward: readonly [number, number, number] }[] {
  const phi = (1 + Math.sqrt(5)) / 2;
  const v = [
    [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
    [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
    [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
  ] as const;
  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ] as const;
  const norm = Math.hypot(1, phi);
  return faces.map(([i, j, k], index) => {
    const center = [0, 1, 2].map((axis) => (v[i][axis]! + v[j][axis]! + v[k][axis]!) / 3) as [number, number, number];
    const length = Math.hypot(...center);
    const outward = center.map((c) => c / length) as [number, number, number];
    const b = new MeshBuilder();
    // 三角形の頂点を少し内側へ寄せて、板どうしの間に溝を作る
    const corner = (n: number, shrink: number, r: number): [number, number, number] =>
      [0, 1, 2].map((axis) => ((center[axis]! + (v[n]![axis]! - center[axis]!) * shrink) / norm) * r) as [number, number, number];
    b.prism(
      [corner(i, 0.93, radius), corner(j, 0.93, radius), corner(k, 0.93, radius)],
      [corner(i, 0.8, radius * 1.13), corner(j, 0.8, radius * 1.13), corner(k, 0.8, radius * 1.13)],
      { color: index % 3 === 0 ? 0x6a7080 : 0x9aa0ae },
    );
    b.prism(
      [corner(i, 0.42, radius * 1.1), corner(j, 0.42, radius * 1.1), corner(k, 0.42, radius * 1.1)],
      [corner(i, 0.36, radius * 1.17), corner(j, 0.36, radius * 1.17), corner(k, 0.36, radius * 1.17)],
      { color: 0xb68cff, glow: 1.6 },
    );
    return { geometry: b.build(), outward };
  });
}
