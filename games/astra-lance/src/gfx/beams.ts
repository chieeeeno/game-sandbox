/**
 * 弾・レーザー・噴射炎など、2 点を結ぶ光の帯。
 *
 * 毎フレーム「この 2 点の間にこの色の光」と並べ直して、まとめて 1 回で描く。
 */
import {
  AddEquation,
  BufferAttribute,
  CustomBlending,
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
} from 'three';
import type { Color, Vector3 } from 'three';

/** 光の帯の見た目。 */
export const BeamStyle = {
  /** 光弾。 */
  bolt: 0,
  /** 敵の弾。明るい背景でも見えるよう、周りを暗く縁取る。 */
  orb: 1,
  /** 太いレーザー。 */
  laser: 2,
  /** 噴射炎。始点が噴射口で、終点に向かって細くなる。 */
  flame: 3,
} as const;

/** 光の帯の見た目の番号。 */
export type BeamStyleId = (typeof BeamStyle)[keyof typeof BeamStyle];

/** 1 本あたりの数値の個数。 */
const STRIDE = 12;

/** 帯をカメラの方へ向ける計算。 */
const VERTEX = /* glsl */ `
  attribute vec4 aFrom;
  attribute vec4 aTo;
  attribute vec4 aTint;
  varying vec2 vPos;
  varying float vHalf;
  varying float vAlong;
  varying vec3 vTint;
  varying float vPower;
  varying float vStyle;
  const float NEAR = -0.7;
  void main() {
    vec3 a = (viewMatrix * vec4(aFrom.xyz, 1.0)).xyz;
    vec3 b = (viewMatrix * vec4(aTo.xyz, 1.0)).xyz;
    float w = aFrom.w;
    // カメラより手前に来た部分を切り落とす
    if (a.z > NEAR && b.z > NEAR) {
      gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
      return;
    }
    if (a.z > NEAR) a = mix(b, a, (NEAR - b.z) / (a.z - b.z));
    else if (b.z > NEAR) b = mix(a, b, (NEAR - a.z) / (b.z - a.z));
    vec3 view = normalize((a + b) * 0.5);
    vec3 d = b - a;
    vec3 flatDir = d - view * dot(d, view);
    float flatLength = length(flatDir);
    vec3 along = flatLength > 1e-3 ? flatDir / flatLength : normalize(cross(view, vec3(1.0, 0.0, 0.0)));
    vec3 side = normalize(cross(along, view));
    float t = position.y * 0.5 + 0.5;
    vec3 p = mix(a, b, t) + side * position.x * w + along * position.y * w;
    vHalf = flatLength / w * 0.5;
    vPos = vec2(position.x, position.y * (vHalf + 1.0));
    vAlong = t;
    vTint = aTint.rgb;
    vPower = aTo.w;
    vStyle = aTint.w;
    gl_Position = projectionMatrix * vec4(p, 1.0);
  }`;

