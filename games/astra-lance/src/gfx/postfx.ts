/**
 * 仕上げの画面効果。
 *
 * 明るい部分のにじみ、太陽の光条、加速時の放射状のぶれ、色の調整などを
 * まとめてかけて、映画のような画に仕上げる。
 */
import {
  AdditiveBlending,
  Color,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
  UnsignedByteType,
  Vector2,
  Vector3,
  WebGLRenderTarget,
} from 'three';
import type { Camera, Scene, TextureDataType, WebGLRenderer } from 'three';
import type { QualityProfile } from '../core/quality';
import { FullscreenPass } from './fullscreen';

/** 毎フレーム変えられる効果の強さ。 */
export interface PostSettings {
  /** 露出（画面全体の明るさ）。 */
  exposure: number;
  /** 光のにじみの強さ。 */
  bloom: number;
  /** 周辺を暗くする強さ。 */
  vignette: number;
  /** 色ずれの強さ。 */
  aberration: number;
  /** 放射状のぶれの強さ。 */
  radial: number;
  /** 彩度。 */
  saturation: number;
  /** 明暗の差。 */
  contrast: number;
  /** 全体に掛ける色。 */
  readonly tint: Color;
  /** 画面に足す閃光の色。 */
  readonly flash: Color;
  /** 暗転の度合い（1 で真っ暗）。 */
  fade: number;
  /** 被弾時に縁を赤くする強さ。 */
  hurt: number;
  /** 通信の乱れのような横ずれの強さ。 */
  glitch: number;
  /** 太陽の画面上の位置（xy）と見え具合（z）。 */
  readonly sun: Vector3;
  /** 太陽の色。 */
  readonly sunColor: Color;
}

/** 明るい部分だけを取り出しながら縮小する計算。 */
const PREFILTER = /* glsl */ `
  uniform sampler2D tMap;
  uniform vec2 uTexel;
  varying vec2 vUv;
  vec3 pick(vec2 offset) {
    vec3 c = min(texture2D(tMap, vUv + offset * uTexel).rgb, vec3(40.0));
    // 1 点だけ極端に明るい画素が、ちらつきの原因にならないようにする
    return c / (1.0 + max(c.r, max(c.g, c.b)) * 0.12);
  }
  void main() {
    vec3 c = (pick(vec2(-0.75, -0.75)) + pick(vec2(0.75, -0.75)) + pick(vec2(-0.75, 0.75)) + pick(vec2(0.75, 0.75))) * 0.25;
    float peak = max(c.r, max(c.g, c.b));
    float soft = clamp(peak - 0.55, 0.0, 0.9);
    float weight = max(soft * soft / 1.8, peak - 1.0) / max(peak, 1e-4);
    gl_FragColor = vec4(c * weight, 1.0);
  }`;

/** なめらかに縮小する計算。 */
const DOWNSAMPLE = /* glsl */ `
  uniform sampler2D tMap;
  uniform vec2 uTexel;
  varying vec2 vUv;
  vec3 s(float x, float y) { return texture2D(tMap, vUv + vec2(x, y) * uTexel).rgb; }
  void main() {
    vec3 c = s(0.0, 0.0) * 0.125;
    c += (s(-2.0, -2.0) + s(2.0, -2.0) + s(-2.0, 2.0) + s(2.0, 2.0)) * 0.03125;
    c += (s(0.0, -2.0) + s(-2.0, 0.0) + s(2.0, 0.0) + s(0.0, 2.0)) * 0.0625;
    c += (s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0)) * 0.125;
    gl_FragColor = vec4(c, 1.0);
  }`;

/** なめらかに拡大しながら重ねる計算。 */
const UPSAMPLE = /* glsl */ `
  uniform sampler2D tMap;
  uniform vec2 uTexel;
  uniform float uWeight;
  varying vec2 vUv;
  vec3 s(float x, float y) { return texture2D(tMap, vUv + vec2(x, y) * uTexel).rgb; }
  void main() {
    vec3 c = s(0.0, 0.0) * 4.0;
    c += (s(-1.0, 0.0) + s(1.0, 0.0) + s(0.0, -1.0) + s(0.0, 1.0)) * 2.0;
    c += s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0);
    gl_FragColor = vec4(c / 16.0 * uWeight, 1.0);
  }`;

