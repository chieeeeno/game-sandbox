/** パン屋さんの中の背景。壁と床、窓、棚、手前の屋根。 */
import { Container, Graphics } from 'pixi.js';
import type { Sprite } from 'pixi.js';
import type { Viewport } from './layout';
import type { TextureStore } from './textures';

/** 屋根のひらひら 1 枚の幅（ピクセル）。 */
const FLAP = 46;

/** 手前に張り出した、しましまの屋根。新しいパンは、この下から出てくる。 */
export class Awning {
  readonly root = new Container();

  constructor(private readonly store: TextureStore) {}

  /** height はひらひらの先までの高さ。 */
  resize({ width }: Viewport, height: number): void {
    this.root.removeChildren().forEach((child) => child.destroy());
    const count = Math.ceil(width / FLAP) + 1;
    const left = (width - count * FLAP) / 2;
    const body = new Graphics();
    this.root.addChild(body);
    for (let i = 0; i < count; i++) {
      const flap = this.store.sprite(i % 2 === 0 ? 'shop/red' : 'shop/white');
      const unit = FLAP / 1.2 / 100 / flap.scale.x;
      flap.scale.set(flap.scale.x * (FLAP / 1.2));
      flap.position.set(left + (i + 0.5) * FLAP, height - 0.24 * (FLAP / 1.2));
      this.root.addChild(flap);
      // ひらひらより上は、同じ色で塗りつぶす
      body.rect(left + i * FLAP, 0, FLAP, Math.max(0, height - 1.5 * (FLAP / 1.2))).fill(i % 2 === 0 ? 0xe85c68 : 0xf3e2c8);
      void unit;
    }
  }
}

/** 壁と床と飾り。 */
export class Shop {
  readonly root = new Container();
  private readonly wall = new Graphics();
  private readonly props: Sprite[] = [];

  /** @param store 絵の置き場 */
  constructor(private readonly store: TextureStore) {
    this.root.addChild(this.wall);
  }

  /**
   * 画面に合わせて並べ直す。
   * @param floor 床（カウンター）の始まる高さ
   * @param unit 飾りの 1 単位のピクセル数
   */
  resize({ width, height }: Viewport, floor: number, unit: number): void {
    const wall = this.wall.clear();
    wall.rect(0, 0, width, height).fill(0xffe9c6);
    // たてじまの壁紙
    const stripe = unit * 0.9;
    for (let x = (width / 2) % (stripe * 2) - stripe * 2; x < width; x += stripe * 2) wall.rect(x, 0, stripe, height).fill({ color: 0xffdfae, alpha: 0.6 });
    // カウンター
    const line = Math.max(3, unit * 0.07);
    wall.rect(0, floor, width, height - floor).fill(0xe3a663);
    wall.rect(0, floor, width, unit * 0.34).fill(0xf6c98d);
    wall.rect(0, floor + unit * 0.34, width, line).fill({ color: 0x5b3a2e, alpha: 0.5 });
    wall.rect(0, floor - line / 2, width, line).fill(0x5b3a2e);
    for (let y = floor + unit * 1.15; y < height; y += unit * 0.85) wall.rect(0, y, width, line * 0.7).fill({ color: 0xb87a3c, alpha: 0.45 });
  }

  /** 飾りを置く。x と y は絵の原点の位置（ピクセル）。 */
  put(key: string, x: number, y: number, unit: number, alpha = 1): void {
    const sprite = this.store.sprite(key);
    sprite.scale.set(sprite.scale.x * unit);
    sprite.position.set(x, y);
    sprite.alpha = alpha;
    this.props.push(sprite);
    this.root.addChild(sprite);
  }

  /** 置いた飾りを片づける。 */
  clear(): void {
    for (const sprite of this.props.splice(0)) sprite.destroy();
  }
}
