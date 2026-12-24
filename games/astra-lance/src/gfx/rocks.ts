/** 小惑星の形と、大量に並べて描く仕組み。 */
import {
  BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three';
import type { BufferGeometry } from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fbm3, Random } from '../core/math';

import type { Rail } from '../core/rail';
import { RockMaterial } from './materials';
import type { SharedTextures } from './textures';

/** 岩の形の種類の数。 */
export const ROCK_VARIANTS = 4;

/**
 * でこぼこした岩の形を作る。平均の半径は約 1。
 * @param seed 形を変えるための値
 * @param detail 細かさ
 * @returns 形状
 */
export function createRockGeometry(seed: number, detail: number): BufferGeometry {
  const random = new Random(seed * 7919 + 13);
  const source = new IcosahedronGeometry(1, detail);
  source.deleteAttribute('uv');
  source.deleteAttribute('normal');
  const geometry = mergeVertices(source, 1e-4);
  const position = geometry.getAttribute('position') as BufferAttribute;
  const craters = Array.from({ length: 7 }, () => ({
    center: new Vector3(random.range(-1, 1), random.range(-1, 1), random.range(-1, 1)).normalize(),
    size: random.range(0.2, 0.55),
    depth: random.range(0.06, 0.17),
  }));
  const stretch = new Vector3(random.range(0.85, 1.2), random.range(0.68, 0.95), random.range(0.85, 1.15));
  const p = new Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).normalize();
    let radius = 1 + (fbm3(p.x * 1.4 + seed * 9.1, p.y * 1.4, p.z * 1.4, 3) - 0.5) * 1.05;
    radius += (fbm3(p.x * 4.2, p.y * 4.2 + seed * 3.7, p.z * 4.2, 3) - 0.5) * 0.24;
    for (const crater of craters) {
      const d = p.distanceTo(crater.center) / crater.size;
      if (d < 1) radius -= crater.depth * (1 - d * d);
      else if (d < 1.35) radius += crater.depth * 0.35 * (1 - Math.abs(d - 1.12) / 0.23);
    }
    p.multiplyScalar(radius).multiply(stretch);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/** 並べる岩 1 つ分の指定。 */
export interface RockPlacement {
  /** 位置。 */
  readonly position: Vector3;
  /** 半径。 */
  readonly radius: number;
  /** レール上での距離。近い岩だけを描くために使う。 */
  readonly distance: number;
  /** 自転の速さ（ラジアン毎秒）。 */
  readonly spin: number;
}

/** 岩をまとめて描く区切りの長さ。 */
const CHUNK = 700;

/** 大量の岩。レールに沿って区切り、近くの区切りだけを描く。 */
export class RockField {
  /** 場面に置く表示物。 */
  readonly group = new Group();
  /** 岩の質感。 */
  private readonly material: RockMaterial;
  /** 形の一覧（粗いものと細かいもの）。 */
  private readonly geometries: BufferGeometry[] = [];
  /** 区切りごとの表示物。 */
  private readonly chunks: { readonly group: Group; readonly distance: number }[] = [];

  /**
   * @param textures 使い回す模様
   * @param rocks 並べる岩
   * @param color 岩の色
   * @param bump 細かい凹凸を付けるか
   * @param detail 形の細かさ（1 が標準）。小さいほど軽い
   */
  constructor(textures: SharedTextures, rocks: readonly RockPlacement[], color: number, bump: boolean, detail = 1) {
    this.material = new RockMaterial(textures, { color, bump, spin: true, tile: 1.4 });
    for (let i = 0; i < ROCK_VARIANTS; i++) {
      this.geometries.push(createRockGeometry(i + 1, detail < 0.6 ? 3 : 4), createRockGeometry(i + 1, detail < 0.6 ? 6 : detail < 0.9 ? 8 : 12));
    }

    const buckets = new Map<string, RockPlacement[]>();
    rocks.forEach((rock, i) => {
      // 大きい岩ほど細かい形を使う
      const fine = rock.radius > 13 ? 1 : 0;
      const key = `${Math.floor(rock.distance / CHUNK)}/${i % ROCK_VARIANTS}/${fine}`;
      const bucket = buckets.get(key);
      if (bucket) bucket.push(rock);
      else buckets.set(key, [rock]);
    });

    const random = new Random(31);
    const matrix = new Matrix4();
    const rotation = new Quaternion();
    const scale = new Vector3();
    const axis = new Vector3();
    const groups = new Map<number, Group>();
    for (const [key, bucket] of buckets) {
      const [chunk, variant, fine] = key.split('/').map(Number) as [number, number, number];
      // 自転の値は区切りごとに違うので、形状は複製して持たせる
      const geometry = (this.geometries[variant * 2 + fine] as BufferGeometry).clone();
      const spins = new Float32Array(bucket.length * 4);
      const mesh = new InstancedMesh(geometry, this.material, bucket.length);
      bucket.forEach((rock, i) => {
        axis.set(random.range(-1, 1), random.range(-1, 1), random.range(-1, 1)).normalize();
        rotation.setFromAxisAngle(axis, random.range(0, Math.PI * 2));
        matrix.compose(rock.position, rotation, scale.setScalar(rock.radius));
        mesh.setMatrixAt(i, matrix);
        axis.set(random.range(-1, 1), random.range(-1, 1), random.range(-1, 1)).normalize();
        spins.set([axis.x, axis.y, axis.z, rock.spin], i * 4);
      });
      geometry.setAttribute('aSpin', new InstancedBufferAttribute(spins, 4));
      mesh.castShadow = fine === 0;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      let group = groups.get(chunk);
      if (!group) {
        group = new Group();
        groups.set(chunk, group);
        this.group.add(group);
        this.chunks.push({ group, distance: (chunk + 0.5) * CHUNK });
      }
      group.add(mesh);
    }
  }

