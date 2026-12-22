/**
 * 星雲と星空の背景。
 *
 * 重い計算はステージの読み込み時に 1 度だけ行い、6 面の絵として焼き付ける。
 * 遊んでいる間は、その絵を貼るだけで済む。
 */
import {
  BackSide,
  Color,
  CubeCamera,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLCubeRenderTarget,
} from 'three';
import type { ColorRepresentation, WebGLRenderer } from 'three';
import { NOISE_GLSL } from './noise.glsl';

/** 星雲の見た目の指定。 */
export interface NebulaTheme {
  /** 何もない空間の色。 */
  readonly space: ColorRepresentation;
  /** 広がるガスの色。 */
  readonly gas: ColorRepresentation;
  /** 2 色目のガスの色。 */
  readonly accent: ColorRepresentation;
  /** 明るい芯の色。 */
  readonly core: ColorRepresentation;
  /** ガスの濃さ。 */
  readonly density: number;
  /** 星の多さ。 */
  readonly stars: number;
  /** 星が集まる帯の向き（帯に垂直な方向）。 */
  readonly band: Vector3;
  /** 模様を変えるための値。 */
  readonly seed: number;
  /** 全体の明るさ。 */
  readonly brightness: number;
}

/** 星雲を計算する画素ごとの処理。 */
const NEBULA_FRAGMENT = /* glsl */ `
  uniform vec3 uSpace;
  uniform vec3 uGas;
  uniform vec3 uAccent;
  uniform vec3 uCore;
  uniform vec3 uBand;
  uniform float uDensity;
  uniform float uStars;
  uniform float uSeed;
  uniform float uBrightness;
  varying vec3 vDir;
  ${NOISE_GLSL}

  // 星を 1 層分描く。scale が大きいほど小さく密になる
  vec3 starLayer(vec3 d, float scale, float amount, float size) {
    vec3 p = d * scale + uSeed;
    vec3 cell = floor(p);
    vec3 f = fract(p) - 0.5;
    vec3 h = hash33(cell);
    float pick = hash13(cell + 7.7);
    if (pick > amount) return vec3(0.0);
    float r = length(f - (h - 0.5) * 0.7);
    float light = smoothstep(size, 0.0, r);
    float magnitude = pow(hash13(cell + 3.1), 7.0) * 9.0 + 0.35;
    vec3 tint = mix(vec3(1.0, 0.72, 0.5), vec3(0.62, 0.78, 1.0), h.z);
    return tint * light * light * magnitude;
  }

  void main() {
    vec3 d = normalize(vDir);
    float band = exp(-pow(dot(d, uBand) * 2.3, 2.0));
    vec3 p = d * 1.55 + uSeed * 1.37;

    // ノイズでノイズの位置をずらし、ガスが渦を巻いたような形にする
    vec3 q = vec3(fbm(p), fbm(p + vec3(5.2, 1.3, 2.8)), fbm(p + vec3(1.7, 9.2, 4.1)));
    vec3 r = vec3(fbm(p + 2.6 * q + vec3(8.3, 2.8, 1.1)), fbm(p + 2.6 * q + vec3(1.2, 6.4, 3.7)), fbm(p + 2.6 * q + vec3(4.4, 0.7, 9.1)));
    float cloud = fbm(p + 2.4 * r);
    float body = smoothstep(0.42, 0.86, cloud + band * 0.24 - 0.02) * uDensity;
    float strands = pow(ridged(p * 1.7 + r * 1.9), 3.2);
    float dust = smoothstep(0.42, 0.74, fbm(p * 2.1 + q * 2.2 + 11.0)) * (0.35 + 0.65 * band);

    vec3 color = uSpace * (0.6 + 0.8 * band);
    color += uGas * body * (0.35 + 1.1 * cloud);
    color += uAccent * body * smoothstep(0.45, 0.75, r.y) * 1.2;
    color += uCore * strands * body * 1.6;
    color += uCore * pow(body, 3.0) * 0.75;
    color *= 1.0 - dust * 0.72;

    float clear = (1.0 - dust * 0.8) * uStars;
    vec3 stars = starLayer(d, 210.0, 0.10 + band * 0.22, 0.36) * 0.30;
    stars += starLayer(d, 120.0, 0.055 + band * 0.07, 0.30) * 0.65;
    stars += starLayer(d, 62.0, 0.03 + band * 0.02, 0.20) * 1.25;
    color += stars * clear;
    // 星が多すぎて点に見えない遠い光を、うっすらした帯として足す
    color += vec3(0.75, 0.8, 1.0) * band * band * 0.012 * uStars * fbm(d * 9.0 + uSeed);
    gl_FragColor = vec4(max(color, 0.0) * uBrightness, 1.0);
  }`;

/**
 * 星雲を計算して、6 面の絵に焼き付ける。
 * @param renderer 描画装置
 * @param theme 見た目の指定
 * @param size 1 面の画素数
 * @returns 焼き付けた絵
 */
export function bakeNebula(renderer: WebGLRenderer, theme: NebulaTheme, size: number): WebGLCubeRenderTarget {
  const target = new WebGLCubeRenderTarget(size, {
    type: HalfFloatType,
    format: RGBAFormat,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });
  const material = new ShaderMaterial({
    side: BackSide,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uSpace: { value: new Color(theme.space) },
      uGas: { value: new Color(theme.gas) },
      uAccent: { value: new Color(theme.accent) },
      uCore: { value: new Color(theme.core) },
      uBand: { value: theme.band.clone().normalize() },
      uDensity: { value: theme.density },
      uStars: { value: theme.stars },
      uSeed: { value: theme.seed },
      uBrightness: { value: theme.brightness },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: NEBULA_FRAGMENT,
  });
  const geometry = new SphereGeometry(5, 32, 16);
  const scene = new Scene();
  scene.add(new Mesh(geometry, material));
  new CubeCamera(0.1, 10, target).update(renderer, scene);
  renderer.setRenderTarget(null);
  geometry.dispose();
  material.dispose();
  return target;
}
