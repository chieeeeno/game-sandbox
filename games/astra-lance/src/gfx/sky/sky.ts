/** 空全体のまとめ役。星雲・天体・太陽の光・映り込みをそろえて切り替える。 */
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  PMREMGenerator,
  Points,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import type { ColorRepresentation, PerspectiveCamera, Texture, WebGLCubeRenderTarget, WebGLRenderer, WebGLRenderTarget } from 'three';
import { Random } from '../../core/math';
import type { QualityProfile } from '../../core/quality';
import { bakeNebula } from './nebula';
import type { NebulaTheme } from './nebula';
import { Planet, Sun } from './objects';
import type { PlanetOptions, SkyObject } from './objects';

/** 空全体の見た目の指定。 */
export interface SkyTheme {
  /** 星雲。 */
  readonly nebula: NebulaTheme;
  /** 太陽の方向。 */
  readonly sunDirection: Vector3;
  /** 太陽の色。 */
  readonly sunColor: ColorRepresentation;
  /** 太陽の見かけの大きさ（0 なら描かない）。 */
  readonly sunSize: number;
  /** 惑星の一覧。 */
  readonly planets: readonly PlanetOptions[];
}

/** 空全体を管理する。 */
export class Sky {
  /** 場面に置く表示物。常にカメラを中心に置く。 */
  readonly group = new Group();
  /** 太陽の方向。 */
  readonly sunDirection = new Vector3(0, 1, 0);
  /** 太陽の色。 */
  readonly sunColor = new Color(1, 1, 1);
  /** 金属への映り込みに使う絵。 */
  environment: Texture | null = null;
  /** 現在の天体。 */
  readonly objects: SkyObject[] = [];
  /** 惑星だけの一覧。 */
  readonly planets: Planet[] = [];
  /** 焼き付けた星雲。 */
  private nebula: WebGLCubeRenderTarget | null = null;
  /** 映り込み用にぼかした絵。 */
  private reflection: WebGLRenderTarget | null = null;
  /** 星雲を貼る球。 */
  private readonly dome: Mesh<SphereGeometry, ShaderMaterial>;
  /** くっきりした明るい星。 */
  private readonly stars: Points<BufferGeometry, ShaderMaterial>;

