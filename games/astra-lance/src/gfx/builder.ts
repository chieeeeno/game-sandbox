/**
 * 部品を組み合わせて 1 つの形状を作る道具。
 *
 * 機体や艦船は、断面をつないだ胴体・翼・円筒などを足し合わせて作る。
 * 最後に 1 つの形状へまとめるので、どれだけ部品が多くても 1 回の描画で済む。
 */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  TorusGeometry,
  Vector3,
} from 'three';
import type { ColorRepresentation } from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** 3 つの数の組。 */
export type Triple = readonly [number, number, number];

/** 部品を置くときの指定。 */
export interface PartOptions {
  /** 位置。 */
  readonly at?: Triple;
  /** 回転（ラジアン、X→Y→Z の順）。 */
  readonly rotate?: Triple;
  /** 拡大率。 */
  readonly scale?: Triple | number;
  /** 色。 */
  readonly color?: ColorRepresentation;
  /** 自ら光る強さ（0 なら光らない）。 */
  readonly glow?: number;
  /** つや（0 なら普通の装甲、1 なら鏡のようなガラス）。 */
  readonly gloss?: number;
  /** この角度（ラジアン）より浅い角をなめらかに見せる。0 なら平らな面のまま。 */
  readonly smooth?: number;
}

/** 胴体の断面。 */
export interface HullSection {
  /** 前後の位置（前が負）。 */
  readonly z: number;
  /** 幅。 */
  readonly w: number;
  /** 高さ。 */
  readonly h: number;
  /** 中心の左右のずれ。 */
  readonly x?: number;
  /** 中心の上下のずれ。 */
  readonly y?: number;
}

/** 翼の付け根または先端の形。 */
export interface WingSection {
  /** 中心の位置。前後は前縁の位置を表す。 */
  readonly at: Triple;
  /** 前後の長さ。 */
  readonly chord: number;
  /** 厚み。 */
  readonly thickness: number;
}

/**
 * 閉じた形の体積を符号付きで求める。面が外を向いていれば正になる。
 * @param positions 三角形の頂点の並び
 * @returns 符号付きの体積
 */
export function signedVolume(positions: ArrayLike<number>): number {
  let volume = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from({ length: 9 }, (_, k) => positions[i + k] as number) as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    volume += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return volume / 6;
}

/**
 * 輪になった点の列を順につなぎ、両端をふさいだ形を作る。面は必ず外を向く。
 * @param rings 点の輪の列（どの輪も同じ点数）
 * @returns 三角形の頂点の並び
 */
export function connectRings(rings: readonly (readonly Vector3[])[]): number[] {
  const out: number[] = [];
  const push = (...points: Vector3[]): void => {
    for (const p of points) out.push(p.x, p.y, p.z);
  };
  const count = rings[0]?.length ?? 0;
  for (let r = 0; r < rings.length - 1; r++) {
    const a = rings[r] as readonly Vector3[];
    const b = rings[r + 1] as readonly Vector3[];
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      push(a[i]!, a[j]!, b[j]!);
      push(a[i]!, b[j]!, b[i]!);
    }
  }
  const cap = (ring: readonly Vector3[], flip: boolean): void => {
    const center = ring.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(count);
    for (let i = 0; i < count; i++) {
      const p = ring[i]!;
      const q = ring[(i + 1) % count]!;
      if (flip) push(center, q, p);
      else push(center, p, q);
    }
  };
  cap(rings[0]!, true);
  cap(rings[rings.length - 1]!, false);
  if (signedVolume(out) < 0) {
    for (let i = 0; i < out.length; i += 9) {
      for (let k = 0; k < 3; k++) {
        const tmp = out[i + 3 + k]!;
        out[i + 3 + k] = out[i + 6 + k]!;
        out[i + 6 + k] = tmp;
      }
    }
  }
  return out;
}

/** 部品を集めて 1 つの形状にまとめる。 */
export class MeshBuilder {
  /** 頂点の位置。 */
  private readonly positions: number[] = [];
  /** 頂点の向き。 */
  private readonly normals: number[] = [];
  /** 頂点の色。 */
  private readonly colors: number[] = [];
  /** 頂点の光る強さとつや。 */
  private readonly surfaces: number[] = [];
  /** 全体にかける変換。入れ子の組み立てに使う。 */
  private base = new Matrix4();

  /** 現在の三角形の数。 */
  get triangles(): number {
    return this.positions.length / 9;
  }

  /**
   * 指定した変換をかけた状態で部品を足す。
   * @param at 位置
   * @param rotate 回転（ラジアン）
   * @param scale 拡大率
   * @param build 部品を足す処理
   * @returns 自分自身
   */
  group(at: Triple, rotate: Triple, scale: Triple | number, build: () => void): this {
    const saved = this.base;
    this.base = saved.clone().multiply(composeMatrix(at, rotate, scale));
    build();
    this.base = saved;
    return this;
  }

