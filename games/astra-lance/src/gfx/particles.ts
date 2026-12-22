/**
 * 爆炎・火花・煙などの粒子。
 *
 * 1 粒ごとの動きは GPU が計算する。CPU は生まれた瞬間の値を書き込むだけなので、
 * 数千粒を出しても軽い。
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
import type { Color, Texture, Vector3 } from 'three';

/** 粒子の種類。 */
export const ParticleKind = {
  /** やわらかい光の玉。 */
  glow: 0,
  /** 揺らめく炎。 */
  fire: 1,
  /** 煙。 */
  smoke: 2,
  /** 進む向きに伸びる火花。 */
  spark: 3,
  /** 広がる衝撃波の輪。 */
  ring: 4,
  /** 十字に伸びる閃光。 */
  star: 5,
} as const;

/** 粒子の種類の番号。 */
export type ParticleKindId = (typeof ParticleKind)[keyof typeof ParticleKind];

/** 1 粒あたりの数値の個数。 */
const STRIDE = 20;

/** 粒子を生むときの指定。 */
export interface ParticleSpec {
  /** 種類。 */
  readonly kind: ParticleKindId;
  /** 生まれる位置。 */
  readonly position: Vector3;
  /** 最初の速度。 */
  readonly velocity: Vector3;
  /** 寿命（秒）。 */
  readonly life: number;
  /** 生まれたときの大きさ。 */
  readonly sizeStart: number;
  /** 消えるときの大きさ。 */
  readonly sizeEnd: number;
  /** 生まれたときの色。 */
  readonly colorStart: Color;
  /** 消えるときの色。 */
  readonly colorEnd: Color;
  /** 空気抵抗のような減速の強さ。 */
  readonly drag?: number;
  /** 進む向きに引き伸ばす量（火花用）。 */
  readonly stretch?: number;
  /** 最初の回転角。 */
  readonly rotation?: number;
  /** 生まれるまでの遅れ（秒）。 */
  readonly delay?: number;
}

/** 粒子の動きと見た目の計算。 */
const VERTEX = /* glsl */ `
  attribute vec4 aStart;
  attribute vec4 aVelocity;
  attribute vec4 aColorA;
  attribute vec4 aColorB;
  attribute vec4 aShape;
  uniform float uTime;
  varying vec2 vUv;
  varying float vAge;
  varying float vKind;
  varying float vSeed;
  varying vec3 vColorA;
  varying vec3 vColorB;
  varying float vNear;
  void main() {
    float age = uTime - aStart.w;
    float t = age / max(aVelocity.w, 1e-4);
    if (age < 0.0 || t >= 1.0) {
      gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
      return;
    }
    float drag = aColorB.w;
    float travelled = drag > 0.001 ? (1.0 - exp(-drag * age)) / drag : age;
    vec4 mv = viewMatrix * vec4(aStart.xyz + aVelocity.xyz * travelled, 1.0);
    float size = mix(aShape.x, aShape.y, 1.0 - (1.0 - t) * (1.0 - t));
    vec2 corner = position.xy;
    if (aShape.w > 0.0) {
      vec3 vv = mat3(viewMatrix) * aVelocity.xyz * exp(-drag * age);
      float speed = length(vv.xy);
      vec2 along = speed > 1e-3 ? vv.xy / speed : vec2(0.0, 1.0);
      mv.xy += vec2(-along.y, along.x) * corner.x * size + along * corner.y * (size + speed * aShape.w);
    } else {
      float angle = aShape.z + age * (fract(aShape.z * 7.13) - 0.5) * 1.6;
      float c = cos(angle);
      float s = sin(angle);
      mv.xy += mat2(c, s, -s, c) * corner * size;
    }
    // カメラのすぐ近くの大きな粒子は薄くして、画面が真っ白になるのを防ぐ
    vNear = mix(0.12, 1.0, smoothstep(size * 0.25, size * 1.6 + 3.0, -mv.z));
    vUv = corner;
    vAge = t;
    vKind = aColorA.w;
    vSeed = fract(aShape.z * 3.71 + aStart.w * 0.77);
    vColorA = aColorA.rgb;
    vColorB = aColorB.rgb;
    gl_Position = projectionMatrix * mv;
  }`;

