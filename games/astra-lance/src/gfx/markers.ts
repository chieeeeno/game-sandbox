/**
 * 照準やロックオンの印など、画面に重ねる図形。
 *
 * 仕上げの効果をかけた後に描くので、ぼけたりにじんだりしない。
 */
import {
  BufferAttribute,
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Vector2,
} from 'three';
import type { WebGLRenderer } from 'three';

/** 図形の種類。 */
export const MarkerKind = {
  /** 手前の照準。 */
  reticle: 0,
  /** 奥の照準。 */
  farReticle: 1,
  /** 狙える敵の囲み。 */
  bracket: 2,
  /** ロックオンした敵の印。 */
  lock: 3,
  /** 画面の外にいる敵の方向。 */
  arrow: 4,
  /** 耐久力の棒。param が残りの割合。 */
  gauge: 5,
  /** 円形の目盛り。param が満ちた割合。 */
  dial: 6,
  /** 命中の印。 */
  hit: 7,
  /** 小さなひし形。 */
  diamond: 8,
} as const;

/** 図形の種類の番号。 */
export type MarkerKindId = (typeof MarkerKind)[keyof typeof MarkerKind];

/** 図形の色。0〜1 の赤・緑・青。 */
export type MarkerColor = readonly [number, number, number];

/** 1 個あたりの数値の個数。 */
const STRIDE = 12;

