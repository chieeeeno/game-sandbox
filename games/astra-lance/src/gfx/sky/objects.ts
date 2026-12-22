/**
 * 太陽・惑星・輪・ブラックホールなど、遠くに浮かぶ天体。
 *
 * three.js は「半透明」と指定した物を最後にまとめて描くため、そのままでは機体や岩の
 * 手前に重なってしまう。天体はすべて不透明の扱いにして、renderOrder の順に最初に描き、
 * 色の重ね方（blending）だけで透けて見えるようにしている。
 */
import {
  AdditiveBlending,
  BackSide,
  Color,
  CustomBlending,
  DoubleSide,
  FrontSide,
  Group,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NearestFilter,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  SrcAlphaFactor,
  UnsignedByteType,
  Vector3,
  WebGLRenderTarget,
} from 'three';
import type { ColorRepresentation, Object3D, Texture, WebGLRenderer } from 'three';
import { saturate, smoothstep } from '../../core/math';
import { FullscreenPass } from '../fullscreen';
import { NOISE_GLSL } from './noise.glsl';

/** 空に浮かぶ天体に共通の約束。 */
export interface SkyObject {
  /** 表示物。 */
  readonly object: Object3D;
  /**
   * 時間に合わせて動かす。
   * @param time 経過時間（秒）
   */
  update(time: number): void;
  /**
   * 指定した方向がこの天体に隠されている度合いを返す。
   * @param direction 見る方向（長さ 1）
   * @returns 0（隠れていない）〜1（完全に隠れている）
   */
  covers(direction: Vector3): number;
  /** 使い終わった資源を解放する。 */
  dispose(): void;
}

/** 惑星の種類。 */
export type PlanetKind = 'gas' | 'terra' | 'moon';

/** 輪の指定。 */
export interface RingOptions {
  /** 内側の半径（惑星の半径を 1 とする）。 */
  readonly inner: number;
  /** 外側の半径。 */
  readonly outer: number;
  /** 色。 */
  readonly color: ColorRepresentation;
}

/** 惑星の指定。 */
export interface PlanetOptions {
  /** 種類。 */
  readonly kind: PlanetKind;
  /** 見える方向。 */
  readonly direction: Vector3;
  /** 見かけの大きさ（距離を 1 としたときの半径）。 */
  readonly size: number;
  /** 模様を変えるための値。 */
  readonly seed: number;
  /** 主な 3 色。 */
  readonly colors: readonly [ColorRepresentation, ColorRepresentation, ColorRepresentation];
  /** 大気の色。 */
  readonly atmosphere: ColorRepresentation;
  /** 大気の濃さ。 */
  readonly haze: number;
  /** 自転の速さ（ラジアン毎秒）。 */
  readonly spin?: number;
  /** 軸の傾き（ラジアン）。 */
  readonly tilt?: number;
  /** 輪。 */
  readonly ring?: RingOptions;
}

/** 天体を置く距離。奥行きは使わないので、描画範囲に入る値なら何でもよい。 */
const SKY_DISTANCE = 1000;

