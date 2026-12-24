/** パン屋さんの中の背景。壁と床、窓、棚、手前の屋根。 */
import { Container, Graphics } from 'pixi.js';
import type { Sprite } from 'pixi.js';
import { LOOKS } from '../art/looks';
import type { ThemeId } from '../meta/themes';
import type { Viewport } from './layout';
import { shopKey } from './library';
import type { TextureStore } from './textures';

/** 屋根のひらひら 1 枚の幅（ピクセル）。 */
const FLAP = 46;

/** 下げる飾りの 1 単位のピクセル数。 */
const CHARM = 60;

const color = (css: string): number => Number.parseInt(css.slice(1), 16);

/** 手前に張り出した、しましまの屋根。新しいパンは、この下から出てくる。 */
export class Awning {
  readonly root = new Container();

  constructor(private readonly store: TextureStore, private readonly theme: ThemeId) {}

  /** height はひらひらの先までの高さ。 */
  resize({ width }: Viewport, height: number): void {
    this.root.removeChildren().forEach((child) => child.destroy());
    const { roof, charms } = LOOKS[this.theme];
    const count = Math.ceil(width / FLAP) + 1;
    const left = (width - count * FLAP) / 2;
    const unit = FLAP / 1.2;
    const body = new Graphics();
    this.root.addChild(body);
    for (let i = 0; i < count; i++) {
      const flap = this.store.sprite(shopKey(this.theme, `roof${i % 2}`));
      flap.scale.set(flap.scale.x * unit);
      flap.position.set(left + (i + 0.5) * FLAP, height - 0.24 * unit);
      this.root.addChild(flap);
      // ひらひらより上は、同じ色で塗りつぶす
      body.rect(left + i * FLAP, 0, FLAP, Math.max(0, height - 1.5 * unit)).fill(color(roof[i % 2 === 0 ? 0 : 1][1]));
    }
    if (!charms) return;
    for (let i = 1; i < count; i++) {
      const charm = this.store.sprite(shopKey(this.theme, `charm${i % 2}`));
      charm.scale.set(charm.scale.x * CHARM);
      charm.position.set(left + i * FLAP, height - 0.46 * unit);
      this.root.addChild(charm);
    }
  }
}

/** 壁と床と飾り。 */
export class Shop {
  readonly root = new Container();
  private readonly wall = new Graphics();
  private readonly props: Sprite[] = [];

  /** @param store 絵の置き場 */
  constructor(private readonly store: TextureStore, private readonly theme: ThemeId) {
    this.root.addChild(this.wall);
  }

  /**
   * 画面に合わせて並べ直す。
   * @param floor 床（カウンター）の始まる高さ
   * @param unit 飾りの 1 単位のピクセル数
   */
  resize({ width, height }: Viewport, floor: number, unit: number): void {
    const { wall: [base, stripes], counter: [top, front, line] } = LOOKS[this.theme];
    const wall = this.wall.clear();
    wall.rect(0, 0, width, height).fill(base);
    // たてじまの壁紙
    const stripe = unit * 0.9;
    for (let x = (width / 2) % (stripe * 2) - stripe * 2; x < width; x += stripe * 2) wall.rect(x, 0, stripe, height).fill({ color: stripes, alpha: 0.6 });
    // カウンター
    const thin = Math.max(3, unit * 0.07);
    wall.rect(0, floor, width, height - floor).fill(front);
    wall.rect(0, floor, width, unit * 0.34).fill(top);
    wall.rect(0, floor + unit * 0.34, width, thin).fill({ color: 0x5b3a2e, alpha: 0.5 });
    wall.rect(0, floor - thin / 2, width, thin).fill(0x5b3a2e);
    for (let y = floor + unit * 1.15; y < height; y += unit * 0.85) wall.rect(0, y, width, thin * 0.7).fill({ color: line, alpha: 0.45 });
  }

  /** 飾りを置く。x と y は絵の原点の位置（ピクセル）。 */
  put(name: 'window' | 'lamp' | 'shelf0' | 'shelf1', x: number, y: number, unit: number, alpha = 1): void {
    const sprite = this.store.sprite(shopKey(this.theme, name));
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
