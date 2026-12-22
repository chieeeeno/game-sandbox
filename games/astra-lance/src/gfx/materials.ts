/**
 * 機体・艦船・岩・防御膜の質感。
 *
 * three.js の標準の質感を土台に、模様の貼り付けや発光の計算を足している。
 */
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  FrontSide,
  MeshStandardMaterial,
  ShaderMaterial,
  Vector3,
} from 'three';
import type { ColorRepresentation, IUniform, Side, Texture, WebGLProgramParametersWithUniforms } from 'three';
import type { SharedTextures } from './textures';

/** 3 方向から模様を貼り、細かい凹凸を付けるための共通の計算。 */
const TRIPLANAR_GLSL = /* glsl */ `
  // 面の向きに応じて、3 方向から貼った模様を混ぜる
  vec4 triplanar(sampler2D map, vec3 p, vec3 w) {
    return texture2D(map, p.zy) * w.x + texture2D(map, p.xz) * w.y + texture2D(map, p.xy) * w.z;
  }
  vec3 triplanarWeight(vec3 n, float sharpness) {
    vec3 w = pow(abs(n), vec3(sharpness));
    return w / (w.x + w.y + w.z);
  }
  // 高さの変化から、面の向きを少しだけ傾ける
  vec3 bumpNormal(vec3 surface, vec3 n, float height, float strength, float facing) {
    vec3 sx = dFdx(surface);
    vec3 sy = dFdy(surface);
    vec3 r1 = cross(sy, n);
    vec3 r2 = cross(n, sx);
    float det = dot(sx, r1) * facing;
    vec3 grad = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2) * strength;
    return normalize(abs(det) * n - grad);
  }
`;

/** 装甲の質感の指定。 */
export interface HullOptions {
  /** 全体に掛ける色。 */
  readonly color?: ColorRepresentation;
  /** 金属らしさ（0〜1）。 */
  readonly metalness?: number;
  /** 表面の粗さ（0〜1）。 */
  readonly roughness?: number;
  /** 装甲板の模様 1 枚を貼る大きさ。 */
  readonly tile?: number;
  /** 装甲板の模様の濃さ（0〜1）。 */
  readonly panel?: number;
  /** 窓明かりの明るさ。 */
  readonly windows?: number;
  /** 窓明かりの色。 */
  readonly windowColor?: ColorRepresentation;
  /** 発光部分の明るさ。 */
  readonly glow?: number;
  /** 細かい凹凸を付けるか。 */
  readonly bump?: boolean;
  /** 周囲の映り込みの強さ。 */
  readonly reflection?: number;
  /** 輪郭に沿って光る縁の色。暗い機体を背景から浮き上がらせる。 */
  readonly rim?: ColorRepresentation;
  /** 縁の光の強さ。 */
  readonly rimPower?: number;
  /** 描く面。 */
  readonly side?: Side;
}

/** 装甲の質感。頂点ごとの発光とつや、装甲板の模様、被弾時の点滅を扱う。 */
export class HullMaterial extends MeshStandardMaterial {
  /** 描画プログラムへ渡す値。 */
  readonly hull: {
    readonly uPanelMap: IUniform<Texture>;
    readonly uNoiseMap: IUniform<Texture>;
    readonly uTile: IUniform<number>;
    readonly uPanel: IUniform<number>;
    readonly uWindow: IUniform<number>;
    readonly uWindowColor: IUniform<Color>;
    readonly uGlow: IUniform<number>;
    readonly uFlash: IUniform<number>;
    readonly uFlashColor: IUniform<Color>;
    readonly uRim: IUniform<Color>;
  };