/** 惑星の地表と雲を焼き付ける計算。 */
const PLANET_BAKE = /* glsl */ `
  uniform float uKind;
  uniform float uSeed;
  uniform float uLayer;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  varying vec2 vUv;
  ${NOISE_GLSL}

  // 木星のような縞模様
  vec4 gasGiant(vec3 d) {
    float warp = fbm(d * vec3(3.0, 5.0, 3.0) + uSeed);
    float swirl = fbm(d * vec3(5.0, 13.0, 5.0) + warp * 1.8 + uSeed * 2.0);
    float lat = d.y * 7.5 + (warp - 0.5) * 0.9 + (swirl - 0.5) * 0.65;
    float bands = vnoise(vec3(lat * 1.3, uSeed, 0.0)) * 0.6 + vnoise(vec3(lat * 3.7, uSeed + 4.0, 2.0)) * 0.4;
    float fine = fbm(d * vec3(4.0, 42.0, 4.0) + swirl * 3.0);
    vec3 color = mix(uColorA, uColorB, smoothstep(0.25, 0.7, bands));
    color = mix(color, uColorC, smoothstep(0.55, 0.9, vnoise(vec3(lat * 2.1 + 9.0, uSeed, 5.0))) * 0.75);
    color *= 0.72 + 0.56 * fine;
    // 大きな渦
    vec3 storm = normalize(vec3(0.62, -0.34, 0.7));
    vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), storm));
    vec3 north = cross(storm, east);
    vec2 s = vec2(dot(d, east), dot(d, north) * 2.0) * 4.6;
    float eye = length(s);
    float ring = sin(eye * 9.0 - atan(s.y, s.x) * 2.0 + swirl * 5.0) * 0.5 + 0.5;
    float mask = smoothstep(1.0, 0.45, eye) * step(0.0, dot(d, storm));
    color = mix(color, mix(uColorC * 1.15, uColorA, ring * 0.5), mask);
    return vec4(color, 1.0);
  }

  float landHeight(vec3 d) {
    vec3 w = vec3(fbm(d * 2.0 + uSeed), fbm(d * 2.0 + uSeed + 3.3), fbm(d * 2.0 + uSeed + 6.1));
    return fbm(d * 1.7 + w * 1.5 + uSeed) * 0.75 + fbm(d * 6.0 + uSeed) * 0.25;
  }

  // 地球のような海と陸。不透明度には海の反射を入れる
  vec4 terraSurface(vec3 d) {
    float h = landHeight(d);
    float land = smoothstep(0.50, 0.515, h);
    float dry = fbm(d * 3.4 + uSeed + 21.0) + abs(d.y) * 0.18;
    vec3 ground = mix(uColorB, uColorC, smoothstep(0.42, 0.66, dry));
    ground = mix(ground, vec3(0.42, 0.36, 0.30), smoothstep(0.60, 0.72, h));
    ground *= 0.7 + 0.6 * fbm(d * 26.0);
    vec3 sea = mix(uColorA * 0.55, uColorA * 1.5, smoothstep(0.36, 0.50, h));
    vec3 color = mix(sea, ground, land);
    float ice = smoothstep(0.80, 0.90, abs(d.y) + (fbm(d * 7.0) - 0.5) * 0.22);
    color = mix(color, vec3(0.82, 0.87, 0.92), ice);
    return vec4(color, (1.0 - land) * (1.0 - ice));
  }

  // 雲（赤）と夜の街明かり（緑）
  vec4 terraClouds(vec3 d) {
    vec3 w = vec3(fbm(d * 2.6 + 40.0 + uSeed), fbm(d * 2.6 + 47.0 + uSeed), fbm(d * 2.6 + 53.0 + uSeed));
    float c = fbm(d * vec3(2.4, 3.6, 2.4) + w * 2.3 + 60.0);
    float detail = fbm(d * 15.0 + w * 3.0);
    float cloud = smoothstep(0.47, 0.72, c * 0.82 + detail * 0.22);
    float h = landHeight(d);
    float coast = smoothstep(0.505, 0.52, h) * smoothstep(0.66, 0.54, h);
    float region = smoothstep(0.48, 0.66, fbm(d * 5.0 + 80.0));
    float lamps = pow(vnoise(d * 170.0), 5.0) * 2.2 + pow(vnoise(d * 90.0 + 5.0), 6.0) * 1.8;
    return vec4(cloud, clamp(coast * region * lamps * (1.0 - step(0.8, abs(d.y))), 0.0, 1.0), 0.0, 1.0);
  }

  vec4 moon(vec3 d) {
    float base = fbm(d * 3.0 + uSeed);
    float sea = smoothstep(0.42, 0.60, fbm(d * 1.3 + uSeed + 9.0));
    float shade = 1.0;
    float scale = 5.0;
    // 大きさの違うクレーターを重ねる
    for (int i = 0; i < 3; i++) {
      vec3 p = d * scale + uSeed;
      vec3 cell = floor(p);
      float near = 9.0;
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
        vec3 c = cell + vec3(float(x), float(y), float(z));
        near = min(near, length(p - c - 0.2 - hash33(c) * 0.6));
      }
      shade *= 1.0 - 0.35 * smoothstep(0.34, 0.24, near) + 0.32 * smoothstep(0.07, 0.0, abs(near - 0.36));
      scale *= 2.3;
    }
    vec3 color = mix(uColorA, uColorB, sea) * (0.65 + 0.7 * base) * shade;
    return vec4(color, 0.0);
  }

  void main() {
    float phi = vUv.x * 6.28318530718;
    float theta = (1.0 - vUv.y) * 3.14159265359;
    vec3 d = vec3(-cos(phi) * sin(theta), cos(theta), sin(phi) * sin(theta));
    vec4 c = uKind < 0.5 ? gasGiant(d) : uKind < 1.5 ? (uLayer < 0.5 ? terraSurface(d) : terraClouds(d)) : moon(d);
    // 暗い部分の階調が粗くならないよう、平方根で詰めて保存する
    gl_FragColor = uLayer < 0.5 ? vec4(sqrt(max(c.rgb, 0.0)), c.a) : c;
  }`;