/** すべてを合成して画面に出す計算。 */
const COMPOSITE = /* glsl */ `
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uExposure;
  uniform float uBloom;
  uniform float uVignette;
  uniform float uAberration;
  uniform float uRadial;
  uniform float uSaturation;
  uniform float uContrast;
  uniform vec3 uTint;
  uniform vec3 uFlash;
  uniform float uFade;
  uniform float uHurt;
  uniform float uGlitch;
  uniform vec3 uSun;
  uniform vec3 uSunColor;
  varying vec2 vUv;

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  // 明るさの幅を、フィルムのような階調で画面に収める
  vec3 filmic(vec3 x) {
    const mat3 inputMatrix = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
    const mat3 outputMatrix = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
    x = inputMatrix * x;
    vec3 a = x * (x + 0.0245786) - 0.000090537;
    vec3 b = x * (0.983729 * x + 0.4329510) + 0.238081;
    return clamp(outputMatrix * (a / b), 0.0, 1.0);
  }

  // 太陽がレンズに作る光条・輪・玉
  vec3 lensFlare(vec2 uv) {
    float aspect = uResolution.x / uResolution.y;
    vec2 sun = uSun.xy * 0.5 + 0.5;
    vec2 d = (uv - sun) * vec2(aspect, 1.0);
    vec3 light = uSunColor * exp(-abs(d.y) * 150.0) * exp(-abs(d.x) * 2.6) * 0.5;
    float r = length(d);
    light += uSunColor * 0.16 * exp(-r * 4.5);
    light += vec3(0.20, 0.32, 0.55) * smoothstep(0.03, 0.0, abs(r - 0.42)) * 0.10;
    vec2 axis = vec2(0.5) - sun;
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      vec2 center = sun + axis * (0.55 + fi * 0.42);
      float size = 0.035 + 0.045 * fract(fi * 0.618 + 0.2);
      float g = length((uv - center) * vec2(aspect, 1.0));
      vec3 color = mix(vec3(0.35, 0.55, 1.0), vec3(1.0, 0.55, 0.3), fract(fi * 0.37));
      light += color * smoothstep(size, size * 0.55, g) * 0.055;
    }
    return light * uSun.z;
  }

  void main() {
    vec2 uv = vUv;
    if (uGlitch > 0.001) {
      float row = floor(uv.y * 42.0);
      float jitter = hash(vec2(row, floor(uTime * 28.0)));
      uv.x += (jitter - 0.5) * step(0.72, jitter) * uGlitch * 0.09;
    }
    vec2 dir = uv - 0.5;
    vec3 color;
    if (uRadial > 0.002) {
      // 中心から外へ引き伸ばして、速さを表す
      vec3 sum = vec3(0.0);
      float jitter = hash(gl_FragCoord.xy + uTime * 61.0);
      for (int i = 0; i < 8; i++) {
        float t = (float(i) + jitter) / 8.0;
        sum += texture2D(tScene, uv - dir * t * uRadial).rgb;
      }
      color = sum / 8.0;
    } else {
      color = texture2D(tScene, uv).rgb;
      // 画面の端ほど、赤と青をわずかにずらす。ぶれている間は重ねると色が濁るので行わない
      float shift = uAberration * dot(dir, dir) * 2.0 + uGlitch * 0.01;
      if (shift > 0.0002) {
        color.r = mix(color.r, texture2D(tScene, uv + dir * shift).r, 0.85);
        color.b = mix(color.b, texture2D(tScene, uv - dir * shift).b, 0.85);
      }
    }
    color += texture2D(tBloom, uv).rgb * uBloom;
    if (uSun.z > 0.001) color += lensFlare(uv);
    color += uFlash;
    color *= uExposure * uTint;
    color = filmic(color);

    float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = mix(vec3(luma), color, uSaturation);
    color = clamp((color - 0.5) * uContrast + 0.5, 0.0, 1.0);

    float edge = dot(dir * vec2(1.0, 0.85), dir * vec2(1.0, 0.85));
    color *= 1.0 - uVignette * smoothstep(0.12, 0.72, edge);
    color = mix(color, vec3(0.75, 0.04, 0.02), uHurt * smoothstep(0.08, 0.5, edge));
    color *= 1.0 - uFade;

    // 画面用の明るさに変換し、階調の縞が出ないよう細かい粒子を足す
    color = mix(color * 12.92, 1.055 * pow(max(color, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, color));
    color += (hash(gl_FragCoord.xy + fract(uTime) * 311.0) - 0.5) * 0.018;
    gl_FragColor = vec4(color, 1.0);
  }`;

