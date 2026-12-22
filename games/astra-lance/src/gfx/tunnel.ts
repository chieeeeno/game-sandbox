/** 要塞の内部の通路。同じ長さの部屋を、レールに沿ってつなげて作る。 */
import { Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { Random } from '../core/math';
import { RailFrame } from '../core/rail';
import type { Rail } from '../core/rail';
import { MeshBuilder } from './builder';
import { HullMaterial } from './materials';
import type { SharedTextures } from './textures';

/** 部屋 1 つ分の長さ。 */
export const MODULE_LENGTH = 26;
/** 通路の幅の半分。 */
export const TUNNEL_HALF_WIDTH = 30;
/** 通路の高さの半分。 */
export const TUNNEL_HALF_HEIGHT = 22;
/** まとめて描く部屋の数。 */
const CHUNK = 20;
/** 部屋の種類の数。 */
const VARIANTS = 4;

/** 通路の断面の角（反時計回り）。 */
const PROFILE: readonly (readonly [number, number])[] = [
  [30, -9],
  [30, 9],
  [14, 22],
  [-14, 22],
  [-30, 9],
  [-30, -9],
  [-14, -22],
  [14, -22],
];

/** 壁と機械の色。 */
const WALL = { light: 0x8d95a3, mid: 0x626a78, dark: 0x353b46, pipe: 0x9a7f5c, lamp: 0xffffff } as const;

/**
 * 壁の 1 面に、板・配管・機械・放熱口などを並べる。
 * @param b 部品を足す先（y の正の向きが通路の内側）
 * @param random 乱数
 * @param width 面の幅
 */
function decorateWall(b: MeshBuilder, random: Random, width: number): void {
  const L = MODULE_LENGTH;
  const style = random.next();
  if (style < 0.3) {
    const count = random.int(2, 4);
    for (let i = 0; i < count; i++) {
      b.hull(
        [
          { z: -L * random.range(0.12, 0.22), w: width * 0.3, h: 1.2 },
          { z: L * random.range(0.12, 0.22), w: width * 0.3, h: 1.2 },
        ],
        0.3,
        { at: [random.range(-0.3, 0.3) * width, 0.5, random.range(-0.25, 0.25) * L], color: random.pick([WALL.light, WALL.mid]) },
      );
    }
  } else if (style < 0.58) {
    const count = random.int(1, 3);
    for (let i = 0; i < count; i++) {
      const radius = random.range(0.5, 1.15);
      const x = random.range(-0.36, 0.36) * width;
      b.tube(radius, radius, L * 0.99, 8, { at: [x, radius + 0.5, 0], color: random.pick([WALL.pipe, WALL.light, WALL.dark]) });
      for (const z of [-0.3, 0.1]) b.box(radius * 3, radius * 2.6, 1, { at: [x, radius + 0.4, z * L], color: WALL.dark });
    }
  } else if (style < 0.8) {
    const count = random.int(4, 7);
    for (let i = 0; i < count; i++) {
      const h = random.range(0.8, 3.2);
      b.box(random.range(1.6, 5), h, random.range(2, 6), {
        at: [random.range(-0.38, 0.38) * width, h / 2, random.range(-0.36, 0.36) * L],
        color: random.pick([WALL.dark, WALL.mid, WALL.light]),
      });
    }
    b.box(0.5, 0.4, 1.6, { at: [random.range(-0.3, 0.3) * width, 3, random.range(-0.3, 0.3) * L], color: WALL.lamp, glow: 2.4 });
  } else {
    for (let i = 0; i < 6; i++) {
      b.box(width * 0.56, 0.7, 1, { at: [0, 0.4, (i - 2.5) * 2.6], rotate: [0.5, 0, 0], color: WALL.dark });
    }
  }
}

/**
 * 通路の部屋を 1 つ作る。
 * @param seed 形を変えるための値
 * @returns 形状
 */
export function buildTunnelModule(seed: number): BufferGeometry {
  const b = new MeshBuilder();
  const random = new Random(seed * 131 + 7);
  const L = MODULE_LENGTH;
  PROFILE.forEach(([ax, ay], i) => {
    const [bx, by] = PROFILE[(i + 1) % PROFILE.length] as readonly [number, number];
    const width = Math.hypot(bx - ax, by - ay);
    const angle = Math.atan2(by - ay, bx - ax);
    // 面の中央を原点にし、y の正の向きが通路の内側になるように回す
    b.group([(ax + bx) / 2, (ay + by) / 2, 0], [0, 0, angle], 1, () => {
      b.box(width + 1.2, 2, L + 0.6, { at: [0, -1, 0], color: i % 2 ? WALL.dark : WALL.mid });
      decorateWall(b, random, width);
      // 部屋の境目の太い枠
      b.hull(
        [
          { z: -1.7, w: width + 2, h: 2.4 },
          { z: 0, w: width + 2, h: 4.2 },
          { z: 1.7, w: width + 2, h: 2.4 },
        ],
        0.2,
        { at: [0, 0.6, -L / 2], color: WALL.light },
      );
      // 斜めの面に、奥まで続く明かりの列を付ける
      if (i % 2) b.box(0.9, 0.5, L * 0.86, { at: [0, 0.4, 0], color: WALL.lamp, glow: 3.4 });
      else if (random.chance(0.6)) b.box(width * 0.3, 0.4, 0.5, { at: [0, 2.8, -L / 2], color: WALL.lamp, glow: 2.6 });
    });
  });
  return b.build();
}

/** 通路。 */
export class Tunnel {
  /** 場面に置く表示物。 */
  readonly group = new Group();
  /** 質感。 */
  private readonly material: HullMaterial;
  /** 部屋の形。 */
  private readonly geometries: BufferGeometry[];
  /** まとまりごとの表示物。 */
  private readonly chunks: { readonly group: Group; readonly from: number; readonly to: number }[] = [];

  /**
   * @param textures 使い回す模様
   * @param rail レール
   * @param from 始まりの距離
   * @param to 終わりの距離
   * @param tint 奥へ進む割合（0〜1）から、明かりの色を決める関数
   * @param bump 細かい凹凸を付けるか
   */
  constructor(textures: SharedTextures, rail: Rail, from: number, to: number, tint: (t: number, out: Color) => Color, bump: boolean) {
    this.material = new HullMaterial(textures, { tile: 20, panel: 0.9, windows: 0.5, bump, rimPower: 0.12, metalness: 0.5 });
    this.geometries = Array.from({ length: VARIANTS }, (_, i) => buildTunnelModule(i + 1));
    const count = Math.ceil((to - from) / MODULE_LENGTH);
    const frame = new RailFrame();
    const matrix = new Matrix4();
    const color = new Color();
    const one = new Vector3(1, 1, 1);
    const random = new Random(17);
    for (let start = 0; start < count; start += CHUNK) {
      const end = Math.min(count, start + CHUNK);
      const group = new Group();
      const buckets: number[][] = Array.from({ length: VARIANTS }, () => []);
      for (let i = start; i < end; i++) (buckets[random.int(0, VARIANTS - 1)] as number[]).push(i);
      buckets.forEach((indices, variant) => {
        if (indices.length === 0) return;
        const mesh = new InstancedMesh(this.geometries[variant], this.material, indices.length);
        mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        indices.forEach((index, i) => {
          const distance = from + (index + 0.5) * MODULE_LENGTH;
          rail.sample(distance, frame);
          mesh.setMatrixAt(i, matrix.compose(frame.position, frame.quaternion, one));
          mesh.setColorAt(i, tint((distance - from) / (to - from), color));
        });
        mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        group.add(mesh);
      });
      this.group.add(group);
      this.chunks.push({ group, from: from + start * MODULE_LENGTH, to: from + end * MODULE_LENGTH });
    }
  }

  /**
   * 近くの部屋だけを描く。
   * @param distance 自機のレール上の距離
   * @param reach 描く範囲
   */
  update(distance: number, reach = 900): void {
    for (const chunk of this.chunks) chunk.group.visible = chunk.to > distance - 60 && chunk.from < distance + reach;
  }

  /** 使い終わった資源を解放する。 */
  dispose(): void {
    this.group.traverse((node) => {
      if (node instanceof InstancedMesh) node.dispose();
    });
    for (const geometry of this.geometries) geometry.dispose();
    this.material.dispose();
  }
}
