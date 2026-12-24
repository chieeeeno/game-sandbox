/** 流れる塵。速さを感じさせるために、カメラの周りだけに細い光の筋を並べる。 */
import {
  AdditiveBlending,
  BufferAttribute,
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
  Vector3,
} from 'three';
import type { ColorRepresentation } from 'three';
import { Random } from '../core/math';

/** カメラの周りを流れる塵。 */
export class SpaceDust {
  /** 場面に置く表示物。 */
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;

  /**
   * @param count 塵の数
   */
  constructor(count: number) {
    const random = new Random(77);
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = random.next();
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3),
    );
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4));
    geometry.instanceCount = count;
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms: {
          uCamera: { value: new Vector3() },
          uVelocity: { value: new Vector3() },
          uColor: { value: new Color(0.55, 0.7, 0.9) },
          uOpacity: { value: 1 },
        },
        vertexShader: /* glsl */ `
          attribute vec4 aSeed;
          uniform vec3 uCamera;
          uniform vec3 uVelocity;
          varying float vFade;
          varying vec2 vUv;
          const float BOX = 170.0;
          void main() {
            // 箱の中をぐるぐる使い回し、カメラの周りに常に塵がある状態を保つ
            vec3 offset = mod(aSeed.xyz * BOX - uCamera, BOX) - BOX * 0.5;
            vec3 a = (viewMatrix * vec4(uCamera + offset, 1.0)).xyz;
            vec3 b = (viewMatrix * vec4(uCamera + offset - uVelocity * 0.03, 1.0)).xyz;
            if (a.z > -1.5 || b.z > -1.5) {
              gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
              return;
            }
            vec3 d = b - a;
            vec3 side = normalize(cross(d + vec3(0.0, 1e-4, 0.0), a));
            float width = mix(0.018, 0.05, aSeed.w);
            vec3 p = mix(a, b, position.y) + side * position.x * width;
            float distanceToCamera = length(offset);
            vFade = smoothstep(BOX * 0.5, BOX * 0.25, distanceToCamera) * smoothstep(3.0, 14.0, distanceToCamera);
            vUv = position.xy;
            gl_Position = projectionMatrix * vec4(p, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying float vFade;
          varying vec2 vUv;
          void main() {
            float g = (1.0 - abs(vUv.x)) * smoothstep(0.0, 0.2, vUv.y) * (1.0 - vUv.y * 0.6);
            gl_FragColor = vec4(uColor * g * vFade * uOpacity, 1.0);
          }`,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: 2,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 15;
  }

  /**
   * カメラの位置と自機の速度に合わせる。
   * @param camera カメラの位置
   * @param velocity 自機の速度
   * @param opacity 濃さ
   */
  update(camera: Vector3, velocity: Vector3, opacity: number): void {
    const u = this.mesh.material.uniforms;
    (u.uCamera!.value as Vector3).copy(camera);
    (u.uVelocity!.value as Vector3).copy(velocity);
    u.uOpacity!.value = opacity;
    this.mesh.visible = opacity > 0.01;
  }

  /**
   * 塵の色を変える。
   * @param color 色
   */
  setColor(color: ColorRepresentation): void {
    (this.mesh.material.uniforms.uColor!.value as Color).set(color);
  }
}
