/** 画面への描画。端末の細かさと速さに合わせて、描く解像度を調整する。 */
import { autoDetectRenderer, Container } from 'pixi.js';
import type { Renderer as PixiRenderer } from 'pixi.js';
import { FrameWatch } from './frameWatch';
import type { Viewport } from './layout';

/** これより細かくしても見分けがつかず、電池だけを使う。 */
const MAX_RESOLUTION = 2;

/** 画面への描画。 */
export class Renderer {
  /** 描く物をすべて入れる入れ物。 */
  readonly root = new Container();
  private size: Viewport = { width: 1, height: 1 };
  private readonly watch = new FrameWatch();
  private quality = 1;

  private constructor(private readonly pixi: PixiRenderer) {}

  /** 描画の準備をする。 */
  static async create(canvas: HTMLCanvasElement): Promise<Renderer> {
    const pixi = await autoDetectRenderer({
      canvas,
      // WebGL が使えない設定の端末では、普通の Canvas で描く
      preference: ['webgl', 'canvas'],
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, MAX_RESOLUTION),
      backgroundColor: '#ffe3b8',
      powerPreference: 'high-performance',
    });
    return new Renderer(pixi);
  }

  /** 画面の大きさ。 */
  get viewport(): Viewport {
    return this.size;
  }

  /** 画面の 1 CSS ピクセルが、実際に何ピクセルで描かれるか。 */
  get resolution(): number {
    return this.pixi.resolution;
  }

  /** 画面の大きさを変える。 */
  resize(width: number, height: number): void {
    this.size = { width: Math.max(1, width), height: Math.max(1, height) };
    this.applySize();
  }

  /** 1 コマ描く。frameTime は前のコマからの秒数。 */
  render(frameTime: number): void {
    const next = this.watch.judge(frameTime, this.quality);
    if (next !== this.quality) {
      this.quality = next;
      this.applySize();
    }
    this.pixi.render(this.root);
  }

  private applySize(): void {
    const full = Math.min(window.devicePixelRatio || 1, MAX_RESOLUTION);
    this.pixi.resize(this.size.width, this.size.height, Math.max(0.75, full * this.quality));
  }
}
