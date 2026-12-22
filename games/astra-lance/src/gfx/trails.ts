/**
 * ミサイルや翼の先が残す軌跡。
 *
 * 通った点を覚えておき、カメラの方を向いた細い帯としてまとめて描く。
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Mesh, ShaderMaterial, Vector3 } from 'three';

/** 軌跡の見た目の指定。 */
export interface TrailOptions {
  /** 色。 */
  readonly color: Color;
  /** 太さ。 */
  readonly width: number;
  /** 消えるまでの時間（秒）。 */
  readonly life: number;
}

/** 1 本の軌跡。 */
export class Trail {
  /** 通った点（新しい順）。 */
  readonly points: Vector3[] = [];
  /** 各点を通ってからの時間。 */
  readonly ages: number[] = [];
  /** これ以上伸びない状態か。残りが消えたら再利用される。 */
  released = false;
  /** 色。 */
  readonly color: Color;
  /** 太さ。 */
  width: number;
  /** 消えるまでの時間（秒）。 */
  life: number;
  /** 濃さ。 */
  opacity = 1;

  /**
   * @param options 見た目の指定
   * @param maxPoints 覚えておく点の数
   */
  constructor(
    options: TrailOptions,
    private readonly maxPoints: number,
  ) {
    this.color = options.color.clone();
    this.width = options.width;
    this.life = options.life;
  }

  /**
   * 先端の位置を更新する。ある程度離れたら新しい点として残す。
   * @param position 現在の位置
   */
  extend(position: Vector3): void {
    if (this.released) return;
    const interval = this.life / (this.maxPoints - 1);
    const second = this.points[1];
    if (this.points.length === 0) {
      this.points.push(position.clone(), position.clone());
      this.ages.push(0, 0);
      return;
    }
    (this.points[0] as Vector3).copy(position);
    this.ages[0] = 0;
    if (second && (this.ages[1] as number) >= interval) {
      // 使い終わった点を使い回して、メモリの確保を避ける
      const recycled = this.points.length >= this.maxPoints ? (this.points.pop() as Vector3) : new Vector3();
      if (this.ages.length >= this.maxPoints) this.ages.pop();
      this.points.unshift(recycled.copy(position));
      this.ages.unshift(0);
    }
  }

  /** 伸ばすのをやめて、自然に消えるのを待つ。 */
  release(): void {
    this.released = true;
  }

  /**
   * 時間を進め、古くなった点を捨てる。
   * @param dt 経過秒数
   */
  advance(dt: number): void {
    for (let i = 0; i < this.ages.length; i++) this.ages[i]! += dt;
    while (this.ages.length > 0 && (this.ages[this.ages.length - 1] as number) > this.life) {
      this.ages.pop();
      this.points.pop();
    }
  }
}

/** すべての軌跡をまとめて描く。 */
export class TrailSystem {
  /** 場面に置く表示物。 */
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  /** 現在の軌跡。 */
  private trails: Trail[] = [];
  /** 頂点の位置。 */
  private readonly positions: Float32Array;
  /** 頂点での軌跡の向き。 */
  private readonly directions: Float32Array;
  /** 左右の別と太さ。 */
  private readonly shapes: Float32Array;
  /** 色と濃さ。 */
  private readonly colors: Float32Array;