/** 粒子の 1 画素ごとの計算。 */
const FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  varying vec2 vUv;
  varying float vAge;
  varying float vKind;
  varying float vSeed;
  varying vec3 vColorA;
  varying vec3 vColorB;
  varying float vNear;
  void main() {
    float r = length(vUv);
    vec3 light = vec3(0.0);
    float cover = 0.0;
    vec3 base = mix(vColorA, vColorB, vAge);
    if (vKind < 0.5) {
      float g = exp(-r * r * 5.0) - 0.0067;
      light = base * max(g, 0.0) * (1.0 - vAge);
    } else if (vKind < 1.5) {
      // 炎：雲の模様を時間とともに削っていき、ちぎれて消えるように見せる
      vec2 uv = vUv * 0.22 + vSeed * vec2(3.1, 7.7);
      float n = texture2D(uNoise, uv + vec2(0.0, vAge * 0.05)).r * 0.62 + texture2D(uNoise, uv * 2.3 - vAge * 0.09).g * 0.38;
      float body = (1.0 - r) * 1.35 + (n - 0.5) * 1.5 - vAge * vAge * 1.25;
      float alpha = smoothstep(0.0, 0.32, body) * step(r, 1.0);
      float heat = clamp(body * 1.25 - vAge * 0.85, 0.0, 1.0);
      vec3 fire = mix(vColorB, vColorA, smoothstep(0.0, 0.45, heat));
      fire = mix(fire, vColorA * vec3(1.6, 1.5, 1.35) + 0.6, smoothstep(0.5, 1.0, heat));
      light = fire * alpha * (1.0 - vAge * vAge);
      cover = alpha * mix(0.75, 0.25, vAge);
    } else if (vKind < 2.5) {
      vec2 uv = vUv * 0.2 + vSeed * vec2(5.3, 2.9);
      float n = texture2D(uNoise, uv + vAge * 0.03).r;
      float body = (1.0 - r) * 1.2 + (n - 0.55) * 1.2 - vAge * 0.35;
      float alpha = smoothstep(0.0, 0.75, body) * (1.0 - vAge) * min(1.0, vAge * 8.0) * 0.6;
      light = base * alpha * (0.55 + 0.7 * n);
      cover = alpha;
    } else if (vKind < 3.5) {
      float g = max(0.0, 1.0 - abs(vUv.x)) * max(0.0, 1.0 - vUv.y * vUv.y);
      light = base * g * g * (1.0 - vAge);
    } else if (vKind < 4.5) {
      float width = mix(0.22, 0.05, vAge);
      float g = smoothstep(width, 0.0, abs(r - 0.86)) + 0.12 * smoothstep(0.9, 0.2, r) * (1.0 - vAge);
      light = base * g * (1.0 - vAge) * (1.0 - vAge);
    } else {
      vec2 a = abs(vUv);
      float g = exp(-a.y * 26.0) * max(0.0, 1.0 - a.x) + exp(-a.x * 26.0) * max(0.0, 1.0 - a.y) + exp(-r * r * 16.0) * 1.4;
      light = base * g * (1.0 - vAge);
    }
    if (cover < 0.004 && light.r + light.g + light.b < 0.004) discard;
    gl_FragColor = vec4(light * vNear, cover * vNear);
  }`;

/** 粒子をまとめて管理する。 */
export class ParticleSystem {
  /** 場面に置く表示物。 */
  readonly mesh: Mesh;
  /** 粒子の値を詰めた配列。 */
  private readonly data: Float32Array;
  /** GPU に送る領域。 */
  private readonly buffer: InstancedInterleavedBuffer;
  /** 見た目の計算。 */
  private readonly material: ShaderMaterial;
  /** 次に書き込む場所。 */
  private cursor = 0;
  /** 前回の更新から書き込んだ数。 */
  private dirty = 0;
  /** 現在の時刻（秒）。 */
  private time = 0;

  /**
   * @param capacity 同時に出せる粒子の数。超えると古いものから消える
   * @param noise 炎と煙に使う雲の模様
   */
  constructor(
    readonly capacity: number,
    noise: Texture | null,
  ) {
    this.data = new Float32Array(capacity * STRIDE);
    // まだ生まれていない粒子は、寿命が過ぎた扱いにしておく
    for (let i = 0; i < capacity; i++) this.data[i * STRIDE + 3] = -1e6;
    this.buffer = new InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buffer.setUsage(DynamicDrawUsage);
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
    );
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    ['aStart', 'aVelocity', 'aColorA', 'aColorB', 'aShape'].forEach((name, i) => {
      geometry.setAttribute(name, new InterleavedBufferAttribute(this.buffer, 4, i * 4));
    });
    geometry.instanceCount = capacity;
    this.material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { uTime: { value: 0 }, uNoise: { value: noise } },
      transparent: true,
      depthWrite: false,
      // 光は足し算、煙は塗りつぶしを、1 回の描画で両立させる
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    });
    this.mesh = new Mesh(geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
  }

  /**
   * 粒子を 1 つ生む。
   * @param spec 粒子の指定
   */
  emit(spec: ParticleSpec): void {
    const o = this.cursor * STRIDE;
    const d = this.data;
    const { position: p, velocity: v, colorStart: a, colorEnd: b } = spec;
    d[o] = p.x;
    d[o + 1] = p.y;
    d[o + 2] = p.z;
    d[o + 3] = this.time + (spec.delay ?? 0);
    d[o + 4] = v.x;
    d[o + 5] = v.y;
    d[o + 6] = v.z;
    d[o + 7] = spec.life;
    d[o + 8] = a.r;
    d[o + 9] = a.g;
    d[o + 10] = a.b;
    d[o + 11] = spec.kind;
    d[o + 12] = b.r;
    d[o + 13] = b.g;
    d[o + 14] = b.b;
    d[o + 15] = spec.drag ?? 0;
    d[o + 16] = spec.sizeStart;
    d[o + 17] = spec.sizeEnd;
    d[o + 18] = spec.rotation ?? 0;
    d[o + 19] = spec.stretch ?? 0;
    this.cursor = (this.cursor + 1) % this.capacity;
    this.dirty++;
  }

  /**
   * 時間を進め、新しく生まれた分だけを GPU に送る。
   * @param dt 経過秒数
   */
  update(dt: number): void {
    this.time += dt;
    this.material.uniforms.uTime!.value = this.time;
    if (this.dirty === 0) return;
    this.buffer.clearUpdateRanges();
    const count = Math.min(this.dirty, this.capacity);
    const start = (this.cursor - count + this.capacity) % this.capacity;
    if (start + count <= this.capacity) {
      this.buffer.addUpdateRange(start * STRIDE, count * STRIDE);
    } else {
      this.buffer.addUpdateRange(start * STRIDE, (this.capacity - start) * STRIDE);
      this.buffer.addUpdateRange(0, this.cursor * STRIDE);
    }
    this.buffer.needsUpdate = true;
    this.dirty = 0;
  }

  /** すべての粒子を消す。 */
  clear(): void {
    for (let i = 0; i < this.capacity; i++) this.data[i * STRIDE + 3] = -1e6;
    this.dirty = this.capacity;
  }

  /**
   * 現在見えている粒子の数を数える。負荷の確認とテストに使う。
   * @returns 粒子の数
   */
  countAlive(): number {
    let alive = 0;
    for (let i = 0; i < this.capacity; i++) {
      const age = this.time - (this.data[i * STRIDE + 3] as number);
      if (age >= 0 && age < (this.data[i * STRIDE + 7] as number)) alive++;
    }
    return alive;
  }
}