/** 惑星の種類に対応する番号。 */
const KIND_INDEX: Readonly<Record<PlanetKind, number>> = { gas: 0, terra: 1, moon: 2 };

/** 大気と輪をまとった惑星。 */
export class Planet implements SkyObject {
  /** 表示物。 */
  readonly object = new Group();
  /** 見える方向。動かすと位置が変わる。 */
  readonly direction: Vector3;
  /** 見かけの大きさ。動かすと近づいたり遠ざかったりして見える。 */
  size: number;
  /** 地表。 */
  private readonly surface: Mesh<SphereGeometry, ShaderMaterial>;
  /** 解放が必要なもの。 */
  private readonly disposables: { dispose(): void }[] = [];
  /** 自転の速さ。 */
  private readonly spin: number;

  /**
   * @param renderer 描画装置
   * @param options 惑星の指定
   * @param sunDirection 太陽の方向（参照を持ち続ける）
   * @param sunColor 太陽の色（参照を持ち続ける）
   * @param textureSize 模様の横幅
   * @param noise 近くで見たときの細かい模様
   */
  constructor(
    renderer: WebGLRenderer,
    options: PlanetOptions,
    sunDirection: Vector3,
    sunColor: Color,
    textureSize: number,
    noise: Texture,
  ) {
    this.direction = options.direction.clone().normalize();
    this.size = options.size;
    this.spin = options.spin ?? 0.004;
    const terra = options.kind === 'terra';
    const surfaceMap = this.bake(renderer, options, 0, textureSize);
    const cloudMap = terra ? this.bake(renderer, options, 1, textureSize) : surfaceMap;

    const uniforms = {
      uSurface: { value: surfaceMap },
      uClouds: { value: cloudMap },
      uSun: { value: sunDirection },
      uSunColor: { value: sunColor },
      uAir: { value: new Color(options.atmosphere) },
      uHaze: { value: options.haze },
      uTerra: { value: terra ? 1 : 0 },
      uNoise: { value: noise },
      uTime: { value: 0 },
    };
    const varying = /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vWorld;`;
    const vertexShader = /* glsl */ `
      ${varying}
      void main() {
        vUv = uv;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`;
    this.surface = new Mesh(
      new SphereGeometry(1, 96, 64),
      new ShaderMaterial({
        side: FrontSide,
        depthTest: false,
        depthWrite: false,
        uniforms,
        vertexShader,
        fragmentShader: /* glsl */ `
          uniform sampler2D uSurface;
          uniform sampler2D uClouds;
          uniform sampler2D uNoise;
          uniform vec3 uSun;
          uniform vec3 uSunColor;
          uniform vec3 uAir;
          uniform float uHaze;
          uniform float uTerra;
          uniform float uTime;
          ${varying}
          void main() {
            vec3 n = normalize(vNormalWorld);
            vec3 view = normalize(cameraPosition - vWorld);
            vec4 ground = texture2D(uSurface, vUv);
            vec3 albedo = ground.rgb * ground.rgb;
            float facing = dot(n, uSun);
            float day = smoothstep(-0.08, 0.32, facing);
            vec3 color = albedo * max(facing, 0.0) * uSunColor * 1.9;
            if (uTerra > 0.5) {
              vec2 drift = vec2(uTime * 0.0006, 0.0);
              // 焼き付けた模様だけでは近くでぼやけるので、細かい雲を重ねる
              float wisps = texture2D(uNoise, (vUv + drift) * vec2(46.0, 23.0)).r * 0.6 + texture2D(uNoise, (vUv + drift) * vec2(150.0, 75.0)).g * 0.4;
              float base = texture2D(uClouds, vUv + drift).r;
              float cloud = smoothstep(0.16, 0.92, base * 0.82 + (wisps - 0.42) * 0.9 * smoothstep(0.02, 0.4, base));
              // 雲の影を、太陽と反対側に少しずらして落とす
              float shadow = texture2D(uClouds, vUv + drift + vec2(0.0022, 0.0016)).r;
              color *= 1.0 - shadow * 0.55;
              vec3 halfway = normalize(uSun + view);
              color += uSunColor * ground.a * pow(max(dot(n, halfway), 0.0), 90.0) * 1.6 * day;
              color = mix(color, uSunColor * (max(facing, 0.0) * 1.7 + 0.02 * day), cloud * 0.92);
              float lamps = texture2D(uClouds, vUv).g * (1.0 - cloud * 0.8);
              color += vec3(1.0, 0.62, 0.26) * lamps * (1.0 - smoothstep(-0.12, 0.08, facing)) * 1.1;
            }
            float rim = pow(1.0 - max(dot(n, view), 0.0), 3.0);
            color = mix(color, uAir * uSunColor * day * 1.5, clamp(rim * uHaze, 0.0, 1.0));
            // 昼と夜の境目を夕焼けの色に染める
            float dusk = smoothstep(-0.12, 0.04, facing) * smoothstep(0.30, 0.04, facing);
            color += vec3(1.0, 0.36, 0.12) * dusk * rim * uHaze * 0.7;
            gl_FragColor = vec4(color, 1.0);
          }`,
      }),
    );
    this.surface.renderOrder = -80;
    const air = new Mesh(
      new SphereGeometry(1 + 0.05 * options.haze, 96, 64),
      new ShaderMaterial({
        side: BackSide,
        depthTest: false,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms,
        vertexShader,
        fragmentShader: /* glsl */ `
          uniform vec3 uSun;
          uniform vec3 uSunColor;
          uniform vec3 uAir;
          uniform float uHaze;
          ${varying}
          void main() {
            vec3 n = normalize(vNormalWorld);
            vec3 view = normalize(vWorld - cameraPosition);
            float depth = clamp(dot(n, view) * 2.6, 0.0, 1.0);
            float day = smoothstep(-0.35, 0.35, dot(n, uSun));
            // 太陽を背にしたときは、縁が細く明るく光る
            float back = pow(max(dot(view, uSun), 0.0), 6.0);
            gl_FragColor = vec4(uAir * uSunColor * pow(depth, 2.4) * (day * 1.1 + back * 1.6) * uHaze, 1.0);
          }`,
      }),
    );
    air.renderOrder = -85;
    const body = new Group();
    body.rotation.z = options.tilt ?? 0;
    body.add(this.surface, air);
    this.disposables.push(this.surface.geometry, this.surface.material, air.geometry, air.material);
    if (options.ring) this.addRing(body, options.ring, uniforms, options.seed);
    this.object.add(body);
    this.update(0);
  }

  /**
   * 模様を 1 枚焼き付ける。
   * @param renderer 描画装置
   * @param options 惑星の指定
   * @param layer 0 なら地表、1 なら雲
   * @param size 模様の横幅
   * @returns 焼き付けた模様
   */
  private bake(renderer: WebGLRenderer, options: PlanetOptions, layer: number, size: number): Texture {
    const target = new WebGLRenderTarget(size, size / 2, {
      type: UnsignedByteType,
      format: RGBAFormat,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
      depthBuffer: false,
      wrapS: RepeatWrapping,
      anisotropy: 4,
    });
    const pass = new FullscreenPass(PLANET_BAKE, {
      uKind: { value: KIND_INDEX[options.kind] },
      uSeed: { value: options.seed },
      uLayer: { value: layer },
      uColorA: { value: new Color(options.colors[0]) },
      uColorB: { value: new Color(options.colors[1]) },
      uColorC: { value: new Color(options.colors[2]) },
    });
    pass.render(renderer, target);
    renderer.setRenderTarget(null);
    pass.dispose();
    this.disposables.push(target);
    return target.texture;
  }

  /**
   * 惑星の輪を足す。奥の半分は惑星より先に、手前の半分は後に描く。
   * @param body 足す先
   * @param ring 輪の指定
   * @param shared 惑星と共有する値
   * @param seed 模様を変えるための値
   */
  private addRing(
    body: Group,
    ring: RingOptions,
    shared: { uSun: { value: Vector3 }; uSunColor: { value: Color } },
    seed: number,
  ): void {
    const geometry = new RingGeometry(ring.inner, ring.outer, 160, 1);
    geometry.rotateX(-Math.PI / 2);
    this.disposables.push(geometry);
    for (const half of [-1, 1]) {
      const material = new ShaderMaterial({
        side: DoubleSide,
        depthTest: false,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: SrcAlphaFactor,
        blendDst: OneMinusSrcAlphaFactor,
        uniforms: {
          uSun: shared.uSun,
          uSunColor: shared.uSunColor,
          uColor: { value: new Color(ring.color) },
          uHalf: { value: half },
          uSeed: { value: seed },
          uRange: { value: new Vector3(ring.inner, ring.outer, 0) },
        },
        vertexShader: /* glsl */ `
          varying vec3 vLocal;
          varying vec3 vFromCenter;
          varying vec3 vCenterView;
          varying vec3 vRay;
          varying float vScale;
          void main() {
            vLocal = position;
            vec4 world = modelMatrix * vec4(position, 1.0);
            vec3 center = modelMatrix[3].xyz;
            vScale = length(modelMatrix[0].xyz);
            vFromCenter = world.xyz - center;
            vCenterView = normalize(center - cameraPosition);
            vRay = world.xyz - cameraPosition;
            gl_Position = projectionMatrix * viewMatrix * world;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uSun;
          uniform vec3 uSunColor;
          uniform vec3 uColor;
          uniform vec3 uRange;
          uniform float uHalf;
          uniform float uSeed;
          varying vec3 vLocal;
          varying vec3 vFromCenter;
          varying vec3 vCenterView;
          varying vec3 vRay;
          varying float vScale;
          ${NOISE_GLSL}
          void main() {
            float side = dot(vFromCenter, vCenterView);
            if (side * uHalf > 0.0) discard;
            float r = length(vLocal);
            float t = (r - uRange.x) / (uRange.y - uRange.x);
            // 半径だけで決まる濃淡を重ねて、無数の細い輪に見せる
            float bands = vnoise(vec3(r * 9.0, uSeed, 1.0)) * 0.45 + vnoise(vec3(r * 34.0, uSeed, 2.0)) * 0.33 + vnoise(vec3(r * 120.0, uSeed, 3.0)) * 0.22;
            float gap = 1.0 - 0.92 * smoothstep(0.035, 0.012, abs(t - 0.62));
            float alpha = smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.88, t) * smoothstep(0.18, 0.72, bands) * gap;
            // 惑星が落とす影
            float along = dot(vFromCenter, uSun);
            float away = length(vFromCenter - uSun * along) / vScale;
            float shadow = along < 0.0 ? smoothstep(0.94, 1.04, away) : 1.0;
            // カメラの脇や後ろへ回り込む部分は、切れ目が見えないよう薄くする
            alpha *= smoothstep(0.12, 0.5, dot(normalize(vRay), vCenterView));
            vec3 color = uColor * mix(0.65, 1.25, bands) * uSunColor * (0.10 + 1.0 * shadow);
            gl_FragColor = vec4(color, alpha * 0.9);
          }`,
      });
      const mesh = new Mesh(geometry, material);
      mesh.renderOrder = half < 0 ? -90 : -70;
      this.disposables.push(material);
      body.add(mesh);
    }
  }

  /** @inheritdoc */
  update(time: number): void {
    this.object.position.copy(this.direction).multiplyScalar(SKY_DISTANCE);
    this.object.scale.setScalar(this.size * SKY_DISTANCE);
    this.surface.rotation.y = time * this.spin;
    this.surface.material.uniforms.uTime!.value = time;
  }

  /** @inheritdoc */
  covers(direction: Vector3): number {
    const angle = Math.acos(Math.min(1, Math.max(-1, direction.dot(this.direction))));
    const radius = Math.asin(saturate(this.size));
    return 1 - smoothstep(radius - 0.01, radius + 0.02, angle);
  }

  /** @inheritdoc */
  dispose(): void {
    for (const item of this.disposables) item.dispose();
  }
}

/** 光る太陽。 */
export class Sun implements SkyObject {
  /** 表示物。 */
  readonly object: Mesh<PlaneGeometry, ShaderMaterial>;

  /**
   * @param direction 見える方向（参照を持ち続ける）
   * @param color 色（参照を持ち続ける）
   * @param size 見かけの大きさ
   */
  constructor(
    private readonly direction: Vector3,
    color: Color,
    private readonly size: number,
  ) {
    this.object = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        uniforms: { uColor: { value: color }, uTime: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = position.xy;
            // 常にカメラの方を向ける
            vec4 center = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            center.xy += position.xy * length(modelMatrix[0].xyz);
            gl_Position = projectionMatrix * center;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            float r = length(vUv);
            float angle = atan(vUv.y, vUv.x);
            float rays = 0.72 + 0.28 * sin(angle * 7.0 + uTime * 0.05) * sin(angle * 11.0 - uTime * 0.03);
            float disc = smoothstep(0.066, 0.052, r) * 60.0;
            float halo = exp(-r * 13.0) * 5.0 + exp(-r * 4.2) * 0.55 * rays;
            float edge = smoothstep(1.0, 0.6, r);
            gl_FragColor = vec4((uColor * halo + mix(uColor, vec3(1.0), 0.6) * disc) * edge, 1.0);
          }`,
      }),
    );
    this.object.renderOrder = -95;
    this.object.frustumCulled = false;
    this.update(0);
  }

  /** @inheritdoc */
  update(time: number): void {
    this.object.position.copy(this.direction).multiplyScalar(SKY_DISTANCE);
    this.object.scale.setScalar(this.size * SKY_DISTANCE);
    this.object.material.uniforms.uTime!.value = time;
  }

  /** @inheritdoc */
  covers(): number {
    return 0;
  }

  /** @inheritdoc */
  dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}

