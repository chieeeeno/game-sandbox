/** 背景の表示。空・雲・山を、奥ほどゆっくり動かす。舞い散る花びらや雪もここで描く。 */
import { CanvasSource, Container, Sprite, Texture } from 'pixi.js';
import { WORLD_LOOKS } from '../art/worlds/index';
import type { Depth, Sky, WorldLook } from '../art/worlds/look';
import { createRandom, range } from '../core/random';
import type { WorldId } from '../game/stages/types';
import { toScreen } from './camera';
import type { View, Viewport } from './camera';
import type { TextureStore } from './textures';

/** 景色 1 枚の横幅（メートル）。 */
const SCENERY_WIDTH = 24;

/** 奥行きごとの、カメラへのついて来方と、近づいたときの大きくなり方。 */
const LAYERS: readonly { readonly depth: Depth; readonly parallax: number; readonly zoom: number }[] = [
  { depth: 'far', parallax: 0.08, zoom: 0.18 },
  { depth: 'middle', parallax: 0.2, zoom: 0.36 },
  { depth: 'near', parallax: 0.42, zoom: 0.6 },
];

interface Drifter {
  readonly sprite: Sprite;
  readonly seed: number;
  readonly size: number;
  x: number;
  y: number;
}

/** 背景の表示。座標は画面のピクセル。 */
export class Backdrop {
  /** ステージの奥に置く物。 */
  readonly back = new Container();
  /** ステージの手前に置く物。 */
  readonly front = new Container();

  private readonly sky: Sprite;
  private readonly celestial: Sprite;
  private readonly stars: { sprite: Sprite; x: number; y: number; seed: number }[] = [];
  private readonly clouds: { sprite: Sprite; x: number; y: number; size: number; unit: number }[];
  private readonly layers: { container: Container; tiles: Sprite[]; unit: number }[];
  private readonly drifters: Drifter[];
  private readonly look: WorldLook;
  private time = 0;

  constructor(private readonly store: TextureStore, private readonly world: WorldId) {
    const random = createRandom(world * 77);
    this.look = WORLD_LOOKS[world];
    const { sky, stars, cloudAlpha = 1, weather } = this.look;
    this.sky = new Sprite(skyTexture(sky));
    this.back.addChild(this.sky);
    for (let i = 0; i < stars; i++) {
      const sprite = store.sprite('particle/glow');
      this.stars.push({ sprite, x: random(), y: random() * 0.62, seed: random() * 10 });
      this.back.addChild(sprite);
    }
    this.celestial = store.sprite(`sky/${world}/celestial`);
    this.back.addChild(this.celestial);
    this.clouds = Array.from({ length: 6 }, (_, i) => {
      const sprite = store.sprite(`sky/${world}/cloud${i % 3}`);
      sprite.alpha = cloudAlpha;
      this.back.addChild(sprite);
      return { sprite, x: (i + random() * 0.6) / 6, y: range(random, 0.06, 0.4), size: range(random, 0.5, 1), unit: sprite.scale.x };
    });
    this.layers = LAYERS.map(({ depth }) => {
      const container = new Container();
      this.back.addChild(container);
      return { container, tiles: [], unit: store.get(`scenery/${world}/${depth}`).metersPerPixel };
    });
    this.drifters = Array.from({ length: weather.count }, (_, i) => {
      const sprite = store.sprite(`particle/${weather.kind}`);
      if (weather.tints) sprite.tint = weather.tints[i % weather.tints.length]!;
      if (weather.glow) sprite.blendMode = 'add';
      this.front.addChild(sprite);
      return { sprite, seed: random() * 100, size: range(random, weather.size[0], weather.size[1]), x: random(), y: random() };
    });
  }