/** 図形の形の計算。 */
const FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying vec4 vColor;
  varying float vKind;
  varying float vParam;
  varying float vPixel;
  // 線として塗る
  float stroke(float d, float width) { return 1.0 - smoothstep(width, width + vPixel * 1.4, abs(d)); }
  float fill(float d) { return 1.0 - smoothstep(-vPixel * 0.7, vPixel * 0.7, d); }
  float boxSdf(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
  void main() {
    vec2 p = vUv;
    vec2 q = abs(p);
    float line = max(vPixel * 0.9, 0.012);
    float a = 0.0;
    if (vKind < 0.5) {
      // 四隅だけ残した角丸の枠
      float frame = boxSdf(p, vec2(0.62)) - 0.2;
      a = stroke(frame, line * 1.3) * step(0.42, min(q.x, q.y) + 0.12);
      a = max(a, fill(length(p) - max(0.03, vPixel * 1.2)));
    } else if (vKind < 1.5) {
      a = stroke(length(p) - 0.7, line * 1.1);
      a *= step(0.16, min(q.x, q.y));
      a = max(a, stroke(p.x, line) * step(0.55, q.y) * step(q.y, 0.95));
      a = max(a, stroke(p.y, line) * step(0.55, q.x) * step(q.x, 0.95));
      a = max(a, fill(length(p) - max(0.05, vPixel * 1.2)));
    } else if (vKind < 2.5) {
      a = stroke(boxSdf(p, vec2(0.86)), line) * step(0.6, min(q.x, q.y));
    } else if (vKind < 3.5) {
      float d = (q.x + q.y) - 0.92;
      a = stroke(d * 0.707, line * 1.7) * step(0.2, min(q.x, q.y));
      a = max(a, stroke(boxSdf(p, vec2(0.26)), line) * step(0.12, min(q.x, q.y)));
    } else if (vKind < 4.5) {
      // 上向きの矢じり
      float d = max(q.x * 1.25 + p.y * 0.8 - 0.62, -p.y - 0.52 + q.x * 0.55);
      a = fill(d);
    } else if (vKind < 5.5) {
      float frame = boxSdf(p, vec2(0.98, 0.1));
      float inside = fill(frame + 0.03) * step(p.x, vParam * 1.96 - 0.98);
      a = max(stroke(frame, line * 0.6) * 0.6, inside);
    } else if (vKind < 6.5) {
      float angle = fract(atan(p.x, p.y) / 6.2831853 + 1.0);
      float ring = stroke(length(p) - 0.84, 0.05);
      a = ring * (step(angle, vParam) + 0.18);
    } else if (vKind < 7.5) {
      vec2 r = vec2(p.x + p.y, p.x - p.y) * 0.707;
      vec2 s = abs(r);
      a = max(stroke(r.x, line * 1.5) * step(0.38, s.y) * step(s.y, 0.95), stroke(r.y, line * 1.5) * step(0.38, s.x) * step(s.x, 0.95));
    } else {
      a = fill((q.x + q.y) - 0.7) * 0.9;
    }
    a *= vColor.a;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor.rgb, a);
  }`;

/** 画面に重ねる図形をまとめて描く。毎フレーム begin → add → render の順に呼ぶ。 */
export class MarkerBatch {
  /** 現在並んでいる個数。 */
  count = 0;
  /** 図形の値を詰めた配列。 */
  private readonly data: Float32Array;
  /** GPU に送る領域。 */
  private readonly buffer: InstancedInterleavedBuffer;
  /** 表示物。 */
  private readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  /** 図形だけを置く場面。 */
  private readonly scene = new Scene();
  /** 位置を使わないカメラ。 */
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  /**
   * @param capacity 同時に描ける個数
   */
  constructor(private readonly capacity: number) {
    this.data = new Float32Array(capacity * STRIDE);
    this.buffer = new InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buffer.setUsage(DynamicDrawUsage);
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
    );
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    ['aPlace', 'aStyle', 'aTint'].forEach((name, i) => {
      geometry.setAttribute(name, new InterleavedBufferAttribute(this.buffer, 4, i * 4));
    });
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        vertexShader: /* glsl */ `
          attribute vec4 aPlace;
          attribute vec4 aStyle;
          attribute vec4 aTint;
          uniform vec2 uResolution;
          varying vec2 vUv;
          varying vec4 vColor;
          varying float vKind;
          varying float vParam;
          varying float vPixel;
          void main() {
            float c = cos(aPlace.w);
            float s = sin(aPlace.w);
            vec2 corner = mat2(c, s, -s, c) * position.xy * aPlace.z;
            vUv = position.xy;
            vColor = aTint;
            vKind = aStyle.x;
            vParam = aStyle.y;
            vPixel = 1.0 / max(aPlace.z, 1.0);
            gl_Position = vec4(aPlace.xy + corner / uResolution * 2.0, 0.0, 1.0);
          }`,
        fragmentShader: FRAGMENT,
        uniforms: { uResolution: { value: new Vector2(1, 1) } },
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  /** 前のフレームの図形を消して、並べ直しを始める。 */
  begin(): void {
    this.count = 0;
  }

  /**
   * 図形を 1 つ足す。
   * @param kind 種類
   * @param x 横位置（-1〜1）
   * @param y 縦位置（-1〜1、上が正）
   * @param size 半分の大きさ（ピクセル）
   * @param color 色
   * @param alpha 濃さ
   * @param rotation 回転（ラジアン）
   * @param param 種類ごとの値（棒や目盛りの割合）
   */
  add(kind: MarkerKindId, x: number, y: number, size: number, color: MarkerColor, alpha = 1, rotation = 0, param = 0): void {
    if (this.count >= this.capacity) return;
    const o = this.count * STRIDE;
    const d = this.data;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = size;
    d[o + 3] = rotation;
    d[o + 4] = kind;
    d[o + 5] = param;
    d[o + 8] = color[0];
    d[o + 9] = color[1];
    d[o + 10] = color[2];
    d[o + 11] = alpha;
    this.count++;
  }

  /**
   * 並べた図形を画面に重ねて描く。
   * @param renderer 描画装置
   * @param width 画面の幅（ピクセル）
   * @param height 画面の高さ（ピクセル）
   */
  render(renderer: WebGLRenderer, width: number, height: number): void {
    if (this.count === 0) return;
    this.mesh.geometry.instanceCount = this.count;
    (this.mesh.material.uniforms.uResolution!.value as Vector2).set(width, height);
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, this.count * STRIDE);
    this.buffer.needsUpdate = true;
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.camera);
  }
}