  /**
   * 自転させ、遠い区切りを隠す。
   * @param time 経過時間（秒）
   * @param distance 自機のレール上の距離
   * @param reach 描く範囲
   */
  update(time: number, distance: number, reach = 2300): void {
    this.material.rock.uTime.value = time;
    for (const chunk of this.chunks) {
      const gap = chunk.distance - distance;
      chunk.group.visible = gap > -CHUNK && gap < reach;
    }
  }

  /** 使い終わった資源を解放する。 */
  dispose(): void {
    this.group.traverse((node) => {
      if (node instanceof InstancedMesh) {
        node.geometry.dispose();
        node.dispose();
      }
    });
    for (const geometry of this.geometries) geometry.dispose();
    this.material.dispose();
  }
}

/** 岩をまき散らすときの指定。 */
export interface ScatterOptions {
  /** 乱数の種。 */
  readonly seed: number;
  /** 始まりの距離。 */
  readonly from: number;
  /** 終わりの距離。 */
  readonly to: number;
  /** 個数。 */
  readonly count: number;
  /** 自機の通り道として空けておく半径。 */
  readonly clearance: number;
  /** レールから離れる最大の距離。 */
  readonly spread: number;
  /** 最小の半径。 */
  readonly minRadius: number;
  /** 最大の半径。 */
  readonly maxRadius: number;
}

/**
 * レールの周りに、通り道を空けて岩をまき散らす。
 * @param rail レール
 * @param options まき方
 * @returns 岩の一覧
 */
export function scatterRocks(rail: Rail, options: ScatterOptions): RockPlacement[] {
  const random = new Random(options.seed);
  const rocks: RockPlacement[] = [];
  for (let i = 0; i < options.count; i++) {
    const distance = random.range(options.from, options.to);
    // 小さい岩を多く、大きい岩を少なくする
    const radius = options.minRadius + (options.maxRadius - options.minRadius) * random.next() ** 2.6;
    const inner = options.clearance + radius * 1.35;
    const away = inner + (options.spread - inner) * random.next() ** 1.5;
    if (away < inner) continue;
    const angle = random.range(0, Math.PI * 2);
    const position = rail.toWorld(distance, Math.cos(angle) * away, Math.sin(angle) * away * 0.72, new Vector3());
    rocks.push({ position, radius, distance, spin: (random.range(0.05, 0.5) * random.sign()) / Math.sqrt(radius) });
  }
  return rocks;
}

/**
 * 小惑星の内部を貫く、でこぼこした洞窟の形を作る。面は内側を向く。
 * @param rail レール
 * @param from 入口の距離
 * @param to 出口の距離
 * @param radius おおよその半径
 * @returns 形状
 */
export function createCaveGeometry(rail: Rail, from: number, to: number, radius: number): BufferGeometry {
  const rings = Math.ceil((to - from) / 9);
  const segments = 36;
  const positions = new Float32Array((rings + 1) * segments * 3);
  const p = new Vector3();
  for (let r = 0; r <= rings; r++) {
    const distance = from + ((to - from) * r) / rings;
    // 入口と出口はラッパのように広げる
    const edge = Math.min(r, rings - r) / 5;
    const flare = edge < 1 ? (1 - edge) ** 2 * 46 : 0;
    for (let s = 0; s < segments; s++) {
      const angle = (s / segments) * Math.PI * 2;
      const c = Math.cos(angle);
      const n = Math.sin(angle);
      const bump =
        (fbm3(c * 1.5 + 5, n * 1.5 + 5, distance * 0.021, 4) - 0.5) * 27 +
        (fbm3(c * 4 + 9, n * 4 + 9, distance * 0.07, 3) - 0.5) * 8;
      const size = Math.max(radius * 0.86, radius + bump) + flare;
      rail.toWorld(distance, c * size * 1.1, n * size * 0.86, p);
      positions.set([p.x, p.y, p.z], (r * segments + s) * 3);
    }
  }
  const index: number[] = [];
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segments; s++) {
      const a = r * segments + s;
      const b = r * segments + ((s + 1) % segments);
      const c = a + segments;
      const d = b + segments;
      index.push(a, b, c, b, d, c);
    }
  }
  const geometry = new IcosahedronGeometry(1, 0) as BufferGeometry;
  geometry.deleteAttribute('uv');
  geometry.deleteAttribute('normal');
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  faceInward(geometry, rail, from, to);
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * 筒の面が内側を向くようにそろえる。
 * @param geometry 筒の形状
 * @param rail レール
 * @param from 始まりの距離
 * @param to 終わりの距離
 */
function faceInward(geometry: BufferGeometry, rail: Rail, from: number, to: number): void {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const middle = Math.floor(position.count / 2);
  const p = new Vector3().fromBufferAttribute(position, middle);
  const n = new Vector3().fromBufferAttribute(normal, middle);
  const center = rail.toWorld((from + to) / 2, 0, 0, new Vector3());
  if (n.dot(center.sub(p)) > 0) return;
  const index = geometry.getIndex() as BufferAttribute;
  for (let i = 0; i < index.count; i += 3) {
    const b = index.getX(i + 1);
    index.setX(i + 1, index.getX(i + 2));
    index.setX(i + 2, b);
  }
  geometry.computeVertexNormals();
}