/** 帯の 1 画素ごとの計算。 */
const FRAGMENT = /* glsl */ `
  uniform float uTime;
  varying vec2 vPos;
  varying float vHalf;
  varying float vAlong;
  varying vec3 vTint;
  varying float vPower;
  varying float vStyle;
  float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  void main() {
    float r = length(vec2(vPos.x, max(abs(vPos.y) - vHalf, 0.0)));
    vec3 light;
    float cover = 0.0;
    if (vStyle < 0.5) {
      float glow = max(0.0, 1.0 - r);
      light = vTint * glow * glow * 1.7 + vec3(1.0) * smoothstep(0.4, 0.14, r) * 1.6;
    } else if (vStyle < 1.5) {
      float pulse = 0.88 + 0.12 * sin(uTime * 24.0);
      float body = smoothstep(0.74, 0.52, r);
      light = vTint * body * 1.8 * pulse + vec3(1.0, 0.95, 0.88) * smoothstep(0.42, 0.24, r) * 2.0;
      light += vTint * max(0.0, 1.0 - r) * 0.35;
      cover = smoothstep(1.0, 0.7, r) * 0.65;
    } else if (vStyle < 2.5) {
      float x = abs(vPos.x);
      float flow = 0.86 + 0.14 * sin(vPos.y * 1.7 - uTime * 46.0) * sin(vPos.y * 0.61 + uTime * 23.0);
      float ends = smoothstep(vHalf + 1.0, vHalf - 0.5, abs(vPos.y));
      light = vTint * pow(max(0.0, 1.0 - x), 2.0) * 1.9 * flow + vec3(1.0) * smoothstep(0.36 * flow, 0.08, x) * 2.4;
      light *= ends;
    } else {
      // 噴射炎：先へ行くほど細く暗くなり、小刻みに揺れる
      float t = clamp(vAlong, 0.0, 1.0);
      float flicker = 0.88 + 0.12 * hash(floor(uTime * 60.0) + vHalf);
      float width = mix(0.8, 0.08, pow(t, 0.7));
      float x = abs(vPos.x) / width;
      float body = max(0.0, 1.0 - x * x) * (1.0 - t) * (1.0 - t);
      float diamond = 0.75 + 0.45 * sin(t * 30.0) * (1.0 - t);
      light = (vTint * body * 2.2 * diamond + vec3(1.0) * max(0.0, 1.0 - x * 2.4) * pow(1.0 - t, 4.0) * 1.8) * flicker;
      light *= smoothstep(vHalf + 1.0, vHalf - 0.2, abs(vPos.y) + step(vPos.y, 0.0) * 0.7);
    }
    gl_FragColor = vec4(light * vPower, cover * min(vPower, 1.0));
  }`;

/** 光の帯をまとめて描く。毎フレーム begin → add → end の順に呼ぶ。 */
export class BeamBatch {
  /** 場面に置く表示物。 */
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  /** 現在並んでいる本数。 */
  count = 0;
  /** 帯の値を詰めた配列。 */
  private readonly data: Float32Array;
  /** GPU に送る領域。 */
  private readonly buffer: InstancedInterleavedBuffer;

  /**
   * @param capacity 同時に描ける本数
   */
  constructor(readonly capacity: number) {
    this.data = new Float32Array(capacity * STRIDE);
    this.buffer = new InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buffer.setUsage(DynamicDrawUsage);
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
    );
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    ['aFrom', 'aTo', 'aTint'].forEach((name, i) => {
      geometry.setAttribute(name, new InterleavedBufferAttribute(this.buffer, 4, i * 4));
    });
    geometry.instanceCount = 0;
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { uTime: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        side: 2,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 25;
  }

  /** 前のフレームの帯を消して、並べ直しを始める。 */
  begin(): void {
    this.count = 0;
  }

  /**
   * 光の帯を 1 本足す。上限を超えた分は無視する。
   * @param from 始点
   * @param to 終点（始点と同じなら丸い光になる）
   * @param width 太さ
   * @param color 色
   * @param power 明るさ
   * @param style 見た目
   */
  add(from: Vector3, to: Vector3, width: number, color: Color, power: number, style: BeamStyleId): void {
    if (this.count >= this.capacity) return;
    const o = this.count * STRIDE;
    const d = this.data;
    d[o] = from.x;
    d[o + 1] = from.y;
    d[o + 2] = from.z;
    d[o + 3] = width;
    d[o + 4] = to.x;
    d[o + 5] = to.y;
    d[o + 6] = to.z;
    d[o + 7] = power;
    d[o + 8] = color.r;
    d[o + 9] = color.g;
    d[o + 10] = color.b;
    d[o + 11] = style;
    this.count++;
  }

  /**
   * 並べ終えた帯を GPU に送る。
   * @param time 経過時間（秒）
   */
  end(time: number): void {
    this.mesh.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    this.mesh.material.uniforms.uTime!.value = time % 100;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, this.count * STRIDE);
    this.buffer.needsUpdate = true;
  }
}
