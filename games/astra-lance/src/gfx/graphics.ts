/** 描画に必要なものをひとまとめにする。ゲーム側はこのクラスを通して画面に描く。 */
import {
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  PointLight,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { ColorRepresentation, Object3D } from 'three';
import { QUALITY_PROFILES } from '../core/quality';
import type { QualityProfile, QualityTier } from '../core/quality';
import type { Viewport } from '../core/viewport';
import { BeamBatch } from './beams';
import { DebrisSystem } from './debris';
import { SpaceDust } from './dust';
import { MarkerBatch } from './markers';
import { ParticleSystem } from './particles';
import { PostFX } from './postfx';
import { Sky } from './sky/sky';
import type { SkyTheme } from './sky/sky';
import { createSharedTextures } from './textures';
import type { SharedTextures } from './textures';
import { TrailSystem } from './trails';

/** 影を落とす範囲の半径。 */
const SHADOW_RADIUS = 80;

/** 場面の明かりの指定。 */
export interface LightingTheme {
  /** 太陽の光の強さ。 */
  readonly sun: number;
  /** 上から回り込む光の色。 */
  readonly upper: ColorRepresentation;
  /** 下から回り込む光の色。 */
  readonly lower: ColorRepresentation;
  /** 回り込む光の強さ。 */
  readonly ambient: number;
  /** 映り込みの強さ。 */
  readonly reflection: number;
  /** 遠くをかすませる色。 */
  readonly fog: ColorRepresentation;
  /** かすみの濃さ。 */
  readonly fogDensity: number;
}

/** 一瞬だけ光る明かり。 */
interface FlashLight {
  /** 明かり。 */
  readonly light: PointLight;
  /** 弱まる速さ。 */
  decay: number;
}

/** 描画のまとめ役。 */
export class Graphics {
  /** 描画装置。 */
  readonly renderer: WebGLRenderer;
  /** 場面。 */
  readonly scene = new Scene();
  /** カメラ。 */
  readonly camera = new PerspectiveCamera(60, 1, 0.5, 7000);
  /** 仕上げの効果。 */
  readonly post: PostFX;
  /** 空。 */
  readonly sky: Sky;
  /** 使い回す模様。 */
  readonly textures: SharedTextures;
  /** 粒子。 */
  readonly particles: ParticleSystem;
  /** 光の帯。 */
  readonly beams = new BeamBatch(700);
  /** 軌跡。 */
  readonly trails = new TrailSystem(44, 26);
  /** 破片。 */
  readonly debris: DebrisSystem;
  /** 塵。 */
  readonly dust: SpaceDust;
  /** 画面に重ねる図形。 */
  readonly markers = new MarkerBatch(160);
  /** 太陽の光。 */
  readonly sun = new DirectionalLight(0xffffff, 3);
  /** 経過時間（秒）。 */
  time = 0;
  /** 現在の画質の段階。 */
  tier: QualityTier;
  /** 回り込む光。 */
  private readonly ambient = new HemisphereLight(0xffffff, 0x000000, 0.4);
  /** 爆発などで一瞬光る明かり。 */
  private readonly flashes: FlashLight[] = [];
  /** 次に使う明かりの番号。 */
  private flashCursor = 0;
  /** ゲーム画面の幅。 */
  private width = 1;
  /** ゲーム画面の高さ。 */
  private height = 1;
  /** 端末の画素密度。 */
  private deviceRatio = 1;
  /** 解像度の自動調整の倍率。 */
  private scale = 1;

  /**
   * @param canvas 描画先
   * @param tier 画質の段階
   */
  constructor(canvas: HTMLCanvasElement, tier: QualityTier) {
    this.tier = tier;
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.info.autoReset = false;
    const profile = this.profile;
    this.post = new PostFX(this.renderer, profile);
    this.sky = new Sky(this.renderer);
    this.textures = createSharedTextures(profile.textureSize);
    this.particles = new ParticleSystem(profile.particles, this.textures.noise);
    this.debris = new DebrisSystem(260, this.sky.sunDirection, this.sky.sunColor);
    this.dust = new SpaceDust(profile.dust);
    this.scene.fog = new FogExp2(0x000000, 0);
    this.scene.add(
      this.sky.group,
      this.sun,
      this.sun.target,
      this.ambient,
      this.particles.mesh,
      this.beams.mesh,
      this.trails.mesh,
      this.debris.mesh,
      this.dust.mesh,
    );
    for (let i = 0; i < 2; i++) {
      const light = new PointLight(0xffffff, 0, 260, 1.6);
      this.flashes.push({ light, decay: 1 });
      this.scene.add(light);
    }
    const shadow = this.sun.shadow;
    shadow.mapSize.set(2048, 2048);
    shadow.camera.left = shadow.camera.bottom = -SHADOW_RADIUS;
    shadow.camera.right = shadow.camera.top = SHADOW_RADIUS;
    shadow.camera.near = 1;
    shadow.camera.far = 520;
    shadow.bias = -0.0006;
    shadow.normalBias = 0.12;
    this.applyShadows();
  }

  /** 現在の画質の設定。 */
  get profile(): QualityProfile {
    return QUALITY_PROFILES[this.tier];
  }

  /** 実際に描いている画素密度。 */
  get pixelRatio(): number {
    return Math.min(this.deviceRatio, this.profile.pixelRatio) * this.scale;
  }

  /** 画面の横と縦の比。 */
  get aspect(): number {
    return this.width / this.height;
  }

  /** 画面の高さ（ピクセル）。 */
  get viewHeight(): number {
    return this.height;
  }

  /** 影の有無を画質に合わせる。 */
  private applyShadows(): void {
    this.renderer.shadowMap.enabled = this.profile.shadows;
    this.sun.castShadow = this.profile.shadows;
  }

  /**
   * 画質の段階を変える。
   * @param tier 新しい段階
   */
  setTier(tier: QualityTier): void {
    if (tier === this.tier) return;
    this.tier = tier;
    this.scale = 1;
    this.applyShadows();
    this.applySize();
  }

  /**
   * 解像度の倍率を変える。
   * @param scale 倍率
   */
  setScale(scale: number): void {
    this.scale = scale;
    this.applySize();
  }

  /**
   * 画面の大きさに合わせる。
   * @param view 画面の大きさ
   * @param deviceRatio 端末の画素密度
   */
  resize(view: Viewport, deviceRatio: number): void {
    this.width = view.width;
    this.height = view.height;
    this.deviceRatio = deviceRatio;
    this.applySize();
  }

  /** 現在の大きさと倍率を、描画先に反映する。 */
  private applySize(): void {
    const ratio = this.pixelRatio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.post.resize(Math.round(this.width * ratio), Math.round(this.height * ratio), this.profile);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }

  /**
   * 空と明かりを切り替える。計算が重いので、読み込み画面の間に呼ぶ。
   * @param sky 空の指定
   * @param lighting 明かりの指定
   */
  setTheme(sky: SkyTheme, lighting: LightingTheme): void {
    this.sky.setTheme(sky, this.profile, this.textures.noise);
    this.scene.environment = this.sky.environment;
    this.scene.environmentIntensity = lighting.reflection;
    this.setLighting(lighting);
  }

  /**
   * 明かりだけを切り替える。
   * @param lighting 明かりの指定
   */
  setLighting(lighting: LightingTheme): void {
    this.sun.color.copy(this.sky.sunColor);
    this.sun.intensity = lighting.sun;
    this.ambient.color.set(lighting.upper);
    this.ambient.groundColor.set(lighting.lower);
    this.ambient.intensity = lighting.ambient;
    this.scene.environmentIntensity = lighting.reflection;
    const fog = this.scene.fog as FogExp2;
    fog.color.set(lighting.fog);
    fog.density = lighting.fogDensity;
  }

  /**
   * 一瞬だけ周りを照らす。
   * @param position 位置
   * @param color 色
   * @param intensity 明るさ
   * @param duration 消えるまでのおおよその時間（秒）
   */
  flash(position: Vector3, color: Color, intensity: number, duration: number): void {
    const slot = this.flashes[this.flashCursor] as FlashLight;
    this.flashCursor = (this.flashCursor + 1) % this.flashes.length;
    slot.light.position.copy(position);
    slot.light.color.copy(color);
    slot.light.intensity = intensity;
    slot.decay = 4 / duration;
  }

  /**
   * 影を落とす範囲を、注目している場所に合わせる。
   * @param focus 注目している場所
   */
  focusShadow(focus: Vector3): void {
    this.sun.target.position.copy(focus);
    this.sun.position.copy(focus).addScaledVector(this.sky.sunDirection, 260);
    this.sun.target.updateMatrixWorld();
  }

  /**
   * 粒子や明かりの時間を進める。
   * @param dt 経過秒数
   */
  update(dt: number): void {
    this.time += dt;
    this.particles.update(dt);
    this.debris.update(dt);
    this.trails.update(dt);
    for (const slot of this.flashes) {
      slot.light.intensity *= Math.exp(-slot.decay * dt);
      if (slot.light.intensity < 0.5) slot.light.intensity = 0;
    }
  }

  /** 場面を描いて画面に出す。 */
  render(): void {
    this.renderer.info.reset();
    this.sky.update(this.camera, this.time, this.pixelRatio, this.post.settings.sun);
    this.post.settings.sunColor.copy(this.sky.sunColor);
    this.beams.end(this.time);
    this.post.render(this.scene, this.camera, this.time);
    this.markers.render(this.renderer, this.width, this.height);
  }

  /**
   * 初めて表示するときに画面が止まらないよう、描画の準備を先に済ませる。
   * @param objects 後で表示するもの
   */
  async prepare(objects: readonly Object3D[]): Promise<void> {
    for (const object of objects) this.scene.add(object);
    try {
      await this.renderer.compileAsync(this.scene, this.camera);
      // 形状と模様を GPU に送るため、小さな画面で 1 度だけ描く
      this.post.render(this.scene, this.camera, this.time);
    } finally {
      for (const object of objects) this.scene.remove(object);
    }
  }

  /** 粒子・破片・軌跡・弾をすべて消す。 */
  clearEffects(): void {
    this.particles.clear();
    this.debris.clear();
    this.trails.clear();
    this.beams.begin();
    for (const slot of this.flashes) slot.light.intensity = 0;
  }
}