  /**
   * 1 コマ進める。
   * @param view 今の映し方
   * @param whole ステージ全体を映すときの映し方。景色の大きさの基準にする
   */
  update(view: View, whole: View, viewport: Viewport, dt: number): void {
    const { width, height } = viewport;
    this.time += dt;
    const groundY = toScreen(view, viewport, { x: 0, y: 0 }).y;
    // 縦長の画面でも空が間延びしないように、景色は画面の高さに合わせて大きくする
    const base = Math.max(whole.scale, height / 13);

    this.sky.setSize(width, Math.max(groundY + 40, height * 0.5));
    this.celestial.position.set(width * 0.76 - view.x * 1.5, Math.min(height * 0.24, groundY * 0.42));
    this.celestial.scale.set(this.store.get(`sky/${this.world}/celestial`).metersPerPixel * base * 0.72);
    for (const star of this.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(this.time * 1.7 + star.seed * 9);
      star.sprite.position.set(star.x * width, star.y * groundY);
      star.sprite.setSize(3 + (star.seed % 5) * 1.1);
      star.sprite.alpha = twinkle;
    }
    for (const cloud of this.clouds) {
      const scale = cloud.unit * base * cloud.size * 0.85;
      const span = width + base * 4;
      const x = (((cloud.x * span + this.time * (5 + cloud.size * 6) - view.x * 3) % span) + span) % span;
      cloud.sprite.position.set(x - base * 2, cloud.y * groundY);
      cloud.sprite.scale.set(scale);
    }
    LAYERS.forEach(({ depth, parallax, zoom }, i) => {
      const layer = this.layers[i]!;
      const scale = base * (view.scale / whole.scale) ** zoom;
      const tileWidth = SCENERY_WIDTH * scale;
      const count = Math.ceil(width / tileWidth) + 1;
      while (layer.tiles.length < count) {
        const tile = this.store.sprite(`scenery/${this.world}/${depth}`);
        layer.tiles.push(tile);
        layer.container.addChild(tile);
      }
      const origin = width / 2 - (view.x * parallax + 9 + i * 5) * scale;
      const first = origin - Math.ceil(origin / tileWidth) * tileWidth;
      layer.tiles.forEach((tile, k) => {
        tile.visible = k < count;
        tile.scale.set(layer.unit * scale);
        tile.position.set(first + k * tileWidth, groundY + 4);
      });
    });
    this.updateWeather(viewport, Math.min(groundY, height), dt);
  }

  /** 片づける。 */
  destroy(): void {
    this.sky.texture.destroy(true);
    this.back.destroy({ children: true });
    this.front.destroy({ children: true });
  }

  private updateWeather({ width, height }: Viewport, groundY: number, dt: number): void {
    const { move } = this.look.weather;
    for (const d of this.drifters) {
      const t = this.time + d.seed;
      if (move === 'hover') {
        // ほたるは、草むらの上をふわふわ漂う
        d.sprite.position.set(d.x * width + Math.sin(t * 0.5) * 40, groundY - 14 - d.y * height * 0.3 + Math.sin(t * 0.9) * 18);
        d.sprite.setSize(d.size);
        d.sprite.alpha = Math.max(0, Math.sin(t * 1.3)) * 0.85;
        continue;
      }
      if (move === 'twinkle') {
        const shine = Math.max(0, Math.sin(t * 1.5));
        d.y += (dt * 5) / height;
        if (d.y * height > groundY) d.y = 0;
        d.sprite.position.set(d.x * width, d.y * height);
        d.sprite.setSize(d.size * (0.5 + shine * 0.5));
        d.sprite.rotation = Math.sin(t * 0.7) * 0.4;
        d.sprite.alpha = shine;
        continue;
      }
      if (move === 'rise') {
        // しゃぼん玉は、ゆっくり上っていく
        d.y -= (dt * (10 + d.size * 0.7)) / height;
        d.x += (dt * (5 + Math.sin(t * 0.9) * 16)) / width;
        const surface = groundY / height;
        // 地面の下からは出さない
        if (d.y > surface) d.y %= surface;
        if (d.y * height < -d.size) d.y = surface;
        if (d.x > 1.05) d.x = -0.05;
        d.sprite.position.set(d.x * width, d.y * height);
        d.sprite.setSize(d.size * (1 + Math.sin(t * 3) * 0.04), d.size * (1 - Math.sin(t * 3) * 0.04));
        d.sprite.alpha = 0.75;
        continue;
      }
      const isSnow = move === 'snow';
      d.y += (dt * (isSnow ? 26 + d.size * 5 : 20 + d.size * 1.6)) / height;
      d.x += (dt * ((isSnow ? 6 : 20) + Math.sin(t * 1.4) * 18)) / width;
      if (d.y * height > groundY + 6) d.y = -0.05;
      if (d.x > 1.05) d.x = -0.05;
      d.sprite.position.set(d.x * width, d.y * height);
      d.sprite.setSize(d.size, isSnow ? d.size : d.size * (0.45 + 0.55 * Math.abs(Math.sin(t * 1.9))));
      d.sprite.rotation = isSnow ? 0 : t * 0.8;
      d.sprite.alpha = 0.9;
    }
  }
}

function skyTexture(sky: Sky): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const context = canvas.getContext('2d')!;
  const gradient = context.createLinearGradient(0, 0, 0, 256);
  for (const [at, color] of sky) gradient.addColorStop(at, color);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 4, 256);
  return new Texture({ source: new CanvasSource({ resource: canvas, scaleMode: 'linear' }) });
}