/** 場面を描き、仕上げの効果をかけて画面に出す。 */
export class PostFX {
  /** 毎フレーム変えられる効果の強さ。 */
  readonly settings: PostSettings = {
    exposure: 1,
    bloom: 0.85,
    vignette: 0.42,
    aberration: 0.006,
    radial: 0,
    saturation: 1.08,
    contrast: 1.05,
    tint: new Color(1, 1, 1),
    flash: new Color(0, 0, 0),
    fade: 0,
    hurt: 0,
    glitch: 0,
    sun: new Vector3(0, 0, 0),
    sunColor: new Color(1, 0.9, 0.7),
  };
  /** 場面を描く先。 */
  private target: WebGLRenderTarget;
  /** にじみを作るための、段階的に小さくした描画先。 */
  private mips: WebGLRenderTarget[] = [];
  /** 画素の値の種類。明るさの幅を広く取れるものを優先する。 */
  private readonly type: TextureDataType;
  /** 明るい部分の取り出し。 */
  private readonly prefilter = new FullscreenPass(PREFILTER, {
    tMap: { value: null },
    uTexel: { value: new Vector2() },
  });
  /** 縮小。 */
  private readonly down = new FullscreenPass(DOWNSAMPLE, { tMap: { value: null }, uTexel: { value: new Vector2() } });
  /** 拡大して重ねる。 */
  private readonly up = new FullscreenPass(
    UPSAMPLE,
    { tMap: { value: null }, uTexel: { value: new Vector2() }, uWeight: { value: 1 } },
    AdditiveBlending,
  );
  /** 合成。 */
  private readonly composite = new FullscreenPass(COMPOSITE, {
    tScene: { value: null },
    tBloom: { value: null },
    uResolution: { value: new Vector2() },
    uTime: { value: 0 },
    uExposure: { value: 1 },
    uBloom: { value: 1 },
    uVignette: { value: 0 },
    uAberration: { value: 0 },
    uRadial: { value: 0 },
    uSaturation: { value: 1 },
    uContrast: { value: 1 },
    uTint: { value: this.settings.tint },
    uFlash: { value: this.settings.flash },
    uFade: { value: 0 },
    uHurt: { value: 0 },
    uGlitch: { value: 0 },
    uSun: { value: this.settings.sun },
    uSunColor: { value: this.settings.sunColor },
  });

  /**
   * @param renderer 描画装置
   * @param profile 画質の設定
   */
  constructor(
    private readonly renderer: WebGLRenderer,
    private profile: QualityProfile,
  ) {
    const extensions = renderer.extensions;
    const wide = extensions.has('EXT_color_buffer_float') || extensions.has('EXT_color_buffer_half_float');
    this.type = wide ? HalfFloatType : UnsignedByteType;
    this.target = this.createTarget(4, 4, profile.samples, true);
  }

  /**
   * 描画先を作る。
   * @param width 幅
   * @param height 高さ
   * @param samples 輪郭をなめらかにする標本数
   * @param depth 奥行きの情報を持つか
   * @returns 描画先
   */
  private createTarget(width: number, height: number, samples: number, depth: boolean): WebGLRenderTarget {
    return new WebGLRenderTarget(width, height, {
      type: this.type,
      format: RGBAFormat,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: depth,
      stencilBuffer: false,
      generateMipmaps: false,
      samples,
    });
  }

  /**
   * 描画の大きさと画質を変える。
   * @param width 画素数での幅
   * @param height 画素数での高さ
   * @param profile 画質の設定
   */
  resize(width: number, height: number, profile: QualityProfile): void {
    this.profile = profile;
    this.target.dispose();
    this.target = this.createTarget(width, height, profile.samples, true);
    for (const mip of this.mips) mip.dispose();
    this.mips = [];
    let w = width;
    let h = height;
    for (let i = 0; i < profile.bloomLevels; i++) {
      w = Math.max(2, Math.round(w / 2));
      h = Math.max(2, Math.round(h / 2));
      this.mips.push(this.createTarget(w, h, 0, false));
    }
  }

  /**
   * 場面を描いて、効果をかけた結果を画面に出す。
   * @param scene 描く場面
   * @param camera カメラ
   * @param time 経過時間（秒）
   */
  render(scene: Scene, camera: Camera, time: number): void {
    const { renderer, settings } = this;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, camera);

    // にじみ：縮小しながらぼかし、拡大しながら足し合わせる
    let source = this.target;
    this.mips.forEach((mip, i) => {
      const pass = i === 0 ? this.prefilter : this.down;
      pass.material.uniforms.tMap!.value = source.texture;
      (pass.material.uniforms.uTexel!.value as Vector2).set(1 / source.width, 1 / source.height);
      pass.render(renderer, mip);
      source = mip;
    });
    for (let i = this.mips.length - 1; i > 0; i--) {
      const small = this.mips[i] as WebGLRenderTarget;
      const uniforms = this.up.material.uniforms;
      uniforms.tMap!.value = small.texture;
      (uniforms.uTexel!.value as Vector2).set(1 / small.width, 1 / small.height);
      uniforms.uWeight!.value = 0.82;
      this.up.render(renderer, this.mips[i - 1] as WebGLRenderTarget);
    }

    const u = this.composite.material.uniforms;
    u.tScene!.value = this.target.texture;
    u.tBloom!.value = this.mips[0]?.texture ?? null;
    (u.uResolution!.value as Vector2).set(this.target.width, this.target.height);
    u.uTime!.value = time % 100;
    u.uExposure!.value = settings.exposure;
    u.uBloom!.value = (settings.bloom * 1.5) / this.profile.bloomLevels;
    u.uVignette!.value = settings.vignette;
    u.uAberration!.value = settings.aberration;
    u.uRadial!.value = settings.radial;
    u.uSaturation!.value = settings.saturation;
    u.uContrast!.value = settings.contrast;
    u.uFade!.value = settings.fade;
    u.uHurt!.value = settings.hurt;
    u.uGlitch!.value = settings.glitch;
    this.composite.render(renderer, null);
  }
}
