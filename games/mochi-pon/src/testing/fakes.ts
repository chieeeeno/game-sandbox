/** テストで使う、本物の代わり。配布用のファイルには入らない。 */
import { Sprite, Texture } from 'pixi.js';
import { vi } from 'vitest';
import type { BakedArt } from '../gfx/textures';

/** 絵を実際には描かず、名前だけを覚える置き場。用意していない絵を使おうとしたら失敗する。 */
export class FakeStore {
  readonly keys = new Set<string>();
  /** 絵の用意にかかる時間（ミリ秒）。 */
  delay = 0;

  bake(key: string): Promise<void> {
    if (this.delay === 0) {
      this.keys.add(key);
      return Promise.resolve();
    }
    return new Promise((resolve) => setTimeout(() => {
      this.keys.add(key);
      resolve();
    }, this.delay));
  }

  release(isUseless: (key: string) => boolean): void {
    for (const key of [...this.keys]) if (isUseless(key)) this.keys.delete(key);
  }

  get(key: string): BakedArt {
    if (!this.keys.has(key)) throw new Error(`絵 ${key} が用意されていません`);
    return { texture: Texture.WHITE, anchor: { x: 0.5, y: 0.5 }, metersPerPixel: 0.01 };
  }

  sprite(key: string): Sprite {
    this.get(key);
    return new Sprite(Texture.WHITE);
  }

  swap(_sprite: Sprite, key: string): void {
    this.get(key);
  }
}

/** 文字の幅などを適当に答える、偽の 2D 描画。 */
function fakeContext(): unknown {
  return new Proxy({}, {
    get: (_target, key) => {
      if (key === 'measureText') return () => ({ width: 10, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2, fontBoundingBoxAscent: 8, fontBoundingBoxDescent: 2 });
      if (key === 'createLinearGradient') return () => ({ addColorStop: () => undefined });
      if (key === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
      return () => undefined;
    },
    set: () => true,
  });
}

/** happy-dom に無い、2D 描画の仕組みを用意する。後始末は vi.restoreAllMocks と vi.unstubAllGlobals で行う。 */
export function stubCanvas(): void {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => fakeContext()) as never);
  // PixiJS が文字の幅を測るときに調べる
  vi.stubGlobal('CanvasRenderingContext2D', class {});
}
