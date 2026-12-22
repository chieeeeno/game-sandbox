/** SVG の絵を、GPU で描けるテクスチャにする。 */
import { CanvasSource, Sprite, Texture } from 'pixi.js';
import { toDataUrl } from '../art/svg';
import type { Art } from '../art/svg';

/** テクスチャになった絵。 */
export interface BakedArt {
  readonly texture: Texture;
  /** 絵の原点が、画像の左上から何割の所にあるか。 */
  readonly anchor: { readonly x: number; readonly y: number };
  /** 画像の 1 ピクセルが何メートルか。 */
  readonly metersPerPixel: number;
}

/** スマホの GPU でも確実に扱える、1 辺の上限。 */
const MAX_SIZE = 4096;

/** 絵を名前で管理し、同じ絵は 1 回だけ作る。 */
export class TextureStore {
  private readonly ready = new Map<string, BakedArt>();
  private readonly pending = new Map<string, Promise<void>>();

  /** @param pixelsPerMeter 1 メートルを何ピクセルで描くか */
  constructor(private readonly pixelsPerMeter: number) {}

  /**
   * 絵をテクスチャにする。
   * @param detail 1 より小さくすると、ぼんやりしてよい遠景などを軽くできる
   */
  bake(key: string, draw: () => Art, detail = 1): Promise<void> {
    let task = this.pending.get(key);
    if (!task) {
      task = rasterize(draw(), this.pixelsPerMeter * detail).then((baked) => void this.ready.set(key, baked));
      this.pending.set(key, task);
    }
    return task;
  }

  /** 作っておいた絵を取り出す。 */
  get(key: string): BakedArt {
    const baked = this.ready.get(key);
    if (!baked) throw new Error(`絵 ${key} はまだ用意できていません`);
    return baked;
  }

  /** 残す必要のない絵を捨てて、GPU のメモリを空ける。表示中の絵を渡してはいけない。 */
  release(isUseless: (key: string) => boolean): void {
    for (const [key, { texture }] of this.ready) {
      if (!isUseless(key)) continue;
      texture.destroy(true);
      this.ready.delete(key);
      this.pending.delete(key);
    }
  }

  /** 絵を表示する部品を作る。大きさはメートル単位になる。 */
  sprite(key: string): Sprite {
    const sprite = new Sprite();
    this.swap(sprite, key);
    return sprite;
  }

  /** 表示中の部品の絵を差し替える。 */
  swap(sprite: Sprite, key: string): void {
    const { texture, anchor, metersPerPixel } = this.get(key);
    sprite.texture = texture;
    sprite.anchor.set(anchor.x, anchor.y);
    sprite.scale.set(metersPerPixel);
  }
}

async function rasterize(art: Art, pixelsPerMeter: number): Promise<BakedArt> {
  const { box, unit } = art;
  const wanted = (pixelsPerMeter / unit) * box.w;
  const width = Math.ceil(Math.min(wanted, MAX_SIZE, (MAX_SIZE * box.w) / box.h));
  const height = Math.ceil((width * box.h) / box.w);
  const image = await loadImage(toDataUrl(art, width));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(image, 0, 0, width, height);
  // 小さく映すときもちらつかないように、縮小版も作っておく
  const source = new CanvasSource({ resource: canvas, autoGenerateMipmaps: true, scaleMode: 'linear', transparent: true });
  return {
    texture: new Texture({ source }),
    anchor: { x: -box.x / box.w, y: -box.y / box.h },
    metersPerPixel: box.w / unit / width,
  };
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('絵を読み込めませんでした'));
    image.src = url;
  });
}
