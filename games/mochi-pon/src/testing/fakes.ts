/** テストで使う、本物の代わり。配布用のファイルには入らない。 */
import { Sprite, Texture } from 'pixi.js';
import { onTestFinished, vi } from 'vitest';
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

/** happy-dom に無い、全画面の仕組み。 */
export interface FakeFullscreen {
  /** 全画面にする命令。断らせたいときは、答えを差し替える。 */
  readonly request: ReturnType<typeof vi.fn<(options?: FullscreenOptions) => Promise<void>>>;
  /** Esc や「戻る」で、遊ぶ人が全画面を終わらせる。 */
  readonly end: () => void;
  /** 別のアプリへ移って、戻ってくる。Android のように、そのとき全画面も終わる。 */
  readonly switchApp: () => void;
  /** 別の窓を見て、戻ってくる。パソコンのように、全画面は続いている。 */
  readonly glance: () => void;
}

/** 全画面の仕組みを用意する。テストが終わると片づく。 */
export function stubFullscreen(): FakeFullscreen {
  let element: Element | null = null;
  const change = (next: Element | null): void => {
    element = next;
    document.dispatchEvent(new Event('fullscreenchange'));
  };
  const define = (target: object, name: string, value: PropertyDescriptor): void => {
    Object.defineProperty(target, name, { configurable: true, ...value });
    onTestFinished(() => void Reflect.deleteProperty(target, name));
  };
  const request = vi.fn<(options?: FullscreenOptions) => Promise<void>>(async () => change(document.documentElement));
  define(document, 'fullscreenEnabled', { value: true });
  define(document, 'fullscreenElement', { get: () => element });
  define(document, 'exitFullscreen', { value: async () => change(null) });
  define(document.documentElement, 'requestFullscreen', { value: request });
  const hide = (hidden: boolean): void => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden);
    document.dispatchEvent(new Event('visibilitychange'));
  };
  return {
    request,
    end: () => change(null),
    switchApp: () => {
      // 隠れている間は知らせが届かず、戻ってきてから「終わった」と分かる
      hide(true);
      hide(false);
      change(null);
    },
    glance: () => {
      hide(true);
      hide(false);
    },
  };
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