/** 光の曲がりを追いかけて、降着円盤のどこが見えるかを求める計算。 */
const BLACK_HOLE_BAKE = /* glsl */ `
  uniform float uTilt;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv * 2.0 - 1.0) * 11.0;
    // 円盤を少し上から見下ろす向きで、遠くから光を逆向きにたどる
    float c = cos(uTilt);
    float s = sin(uTilt);
    vec3 forward = vec3(0.0, -s, -c);
    vec3 up = vec3(0.0, c, -s);
    vec3 pos = -forward * 30.0 + vec3(1.0, 0.0, 0.0) * p.x + up * p.y;
    vec3 dir = forward;
    float h2 = dot(cross(pos, dir), cross(pos, dir));
    vec4 hits = vec4(0.0);
    int found = 0;
    bool captured = false;
    for (int i = 0; i < 420; i++) {
      float r = length(pos);
      if (r < 1.0) { captured = true; break; }
      if (r > 34.0) break;
      float dt = clamp(r * 0.055, 0.02, 0.9);
      vec3 previous = pos;
      dir += -1.5 * h2 * pos / pow(r, 5.0) * dt;
      pos += dir * dt;
      // 円盤の面を横切ったら、その場所を覚える
      if (previous.y * pos.y < 0.0) {
        vec3 hit = mix(previous, pos, previous.y / (previous.y - pos.y));
        float hr = length(hit);
        if (hr > 2.5 && hr < 9.5) {
          if (found == 0) hits.xy = hit.xz;
          else if (found == 1) hits.zw = hit.xz;
          found++;
          if (found > 1) break;
        }
      }
    }
    if (captured && found < 2) {
      // 吸い込まれた光は真っ黒に見える
      if (found == 0) hits.xy = vec2(100.0);
      else hits.zw = vec2(100.0);
    }
    gl_FragColor = hits;
  }`;