  /**
   * 左右対称の部品を足す。
   * @param build 片側の部品を足す処理（右側として書く）
   * @returns 自分自身
   */
  mirror(build: () => void): this {
    build();
    return this.group([0, 0, 0], [0, 0, 0], [-1, 1, 1], build);
  }

  /**
   * 用意した形状を部品として足す。
   * @param geometry 足す形状
   * @param options 置き方
   * @returns 自分自身
   */
  add(geometry: BufferGeometry, options: PartOptions = {}): this {
    const crease = options.smooth ?? 0;
    let part = geometry.index ? geometry.toNonIndexed() : geometry;
    if (crease > 0) part = toCreasedNormals(part, crease);
    else part.computeVertexNormals();

    const matrix = this.base.clone().multiply(composeMatrix(options.at, options.rotate, options.scale));
    // 左右反転などで裏返る変換では、三角形の頂点の順番を入れ替えて表向きに保つ
    const flipped = matrix.determinant() < 0;
    const normalMatrix = matrix.clone().invert().transpose();
    const color = new Color(options.color ?? 0xffffff);
    const glow = options.glow ?? 0;
    const gloss = options.gloss ?? 0;
    const position = part.getAttribute('position');
    const normal = part.getAttribute('normal');
    const p = new Vector3();
    const n = new Vector3();
    for (let i = 0; i < position.count; i++) {
      const corner = i % 3;
      const source = flipped && corner > 0 ? i - corner + (3 - corner) : i;
      p.fromBufferAttribute(position, source).applyMatrix4(matrix);
      n.fromBufferAttribute(normal, source).transformDirection(normalMatrix);
      this.positions.push(p.x, p.y, p.z);
      this.normals.push(n.x, n.y, n.z);
      this.colors.push(color.r, color.g, color.b);
      this.surfaces.push(glow, gloss);
    }
    return this;
  }

  /**
   * 頂点の並びから部品を足す。
   * @param positions 三角形の頂点の並び
   * @param options 置き方
   * @returns 自分自身
   */
  private addTriangles(positions: readonly number[], options: PartOptions): this {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    return this.add(geometry, options);
  }

  /**
   * 直方体を足す。
   * @param w 幅
   * @param h 高さ
   * @param d 奥行き
   * @param options 置き方
   * @returns 自分自身
   */
  box(w: number, h: number, d: number, options: PartOptions = {}): this {
    return this.add(new BoxGeometry(w, h, d), options);
  }

  /**
   * 角を落とした四角い断面をつないだ胴体を足す。角に光が当たり、金属らしく見える。
   * @param sections 断面（前から順に 2 つ以上）
   * @param chamfer 角を落とす割合（0〜0.5）
   * @param options 置き方
   * @returns 自分自身
   */
  hull(sections: readonly HullSection[], chamfer: number, options: PartOptions = {}): this {
    const rings = sections.map((s) => {
      const hw = s.w / 2;
      const hh = s.h / 2;
      const c = Math.min(s.w, s.h) * chamfer;
      const corners: [number, number][] = [
        [hw, -hh + c],
        [hw, hh - c],
        [hw - c, hh],
        [-hw + c, hh],
        [-hw, hh - c],
        [-hw, -hh + c],
        [-hw + c, -hh],
        [hw - c, -hh],
      ];
      return corners.map(([x, y]) => new Vector3(x + (s.x ?? 0), y + (s.y ?? 0), s.z));
    });
    return this.addTriangles(connectRings(rings), options);
  }

  /**
   * 丸みのある断面をつないだ胴体を足す。
   * @param sections 断面（前から順に 2 つ以上）
   * @param options 置き方。exponent を大きくすると角ばる
   * @returns 自分自身
   */
  loft(
    sections: readonly HullSection[],
    options: PartOptions & { readonly segments?: number; readonly exponent?: number } = {},
  ): this {
    const segments = options.segments ?? 16;
    const power = 2 / (options.exponent ?? 2.4);
    const rings = sections.map((s) =>
      Array.from({ length: segments }, (_, i) => {
        const angle = (i / segments) * Math.PI * 2;
        const c = Math.cos(angle);
        const n = Math.sin(angle);
        return new Vector3(
          (Math.sign(c) * Math.abs(c) ** power * s.w) / 2 + (s.x ?? 0),
          (Math.sign(n) * Math.abs(n) ** power * s.h) / 2 + (s.y ?? 0),
          s.z,
        );
      }),
    );
    return this.addTriangles(connectRings(rings), { smooth: 0.9, ...options });
  }

