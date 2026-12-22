/** 飛び散る破片。粒子と同じく、生まれた瞬間の値だけを書き込み、動きは GPU が計算する。 */
import {
  Color,
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  ShaderMaterial,
  TetrahedronGeometry,
  Vector3,
} from 'three';
import { Random } from '../core/math';

/** 1 個あたりの数値の個数。 */
const STRIDE = 16;

/** 飛び散る破片をまとめて管理する。 */
export class DebrisSystem {
  /** 場面に置く表示物。 */
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  /** 破片の値を詰めた配列。 */
  private readonly data: Float32Array;
  /** GPU に送る領域。 */
  private readonly buffer: InstancedInterleavedBuffer;
  /** 形や回転をばらつかせる乱数。 */
  private readonly random = new Random(4242);
  /** 次に書き込む場所。 */
  private cursor = 0;
  /** 現在の時刻（秒）。 */
  private time = 0;

  /**
   * @param capacity 同時に出せる破片の数
   * @param sunDirection 太陽の方向（参照を持ち続ける）
   * @param sunColor 太陽の色（参照を持ち続ける）
   */
  constructor(
    private readonly capacity: number,
    sunDirection: Vector3,
    sunColor: Color,
  ) {
    this.data = new Float32Array(capacity * STRIDE);
    for (let i = 0; i < capacity; i++) this.data[i * STRIDE + 3] = -1e6;
    this.buffer = new InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buffer.setUsage(DynamicDrawUsage);
    const shard = new TetrahedronGeometry(1, 0);
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position', shard.getAttribute('position'));
    geometry.setAttribute('normal', shard.getAttribute('normal'));
    ['aStart', 'aVelocity', 'aSpin', 'aShape'].forEach((name, i) => {
      geometry.setAttribute(name, new InterleavedBufferAttribute(this.buffer, 4, i * 4));
    });
    geometry.instanceCount = capacity;
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uSun: { value: sunDirection }, uSunColor: { value: sunColor } },
        vertexShader: /* glsl */ `
          attribute vec4 aStart;
          attribute vec4 aVelocity;
          attribute vec4 aSpin;
          attribute vec4 aShape;
          uniform float uTime;
          varying vec3 vNormalWorld;
          varying float vHeat;
          vec3 spin(vec3 v, float a) {
            vec3 k = aSpin.xyz;
            return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a));
          }
          void main() {
            float age = uTime - aStart.w;
            float t = age / max(aVelocity.w, 1e-4);
            if (age < 0.0 || t >= 1.0) {
              gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
              return;
            }
            float angle = age * aSpin.w;
            vec3 local = spin(position * aShape.xyz * (1.0 - t * t), angle);
            vNormalWorld = spin(normal, angle);
            vHeat = aShape.w * exp(-age * 2.2);
            vec3 world = aStart.xyz + aVelocity.xyz * (1.0 - exp(-0.35 * age)) / 0.35 + local;
            gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uSun;
          uniform vec3 uSunColor;
          varying vec3 vNormalWorld;
          varying float vHeat;
          void main() {
            float light = max(dot(normalize(vNormalWorld), uSun), 0.0);
            vec3 color = vec3(0.16, 0.17, 0.19) * (0.25 + light * 1.6) * mix(vec3(1.0), uSunColor, 0.6);
            color += vec3(3.2, 0.95, 0.22) * vHeat;
            gl_FragColor = vec4(color, 1.0);
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
  }

  /**
   * 破片を飛び散らせる。
   * @param position 中心
   * @param velocity 元の物体の速度
   * @param count 個数
   * @param speed 飛び散る速さ
   * @param size 破片の大きさ
   */
  burst(position: Vector3, velocity: Vector3, count: number, speed: number, size: number): void {
    const r = this.random;
    const direction = new Vector3();
    for (let i = 0; i < count; i++) {
      const o = this.cursor * STRIDE;
      const d = this.data;
      direction.set(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize();
      const force = speed * r.range(0.35, 1.2);
      d[o] = position.x + direction.x * size;
      d[o + 1] = position.y + direction.y * size;
      d[o + 2] = position.z + direction.z * size;
      d[o + 3] = this.time;
      d[o + 4] = velocity.x + direction.x * force;
      d[o + 5] = velocity.y + direction.y * force;
      d[o + 6] = velocity.z + direction.z * force;
      d[o + 7] = r.range(1.1, 2.8);
      direction.set(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize();
      d[o + 8] = direction.x;
      d[o + 9] = direction.y;
      d[o + 10] = direction.z;
      d[o + 11] = r.range(3, 14) * r.sign();
      d[o + 12] = size * r.range(0.25, 1.1);
      d[o + 13] = size * r.range(0.1, 0.45);
      d[o + 14] = size * r.range(0.25, 1.3);
      d[o + 15] = r.range(0.4, 1);
      this.cursor = (this.cursor + 1) % this.capacity;
    }
    // 破片はまれにしか生まれないので、範囲を分けずにまとめて送る
    this.buffer.needsUpdate = true;
  }

  /**
   * 時間を進める。
   * @param dt 経過秒数
   */
  update(dt: number): void {
    this.time += dt;
    this.mesh.material.uniforms.uTime!.value = this.time;
  }

  /** すべての破片を消す。 */
  clear(): void {
    for (let i = 0; i < this.capacity; i++) this.data[i * STRIDE + 3] = -1e6;
    this.buffer.needsUpdate = true;
  }
}
