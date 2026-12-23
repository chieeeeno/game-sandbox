/** 模様に合わせて、花びらや雪が舞う。壁の前、パンやかごの後ろに描く。座標は画面のピクセル。 */
import type { WeatherKind } from '../art/looks';
import { clamp, lerp } from '../core/math';
import type { Viewport } from './layout';
import { Particles } from './particles';
import type { TextureStore } from './textures';

/** 1 種類の舞い方。 */
interface Style {
  /** 次の 1 つが出るまでの秒数。幅 420 ピクセルのとき。 */
  readonly every: number;
  /** 落ちる速さ（毎秒ピクセル）。負なら上がっていく。0 なら、その場でまたたく。 */
  readonly fall: number;
  /** 横へ流される速さの幅。 */
  readonly drift: number;
  readonly size: readonly [number, number];
  readonly sway: number;
  readonly spin: number;
  readonly alpha: number;
}

const STYLES: Readonly<Record<WeatherKind, Style>> = {
  petal: { every: 0.55, fall: 38, drift: 18, size: [11, 17], sway: 16, spin: 1.4, alpha: 0.95 },
  snow: { every: 0.3, fall: 42, drift: 8, size: [6, 13], sway: 9, spin: 0, alpha: 0.95 },
  leaf: { every: 0.9, fall: 44, drift: 20, size: [16, 22], sway: 18, spin: 1.8, alpha: 0.95 },
  bubble: { every: 0.8, fall: -36, drift: 6, size: [11, 24], sway: 8, spin: 0, alpha: 0.85 },
  spark: { every: 0.3, fall: 0, drift: 0, size: [9, 20], sway: 0, spin: 0.6, alpha: 0.9 },
};

/** その場でまたたく物の、出ている時間。 */
const TWINKLE = 1.5;

/** 空から降ってくる物。 */
export class Weather {
  private readonly particles: Particles;
  private readonly style: Style | null;
  private wait = 0;
  private size: Viewport = { width: 0, height: 0 };

  /** @param kind 降ってくる物。null なら何も降らない */
  constructor(store: TextureStore, private readonly kind: WeatherKind | null) {
    this.particles = new Particles(store);
    this.style = kind && STYLES[kind];
  }

  get root(): Particles['root'] {
    return this.particles.root;
  }

  /** 1 コマ進める。 */
  update(viewport: Viewport, dt: number): void {
    const { style } = this;
    if (!style) return;
    if (viewport.width !== this.size.width || viewport.height !== this.size.height) {
      const isFirst = this.size.width === 0;
      this.size = viewport;
      // 開いたときから舞っているように、途中まで落ちたことにして散らしておく
      if (isFirst && style.fall !== 0) for (let i = 0; i < this.crowd(style); i++) this.emit(style, Math.random());
    }
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait += style.every / this.breadth;
      this.emit(style, 0);
    }
    this.particles.update(dt);
  }

  /** 広い画面ほど、たくさん出す。 */
  private get breadth(): number {
    return clamp(this.size.width / 420, 0.8, 2.4);
  }

  /** 画面の中に、いつも見えている数。 */
  private crowd({ every, fall }: Style): number {
    return Math.floor((this.size.height / Math.abs(fall) / every) * this.breadth);
  }

  /** @param gone 0 なら画面の外から、1 に近いほど通り過ぎた所から始める */
  private emit({ fall, drift, size, sway, spin, alpha }: Style, gone: number): void {
    const { width, height } = this.size;
    const travel = height + 60;
    const from = fall > 0 ? -30 : height + 30;
    const y = fall === 0 ? Math.random() * height * 0.8 : from + Math.sign(fall) * travel * gone;
    const s = lerp(size[0], size[1], Math.random());
    this.particles.emit({
      kind: this.kind!, x: Math.random() * width, y: -y, vx: (Math.random() - 0.35) * drift, vy: -fall,
      life: fall === 0 ? TWINKLE : (travel / Math.abs(fall)) * (1 - gone) + 0.1, size: fall === 0 ? [s * 0.2, s] : [s, s],
      angle: Math.random() * 6, spin: (Math.random() - 0.5) * 2 * spin, sway, alpha,
    });
  }
}