  /**
   * @param textures 使い回す模様
   * @param options 質感の指定
   */
  constructor(textures: SharedTextures, options: HullOptions = {}) {
    super({
      color: options.color ?? 0xffffff,
      metalness: options.metalness ?? 0.38,
      roughness: options.roughness ?? 0.48,
      vertexColors: true,
      side: options.side ?? FrontSide,
      envMapIntensity: options.reflection ?? 1,
    });
    if (options.bump ?? true) this.defines = { ...this.defines, HULL_BUMP: '' };
    this.hull = {
      uPanelMap: { value: textures.panel },
      uNoiseMap: { value: textures.noise },
      uTile: { value: 1 / (options.tile ?? 6) },
      uPanel: { value: options.panel ?? 0.8 },
      uWindow: { value: options.windows ?? 0 },
      uWindowColor: { value: new Color(options.windowColor ?? 0xffd9a0) },
      uGlow: { value: options.glow ?? 1 },
      uFlash: { value: 0 },
      uFlashColor: { value: new Color(1, 0.75, 0.5) },
      uRim: { value: new Color(options.rim ?? 0x5a7fa8).multiplyScalar(options.rimPower ?? 0.35) },
    };
  }

  /**
   * 描画プログラムを共有するための名前を返す。
   * @returns 名前
   */
  override customProgramCacheKey(): string {
    return 'astra-hull';
  }

