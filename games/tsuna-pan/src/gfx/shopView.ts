/** 題名や準備の画面の背景。パン屋さんの中に、どうぶつパンが並んで跳ねる。 */
import { Container } from 'pixi.js';
import type { Sprite } from 'pixi.js';
import type { BoardFace } from '../art/breads';
import { clamp, Spring } from '../core/math';
import { LOOKS } from '../art/looks';
import type { BreadKind } from '../game/breads';
import type { ThemeId } from '../meta/themes';
import type { Viewport } from './layout';
import { breadKey } from './library';
import { Particles } from './particles';
import { Awning, Shop } from './shop';
import type { TextureStore } from './textures';
import { Weather } from './weather';

/** 題名に並ぶパン。初めから持っている 5 種類に、もう 1 匹。 */
export const CAST: readonly BreadKind[] = ['kame', 'miru', 'tsuna', 'piyo', 'moka', 'berry'];

interface Dancer {
  readonly kind: BreadKind;
  readonly sprite: Sprite;
  readonly squash: Spring;
  readonly base: number;
  x: number;
  y: number;
  size: number;
  /** 跳ねる調子。 */
  time: number;
  hop: number;
  face: BoardFace;
  faceLeft: number;
}

/** 題名や準備の画面の背景。 */
export class ShopView {
  readonly root = new Container();
  private readonly shop: Shop;
  private readonly awning: Awning;
  private readonly line = new Container();
  private readonly particles: Particles;
  private readonly weather: Weather;
  private readonly dancers: Dancer[];
  private size: Viewport = { width: 0, height: 0 };
  private steam = 0;

  /** @param withCast パンたちを並べるか */
  constructor(private readonly store: TextureStore, withCast: boolean, theme: ThemeId) {
    this.shop = new Shop(store, theme);
    this.awning = new Awning(store, theme);
    this.weather = new Weather(store, LOOKS[theme].weather);
    this.particles = new Particles(store);
    this.dancers = withCast ? CAST.map((kind, i) => {
      const sprite = store.sprite(breadKey(kind, 'idle', true));
      this.line.addChild(sprite);
      return { kind, sprite, squash: new Spring(0, 320, 13), base: sprite.scale.x, x: 0, y: 0, size: 60, time: -i * 0.24, hop: 0, face: 'idle', faceLeft: 0 };
    }) : [];
    this.root.addChild(this.shop.root, this.weather.root, this.particles.root, this.line, this.awning.root);
  }

  /** 1 コマ進める。 */
  update(viewport: Viewport, dt: number): void {
    if (viewport.width !== this.size.width || viewport.height !== this.size.height) this.arrange(viewport);
    this.weather.update(viewport, dt);
    this.steam += dt;
    for (const d of this.dancers) this.dance(d, dt);
    if (this.steam > 0.5 && this.dancers.length > 0) {
      this.steam = 0;
      // 焼きたての湯気
      const d = this.dancers[Math.floor(Math.random() * this.dancers.length)]!;
      this.particles.emit({ kind: 'smoke', x: d.x + (Math.random() - 0.5) * d.size, y: -(d.y - d.size * 1.7), vx: (Math.random() - 0.5) * 8, vy: 26, life: 1.8, size: [d.size * 0.3, d.size * 0.8], alpha: 0.5 });
    }
    this.particles.update(dt);
  }

  /** 押した所にパンがいれば、はねさせる。だれの、どこを押したかを返す。y は頭の上の高さ。 */
  poke(x: number, y: number): { readonly kind: BreadKind; readonly x: number; readonly y: number } | null {
    const hit = this.dancers.find((d) => Math.hypot(d.x - x, d.y - d.size - y) < d.size * 1.1);
    if (!hit) return null;
    hit.squash.kick(9);
    hit.hop = 1;
    this.wear(hit, 'happy', 1.8);
    return { kind: hit.kind, x: hit.x, y: hit.y - hit.size * 2.3 };
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }

  private arrange(viewport: Viewport): void {
    this.size = viewport;
    const { width, height } = viewport;
    const isTall = height > width;
    const low = !isTall && height <= 480;
    const floor = isTall ? height * (height < 720 ? 0.86 : 0.82) : height * (low ? 0.74 : 0.83);
    const unit = clamp(Math.min(width / 7.4, height / 9), 26, 96);
    this.shop.resize(viewport, floor, unit);
    this.shop.clear();
    this.awning.resize(viewport, low ? 26 : clamp(height * 0.085, 44, 92));
    if (isTall) {
      this.shop.put('window', width * 0.5, floor - unit * 4.1, unit * 1.02, 0.95);
      this.shop.put('shelf0', width * 0.02, floor - unit * 2.1, unit * 0.62);
      this.shop.put('shelf1', width * 0.98, floor - unit * 2.1, unit * 0.62);
    } else {
      this.shop.put('window', width * 0.5, floor - unit * 3.3, unit * 1.25, 0.95);
      for (const [i, x] of [0.15, 0.85].entries()) {
        this.shop.put(i === 0 ? 'shelf0' : 'shelf1', width * x, floor - unit * 2.4, unit * 0.86);
        this.shop.put('lamp', width * (i === 0 ? 0.3 : 0.7), unit * (low ? 1.1 : 1.9), unit * 0.72);
      }
    }
    this.lineUp(viewport, floor, isTall, low);
  }

  /** カウンターの上に並べる。横長の画面では、まんなかのボタンをよけて左右に分かれる。 */
  private lineUp({ width, height }: Viewport, floor: number, isTall: boolean, low: boolean): void {
    const count = this.dancers.length;
    const size = isTall ? Math.min(width / (count * 2.15), height * 0.05) : low ? Math.min(height * 0.095, width * 0.036) : Math.min(width * 0.046, height * 0.078);
    this.dancers.forEach((d, i) => {
      d.size = size;
      const middle = i - (count - 1) / 2;
      // 低い画面では「あそぶ」のボタンと同じ高さに並ぶので、その幅だけ空ける
      const gap = low ? Math.sign(middle) * (96 + size * 0.15) : 0;
      d.x = width / 2 + middle * size * 2.08 + gap;
      d.y = floor + size * (0.42 + (i % 2) * 0.3);
      d.sprite.zIndex = d.y;
    });
    this.line.sortableChildren = true;
  }

  private dance(d: Dancer, dt: number): void {
    d.time += dt;
    d.faceLeft -= dt;
    const beat = d.time / 1.5;
    if (beat > 1) {
      d.time -= 1.5;
      d.squash.kick(4);
    }
    d.hop = Math.max(0, d.hop - dt * 1.9);
    const up = Math.max(0, Math.sin(clamp(beat * 2.4, 0, 1) * Math.PI)) * 0.26 + Math.sin(d.hop * Math.PI) * 0.7;
    if (d.faceLeft <= 0 && d.face !== 'idle') this.wear(d, 'idle', 0);
    if (d.face === 'idle' && Math.random() < dt * 0.35) this.wear(d, 'blink', 0.13);
    const s = d.squash.step(0, dt) * 0.12;
    // 絵は半径 0.6 で描いてあるので、画面での半径に合わせる
    const scale = (d.base * d.size) / 0.6;
    d.sprite.scale.set(scale * (1 + s), scale * (1 - s));
    d.sprite.position.set(d.x, d.y - d.size - up * d.size);
    d.sprite.rotation = Math.sin(d.time * 2.1 + d.x) * 0.035;
  }

  private wear(d: Dancer, face: BoardFace, seconds: number): void {
    d.face = face;
    d.faceLeft = seconds;
    this.store.swap(d.sprite, breadKey(d.kind, face, true));
  }
}