  /**
   * @param renderer 描画装置
   */
  constructor(private readonly renderer: WebGLRenderer) {
    this.dome = new Mesh(
      new SphereGeometry(1000, 32, 16),
      new ShaderMaterial({
        side: BackSide,
        depthTest: false,
        depthWrite: false,
        uniforms: { uMap: { value: null }, uBrightness: { value: 1 } },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform samplerCube uMap;
          uniform float uBrightness;
          varying vec3 vDir;
          void main() {
            gl_FragColor = vec4(textureCube(uMap, vDir).rgb * uBrightness, 1.0);
          }`,
      }),
    );
    this.dome.renderOrder = -100;
    this.dome.frustumCulled = false;
    this.stars = this.createStars(900);
    this.group.add(this.dome, this.stars);
  }

  /**
   * 点で描く明るい星を作る。
   * @param count 星の数
   * @returns 星の表示物
   */
  private createStars(count: number): Points<BufferGeometry, ShaderMaterial> {
    const random = new Random(991);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 4);
    const cool = new Color(0.65, 0.8, 1);
    const warm = new Color(1, 0.78, 0.55);
    const direction = new Vector3();
    const color = new Color();
    for (let i = 0; i < count; i++) {
      direction.set(random.range(-1, 1), random.range(-1, 1), random.range(-1, 1)).normalize();
      positions.set([direction.x * 900, direction.y * 900, direction.z * 900], i * 3);
      color.lerpColors(cool, warm, random.next());
      const magnitude = 0.5 + random.next() ** 6 * 7;
      colors.set([color.r * magnitude, color.g * magnitude, color.b * magnitude, random.next()], i * 4);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('aColor', new BufferAttribute(colors, 4));
    const points = new Points(
      geometry,
      new ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uPixel: { value: 1 }, uBrightness: { value: 1 } },
        vertexShader: /* glsl */ `
          attribute vec4 aColor;
          uniform float uTime;
          uniform float uPixel;
          varying vec3 vColor;
          void main() {
            float twinkle = 0.78 + 0.22 * sin(uTime * (1.2 + aColor.a * 3.0) + aColor.a * 40.0);
            vColor = aColor.rgb * twinkle;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = clamp(1.3 + length(aColor.rgb) * 0.35, 1.3, 4.5) * uPixel;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uBrightness;
          varying vec3 vColor;
          void main() {
            float r = length(gl_PointCoord - 0.5) * 2.0;
            float g = max(0.0, 1.0 - r);
            gl_FragColor = vec4(vColor * g * g * uBrightness, 1.0);
          }`,
      }),
    );
    points.renderOrder = -99;
    points.frustumCulled = false;
    return points;
  }

  /**
   * 空全体を切り替える。計算が重いので、読み込み画面の間に呼ぶ。
   * @param theme 見た目の指定
   * @param profile 画質の設定
   * @param noise 惑星の細かい模様に使う雲の模様
   */
  setTheme(theme: SkyTheme, profile: QualityProfile, noise: Texture): void {
    this.clear();
    this.sunDirection.copy(theme.sunDirection).normalize();
    this.sunColor.set(theme.sunColor);
    this.nebula = bakeNebula(this.renderer, theme.nebula, profile.cubeSize);
    this.dome.material.uniforms.uMap!.value = this.nebula.texture;
    const generator = new PMREMGenerator(this.renderer);
    this.reflection = generator.fromCubemap(this.nebula.texture);
    generator.dispose();
    this.environment = this.reflection.texture;
    this.stars.material.uniforms.uBrightness!.value = theme.nebula.stars;
    if (theme.sunSize > 0) this.add(new Sun(this.sunDirection, this.sunColor, theme.sunSize));
    for (const options of theme.planets) {
      const planet = new Planet(this.renderer, options, this.sunDirection, this.sunColor, profile.planetSize, noise);
      this.planets.push(planet);
      this.add(planet);
    }
  }

  /**
   * 天体を足す。
   * @param item 足す天体
   */
  add(item: SkyObject): void {
    this.objects.push(item);
    this.group.add(item.object);
  }

  /**
   * 空の明るさを変える。建物の中など、空が見えない場面では 0 にする。
   * @param value 明るさ
   */
  set brightness(value: number) {
    this.group.visible = value > 0.001;
    this.dome.material.uniforms.uBrightness!.value = value;
  }

  /**
   * カメラに合わせて動かし、太陽の画面上の位置を求める。
   * @param camera カメラ
   * @param time 経過時間（秒）
   * @param pixelRatio 画素密度
   * @param sunScreen 太陽の画面上の位置（xy）と見え具合（z）の書き込み先
   */
  update(camera: PerspectiveCamera, time: number, pixelRatio: number, sunScreen: Vector3): void {
    this.group.position.copy(camera.position);
    this.stars.material.uniforms.uTime!.value = time;
    this.stars.material.uniforms.uPixel!.value = pixelRatio;
    for (const item of this.objects) item.update(time);
    if (!this.group.visible) {
      sunScreen.set(0, 0, 0);
      return;
    }
    sunScreen.copy(this.sunDirection).multiplyScalar(100).add(camera.position).project(camera);
    const inFront = sunScreen.z < 1;
    const margin = Math.max(Math.abs(sunScreen.x), Math.abs(sunScreen.y));
    let visibility = inFront ? Math.max(0, Math.min(1, (1.25 - margin) * 4)) : 0;
    for (const item of this.objects) visibility *= 1 - item.covers(this.sunDirection);
    sunScreen.z = visibility;
  }

  /** 現在の空を消して、資源を解放する。 */
  clear(): void {
    for (const item of this.objects) {
      this.group.remove(item.object);
      item.dispose();
    }
    this.objects.length = 0;
    this.planets.length = 0;
    this.nebula?.dispose();
    this.reflection?.dispose();
    this.nebula = null;
    this.reflection = null;
    this.environment = null;
  }
}