  /**
   * @param maxTrails 同時に描ける本数
   * @param maxPoints 1 本あたりの点の数
   */
  constructor(
    private readonly maxTrails: number,
    private readonly maxPoints: number,
  ) {
    const vertices = maxTrails * maxPoints * 2;
    this.positions = new Float32Array(vertices * 3);
    this.directions = new Float32Array(vertices * 3);
    this.shapes = new Float32Array(vertices * 2);
    this.colors = new Float32Array(vertices * 4);
    const geometry = new BufferGeometry();
    const add = (name: string, array: Float32Array, size: number): void => {
      geometry.setAttribute(name, new BufferAttribute(array, size).setUsage(DynamicDrawUsage));
    };
    add('position', this.positions, 3);
    add('aDirection', this.directions, 3);
    add('aShape', this.shapes, 2);
    add('aColor', this.colors, 4);
    const index: number[] = [];
    for (let t = 0; t < maxTrails; t++) {
      for (let p = 0; p < maxPoints - 1; p++) {
        const v = (t * maxPoints + p) * 2;
        index.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
      }
    }
    geometry.setIndex(index);
    geometry.setDrawRange(0, 0);
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        vertexShader: /* glsl */ `
          attribute vec3 aDirection;
          attribute vec2 aShape;
          attribute vec4 aColor;
          varying vec4 vColor;
          varying float vSide;
          void main() {
            vec4 mv = viewMatrix * vec4(position, 1.0);
            vec3 d = mat3(viewMatrix) * aDirection;
            vec3 side = cross(d, normalize(mv.xyz));
            float l = length(side);
            mv.xyz += (l > 1e-4 ? side / l : vec3(0.0)) * aShape.x * aShape.y;
            vColor = aColor;
            vSide = aShape.x;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          varying vec4 vColor;
          varying float vSide;
          void main() {
            float soft = 1.0 - vSide * vSide;
            gl_FragColor = vec4(vColor.rgb * vColor.a * soft * soft, 1.0);
          }`,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: 2,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 18;
  }

  /**
   * 新しい軌跡を始める。
   * @param options 見た目の指定
   * @returns 軌跡。上限に達しているときは、最も古いものを消して作る
   */
  create(options: TrailOptions): Trail {
    if (this.trails.length >= this.maxTrails) this.trails.shift();
    const trail = new Trail(options, this.maxPoints);
    this.trails.push(trail);
    return trail;
  }

  /** 現在の本数。 */
  get count(): number {
    return this.trails.length;
  }

  /**
   * 時間を進めて、描画する形を作り直す。
   * @param dt 経過秒数
   */
  update(dt: number): void {
    for (const trail of this.trails) trail.advance(dt);
    this.trails = this.trails.filter((trail) => !trail.released || trail.points.length > 1);
    const { positions, directions, shapes, colors, maxPoints } = this;
    this.trails.forEach((trail, t) => {
      const last = trail.points.length - 1;
      for (let p = 0; p < maxPoints; p++) {
        const i = Math.min(p, Math.max(last, 0));
        const point = trail.points[i];
        const before = trail.points[Math.max(0, i - 1)];
        const after = trail.points[Math.min(Math.max(last, 0), i + 1)];
        const fade = point && p <= last ? Math.max(0, 1 - (trail.ages[i] as number) / trail.life) : 0;
        for (let s = 0; s < 2; s++) {
          const v = (t * maxPoints + p) * 2 + s;
          positions[v * 3] = point?.x ?? 0;
          positions[v * 3 + 1] = point?.y ?? 0;
          positions[v * 3 + 2] = point?.z ?? 0;
          directions[v * 3] = (before?.x ?? 0) - (after?.x ?? 0);
          directions[v * 3 + 1] = (before?.y ?? 0) - (after?.y ?? 0);
          directions[v * 3 + 2] = (before?.z ?? 0) - (after?.z ?? 0);
          shapes[v * 2] = s === 0 ? -1 : 1;
          shapes[v * 2 + 1] = trail.width * (0.35 + 0.65 * fade);
          colors[v * 4] = trail.color.r;
          colors[v * 4 + 1] = trail.color.g;
          colors[v * 4 + 2] = trail.color.b;
          colors[v * 4 + 3] = fade * fade * trail.opacity;
        }
      }
    });
    const geometry = this.mesh.geometry;
    const vertices = this.trails.length * maxPoints * 2;
    geometry.setDrawRange(0, this.trails.length * (maxPoints - 1) * 6);
    for (const name of ['position', 'aDirection', 'aShape', 'aColor']) {
      const attribute = geometry.getAttribute(name) as BufferAttribute;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, vertices * attribute.itemSize);
      attribute.needsUpdate = true;
    }
    this.mesh.visible = this.trails.length > 0;
  }

  /** すべての軌跡を消す。 */
  clear(): void {
    this.trails = [];
  }
}