  /**
   * 翼を足す。
   * @param root 付け根
   * @param tip 先端
   * @param options 置き方
   * @returns 自分自身
   */
  wing(root: WingSection, tip: WingSection, options: PartOptions = {}): this {
    const span = new Vector3(tip.at[0] - root.at[0], tip.at[1] - root.at[1], 0).normalize();
    // 厚みは翼の広がる向きと直角に付ける。垂直尾翼でも正しい厚みになる
    const thickness = new Vector3(-span.y, span.x, 0);
    const ring = (s: WingSection): Vector3[] => {
      const point = (z: number, y: number): Vector3 =>
        new Vector3(s.at[0], s.at[1], s.at[2] + z * s.chord).addScaledVector(thickness, y * s.thickness);
      return [point(0, 0), point(0.22, 0.46), point(0.62, 0.5), point(1, 0.06), point(1, -0.06), point(0.62, -0.5), point(0.22, -0.46)];
    };
    return this.addTriangles(connectRings([ring(root), ring(tip)]), options);
  }

  /**
   * 向かい合う 2 つの多角形をつないだ立体を足す。
   * @param bottom 片側の頂点
   * @param top もう片側の頂点（同じ数、同じ順番）
   * @param options 置き方
   * @returns 自分自身
   */
  prism(bottom: readonly Triple[], top: readonly Triple[], options: PartOptions = {}): this {
    const ring = (points: readonly Triple[]): Vector3[] => points.map((p) => new Vector3(...p));
    return this.addTriangles(connectRings([ring(bottom), ring(top)]), options);
  }

  /**
   * 前後に伸びる円筒を足す。
   * @param front 前側の半径
   * @param back 後ろ側の半径
   * @param length 長さ
   * @param segments 円周の分割数
   * @param options 置き方
   * @returns 自分自身
   */
  tube(front: number, back: number, length: number, segments: number, options: PartOptions = {}): this {
    const geometry = new CylinderGeometry(back, front, length, segments);
    // 円筒は縦向きに作られるので、手前（+Z）が後ろ側になるよう寝かせる
    geometry.rotateX(Math.PI / 2);
    return this.add(geometry, { smooth: segments > 8 ? 0.9 : 0, ...options });
  }

  /**
   * 球を足す。
   * @param radius 半径
   * @param detail 細かさ
   * @param options 置き方
   * @returns 自分自身
   */
  sphere(radius: number, detail: number, options: PartOptions = {}): this {
    return this.add(new IcosahedronGeometry(radius, detail), { smooth: 1, ...options });
  }

  /**
   * 前を向いた輪を足す。
   * @param radius 輪の半径
   * @param tube 輪の太さ
   * @param segments 円周の分割数
   * @param options 置き方
   * @returns 自分自身
   */
  ring(radius: number, tube: number, segments: number, options: PartOptions = {}): this {
    return this.add(new TorusGeometry(radius, tube, 6, segments), options);
  }

  /**
   * 集めた部品を 1 つの形状にまとめる。
   * @returns まとめた形状
   */
  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 3));
    geometry.setAttribute('aSurface', new BufferAttribute(new Float32Array(this.surfaces), 2));
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    return geometry;
  }
}

/**
 * 形状を前後 2 つに切り分ける。艦が折れて沈む様子に使う。
 * @param geometry 切り分ける形状（三角形ごとに頂点を持つもの）
 * @param z 切る位置
 * @returns 前側と後ろ側の形状
 */
export function splitGeometry(geometry: BufferGeometry, z: number): [BufferGeometry, BufferGeometry] {
  const position = geometry.getAttribute('position');
  const sides: [number[], number[]] = [[], []];
  for (let i = 0; i < position.count; i += 3) {
    const middle = (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3;
    sides[middle < z ? 0 : 1].push(i, i + 1, i + 2);
  }
  const pick = (vertices: readonly number[]): BufferGeometry => {
    const part = new BufferGeometry();
    for (const name of Object.keys(geometry.attributes)) {
      const source = geometry.getAttribute(name);
      const { itemSize } = source;
      const values = new Float32Array(vertices.length * itemSize);
      vertices.forEach((vertex, i) => {
        for (let k = 0; k < itemSize; k++) values[i * itemSize + k] = source.getComponent(vertex, k);
      });
      part.setAttribute(name, new BufferAttribute(values, itemSize));
    }
    part.computeBoundingSphere();
    return part;
  };
  return [pick(sides[0]), pick(sides[1])];
}

/**
 * 位置・回転・拡大率から変換行列を作る。
 * @param at 位置
 * @param rotate 回転（ラジアン）
 * @param scale 拡大率
 * @returns 変換行列
 */
function composeMatrix(at: Triple = [0, 0, 0], rotate: Triple = [0, 0, 0], scale: Triple | number = 1): Matrix4 {
  const s = typeof scale === 'number' ? new Vector3(scale, scale, scale) : new Vector3(...scale);
  const q = new Quaternion().setFromEuler(new Euler(...rotate));
  return new Matrix4().compose(new Vector3(...at), q, s);
}