  /**
   * 標準の描画プログラムに、装甲の計算を差し込む。
   * @param shader 差し込み先
   */
  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    Object.assign(shader.uniforms, this.hull);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        attribute vec2 aSurface;
        varying vec2 vSurface;
        varying vec3 vObjPos;
        varying vec3 vObjNormal;`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vSurface = aSurface;
        vObjPos = position;
        #ifdef USE_INSTANCING
          // 引き伸ばして並べた部品でも、模様の大きさがそろうようにする
          vObjPos *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        #endif
        vObjNormal = normal;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform sampler2D uPanelMap;
        uniform sampler2D uNoiseMap;
        uniform float uTile;
        uniform float uPanel;
        uniform float uWindow;
        uniform vec3 uWindowColor;
        uniform float uGlow;
        uniform float uFlash;
        uniform vec3 uFlashColor;
        uniform vec3 uRim;
        varying vec2 vSurface;
        varying vec3 vObjPos;
        varying vec3 vObjNormal;
        ${TRIPLANAR_GLSL}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        vec3 hullWeight = triplanarWeight(normalize(vObjNormal), 8.0);
        vec3 hullPos = vObjPos * uTile;
        vec4 hullDetail = triplanar(uPanelMap, hullPos, hullWeight);
        // 大きなむらを重ねて、模様の繰り返しを目立たなくする
        vec4 hullStain = triplanar(uNoiseMap, hullPos * 0.31, hullWeight);
        float hullTone = hullDetail.r * 1.25 * mix(0.82, 1.14, hullStain.r);
        // 発光部分とガラスには模様を付けない
        float hullPlain = max(step(0.001, vSurface.x), vSurface.y);
        diffuseColor.rgb *= mix(1.0, hullTone, uPanel * (1.0 - hullPlain));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor += (hullDetail.g - 0.5) * 0.55 * uPanel + (hullStain.g - 0.5) * 0.25;
        roughnessFactor = clamp(mix(roughnessFactor, 0.06, vSurface.y), 0.05, 1.0);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        /* glsl */ `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.95, vSurface.y);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        #ifdef HULL_BUMP
          // 遠くではちらつくので、凹凸を弱める
          float hullFade = 1.0 - smoothstep(0.0015, 0.011, length(fwidth(hullPos)));
          normal = bumpNormal(-vViewPosition, normal, hullDetail.a / uTile, 0.012 * uPanel * hullFade * (1.0 - hullPlain), faceDirection);
        #endif`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        totalEmissiveRadiance += vColor.rgb * vSurface.x * uGlow;
        totalEmissiveRadiance += uWindowColor * hullDetail.b * uWindow * (1.0 - hullPlain);
        totalEmissiveRadiance += uFlashColor * uFlash;
        float hullRim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        totalEmissiveRadiance += uRim * hullRim * mix(1.0, hullTone, 0.6) * (1.0 - step(0.001, vSurface.x));`,
      );
  }

  /** 被弾時の点滅の強さ。 */
  get flash(): number {
    return this.hull.uFlash.value;
  }

  /** 被弾時の点滅の強さを変える。 */
  set flash(value: number) {
    this.hull.uFlash.value = value;
  }
}

/** 岩の質感の指定。 */
export interface RockOptions {
  /** 岩の色。 */
  readonly color?: ColorRepresentation;
  /** 模様 1 枚を貼る大きさ（岩の半径を 1 とする）。 */
  readonly tile?: number;
  /** 鉱脈の色。 */
  readonly vein?: ColorRepresentation;
  /** 鉱脈の明るさ。 */
  readonly veinGlow?: number;
  /** 細かい凹凸を付けるか。 */
  readonly bump?: boolean;
  /** 描く面。 */
  readonly side?: Side;
  /** 個体ごとに自転させるか。aSpin という頂点の値が必要になる。 */
  readonly spin?: boolean;
}

/** 岩の質感。たくさん並べた岩を、まとめて自転させられる。 */
export class RockMaterial extends MeshStandardMaterial {
  /** 描画プログラムへ渡す値。 */
  readonly rock: {
    readonly uRockMap: IUniform<Texture>;
    readonly uTile: IUniform<number>;
    readonly uVein: IUniform<Color>;
    readonly uTime: IUniform<number>;
  };

  /**
   * @param textures 使い回す模様
   * @param options 質感の指定
   */
  constructor(textures: SharedTextures, options: RockOptions = {}) {
    super({
      color: options.color ?? 0x9a8d80,
      metalness: 0.05,
      roughness: 0.92,
      side: options.side ?? FrontSide,
      envMapIntensity: 0.6,
    });
    this.defines = { ...this.defines };
    if (options.bump ?? true) this.defines.ROCK_BUMP = '';
    if (options.spin ?? false) this.defines.ROCK_SPIN = '';
    this.rock = {
      uRockMap: { value: textures.rock },
      uTile: { value: 1 / (options.tile ?? 1.6) },
      uVein: { value: new Color(options.vein ?? 0x000000).multiplyScalar(options.veinGlow ?? 1) },
      uTime: { value: 0 },
    };
  }

  /**
   * 描画プログラムを共有するための名前を返す。
   * @returns 名前
   */
  override customProgramCacheKey(): string {
    return 'astra-rock';
  }

  /**
   * 標準の描画プログラムに、岩の計算を差し込む。
   * @param shader 差し込み先
   */
  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    Object.assign(shader.uniforms, this.rock);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vObjPos;
        varying vec3 vObjNormal;
        #ifdef ROCK_SPIN
          attribute vec4 aSpin;
          uniform float uTime;
          // 岩ごとの軸で回転させる
          vec3 rockSpin(vec3 v) {
            float a = uTime * aSpin.w;
            float c = cos(a);
            vec3 k = aSpin.xyz;
            return v * c + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - c);
          }
        #endif`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `#include <beginnormal_vertex>
        #ifdef ROCK_SPIN
          objectNormal = rockSpin(objectNormal);
        #endif`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vObjPos = position;
        vObjNormal = normal;
        #ifdef ROCK_SPIN
          transformed = rockSpin(transformed);
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform sampler2D uRockMap;
        uniform float uTile;
        uniform vec3 uVein;
        varying vec3 vObjPos;
        varying vec3 vObjNormal;
        ${TRIPLANAR_GLSL}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        vec3 rockWeight = triplanarWeight(normalize(vObjNormal), 4.0);
        vec3 rockPos = vObjPos * uTile;
        vec4 rockCoarse = triplanar(uRockMap, rockPos, rockWeight);
        vec4 rockFine = triplanar(uRockMap, rockPos * 4.7 + 0.37, rockWeight);
        float rockHeight = rockCoarse.g * 0.68 + rockFine.g * 0.32;
        // くぼみを暗く、出っ張りを明るくする
        diffuseColor.rgb *= (0.55 + 0.8 * rockCoarse.r) * (0.75 + 0.45 * rockFine.r) * (0.35 + 0.65 * smoothstep(0.1, 0.55, rockHeight));`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        #ifdef ROCK_BUMP
          float rockFade = 1.0 - smoothstep(0.01, 0.12, length(fwidth(rockPos)));
          // 大きさの違う岩でも同じ深さに見えるよう、画面上の縮尺で割り戻す
          float rockUnit = length(dFdx(vViewPosition)) / max(length(dFdx(rockPos)), 1e-6);
          normal = bumpNormal(-vViewPosition, normal, rockHeight * rockUnit, 0.2 * rockFade, faceDirection);
        #endif`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        totalEmissiveRadiance += uVein * rockCoarse.b;`,
      );
  }
}

/** 六角形の網目が光る防御膜。被弾した場所から波紋が広がる。 */
export class ShieldMaterial extends ShaderMaterial {
  /**
   * @param color 膜の色
   * @param cells 網目の細かさ
   */
  constructor(color: ColorRepresentation, cells: number) {
    super({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      uniforms: {
        uColor: { value: new Color(color) },
        uCells: { value: cells },
        uTime: { value: 0 },
        uStrength: { value: 1 },
        uHit: { value: new Vector3(0, 0, 1) },
        uHitAge: { value: 10 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vLocal;
        varying vec3 vNormalView;
        varying vec3 vView;
        void main() {
          vLocal = normalize(position);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uCells;
        uniform float uTime;
        uniform float uStrength;
        uniform vec3 uHit;
        uniform float uHitAge;
        varying vec3 vLocal;
        varying vec3 vNormalView;
        varying vec3 vView;
        // 六角形の網目の、縁までの距離
        float hexEdge(vec2 p) {
          const vec2 s = vec2(1.0, 1.7320508);
          vec4 c = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
          vec4 h = vec4(p - c.xy * s, p - (c.zw + 0.5) * s);
          vec2 q = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw;
          q = abs(q);
          return 0.5 - max(dot(q, s * 0.5), q.x);
        }
        void main() {
          float rim = pow(1.0 - abs(dot(normalize(vNormalView), normalize(vView))), 2.4);
          vec2 sphere = vec2(atan(vLocal.z, vLocal.x), asin(clamp(vLocal.y, -1.0, 1.0)) * 1.3);
          float edge = 1.0 - smoothstep(0.02, 0.09, hexEdge(sphere * uCells));
          float distanceToHit = acos(clamp(dot(normalize(vLocal), normalize(uHit)), -1.0, 1.0));
          float wave = exp(-pow((distanceToHit - uHitAge * 2.6) * 5.0, 2.0)) * exp(-uHitAge * 2.4);
          float spot = exp(-distanceToHit * distanceToHit * 9.0) * exp(-uHitAge * 5.0);
          float pulse = 0.85 + 0.15 * sin(uTime * 2.4 + vLocal.y * 6.0);
          float light = rim * 0.9 * pulse + edge * (0.08 + rim * 0.5 + wave * 2.4 + spot * 3.0) + spot * 1.4;
          gl_FragColor = vec4(uColor * light * uStrength, 1.0);
        }`,
    });
  }

  /**
   * 膜の明るさを変える。
   * @param value 明るさ
   */
  set strength(value: number) {
    this.uniforms.uStrength!.value = value;
  }

  /**
   * 被弾した方向から波紋を広げる。
   * @param direction 中心から見た方向（膜を基準にした向き）
   */
  hit(direction: Vector3): void {
    (this.uniforms.uHit!.value as Vector3).copy(direction).normalize();
    this.uniforms.uHitAge!.value = 0;
  }

  /**
   * 時間を進める。
   * @param dt 経過秒数
   */
  advance(dt: number): void {
    this.uniforms.uTime!.value += dt;
    this.uniforms.uHitAge!.value += dt;
  }
}