/** 光を曲げるブラックホールと、その周りを回る円盤。 */
export class BlackHole implements SkyObject {
  /** 表示物。 */
  readonly object: Mesh<PlaneGeometry, ShaderMaterial>;
  /** 見える方向。 */
  readonly direction: Vector3;
  /** 見かけの大きさ。 */
  size: number;
  /** 光の通り道を焼き付けた模様。 */
  private readonly path: WebGLRenderTarget;

  /**
   * @param renderer 描画装置
   * @param noise 円盤の模様
   * @param direction 見える方向
   * @param size 見かけの大きさ
   * @param resolution 焼き付ける模様の大きさ
   */
  constructor(renderer: WebGLRenderer, noise: Texture, direction: Vector3, size: number, resolution: number) {
    this.direction = direction.clone().normalize();
    this.size = size;
    this.path = new WebGLRenderTarget(resolution, resolution, {
      type: HalfFloatType,
      format: RGBAFormat,
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      depthBuffer: false,
    });
    const pass = new FullscreenPass(BLACK_HOLE_BAKE, { uTilt: { value: 0.16 } });
    pass.render(renderer, this.path);
    renderer.setRenderTarget(null);
    pass.dispose();
    this.object = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        uniforms: {
          uPath: { value: this.path.texture },
          uNoise: { value: noise },
          uTime: { value: 0 },
          uRoll: { value: -0.32 },
          uPower: { value: 1 },
        },
        vertexShader: /* glsl */ `
          uniform float uRoll;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            float c = cos(uRoll);
            float s = sin(uRoll);
            vec4 center = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            center.xy += mat2(c, s, -s, c) * position.xy * length(modelMatrix[0].xyz);
            gl_Position = projectionMatrix * center;
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uPath;
          uniform sampler2D uNoise;
          uniform float uTime;
          uniform float uPower;
          varying vec2 vUv;
          // 円盤の 1 点の明るさと濃さ
          vec4 disk(vec2 h) {
            float r = length(h);
            if (r < 0.5 || r > 50.0) return vec4(0.0);
            float angle = atan(h.y, h.x) / 6.2831853;
            float turn = uTime * 0.012;
            float n = texture2D(uNoise, vec2(r * 0.21, angle * 3.0 + turn)).r * 0.6 + texture2D(uNoise, vec2(r * 0.63, angle * 5.0 + turn * 1.7)).g * 0.4;
            float streak = smoothstep(0.2, 0.85, n);
            float edge = smoothstep(2.5, 3.2, r) * smoothstep(9.5, 6.0, r);
            float heat = pow(3.0 / r, 1.5);
            // 近づいてくる側は明るく青白く、遠ざかる側は暗く赤くなる
            float doppler = 1.0 + 0.62 * (h.x / r) * pow(3.0 / r, 0.5);
            vec3 color = mix(vec3(1.0, 0.20, 0.035), vec3(1.0, 0.62, 0.28), clamp(heat * 1.1, 0.0, 1.0));
            color = mix(color, vec3(0.92, 0.95, 1.0), clamp(heat * doppler - 0.75, 0.0, 0.8));
            return vec4(color * (0.25 + streak * 1.7) * heat * pow(doppler, 3.0) * edge * 3.6, edge * (0.35 + 0.6 * streak));
          }
          void main() {
            vec4 path = texture2D(uPath, vUv);
            vec4 first = disk(path.xy);
            vec4 second = disk(path.zw);
            float dark = max(step(50.0, path.x), step(50.0, path.z));
            vec3 light = first.rgb + second.rgb * (1.0 - first.a);
            float cover = 1.0 - (1.0 - first.a) * (1.0 - max(second.a, dark));
            float r = length(vUv * 2.0 - 1.0);
            // 周りににじむ光
            vec3 halo = vec3(1.0, 0.38, 0.12) * exp(-r * 4.5) * 0.35 * (1.0 - dark);
            float fade = smoothstep(1.0, 0.85, r);
            gl_FragColor = vec4((light + halo) * uPower * fade, cover * fade);
          }`,
      }),
    );
    this.object.renderOrder = -88;
    this.object.frustumCulled = false;
    this.update(0);
  }

  /** @inheritdoc */
  update(time: number): void {
    this.object.position.copy(this.direction).multiplyScalar(SKY_DISTANCE);
    this.object.scale.setScalar(this.size * SKY_DISTANCE);
    this.object.material.uniforms.uTime!.value = time;
  }

  /** @inheritdoc */
  covers(): number {
    return 0;
  }

  /** @inheritdoc */
  dispose(): void {
    this.path.dispose();
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}
