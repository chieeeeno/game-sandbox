/**
 * 画面の大きさに合わせた、見た目の切り替え。
 *
 * CSS の画面の高さ（100vh や max-height の条件）は、iPhone の Safari でアドレス欄が出ている間、
 * 実際に見えている高さより大きくなることがある。そこで、見えている大きさを測って印をつけ、
 * style.css はその印を見て並べ方を変える。
 */
import type { Viewport } from '../gfx/layout';

/** 印と、つける条件。 */
const SIZES: Readonly<Record<string, (size: Viewport) => boolean>> = {
  /** 縦長。 */
  'size-portrait': ({ width, height }) => height >= width,
  /** 縦長で、あまり高くない。 */
  'size-mid': ({ width, height }) => height >= width && height <= 760,
  /** 縦長で、背が低い。 */
  'size-short': ({ width, height }) => height >= width && height <= 620,
  /** 幅がせまい。 */
  'size-narrow': ({ width }) => width <= 350,
  /** 横長。 */
  'size-landscape': ({ width, height }) => width > height,
  /** 横に持ったスマホ。 */
  'size-low': ({ width, height }) => width > height && height <= 480,
  /** 横に持ったスマホで、アドレス欄が出ている。 */
  'size-lower': ({ width, height }) => width > height && height <= 330,
  /** 小さなスマホで、さらに低い。 */
  'size-lowest': ({ width, height }) => width > height && height <= 300,
  /** タブレットやパソコン。 */
  'size-big': ({ width, height }) => width >= 760 && height >= 640,
  /** パソコンの大きな画面。 */
  'size-huge': ({ width, height }) => width >= 1200 && height >= 700,
};

/** 見えている大きさを、CSS に伝える。大きさが変わるたびに呼ぶ。 */
export function applySize(size: Viewport, root: HTMLElement = document.documentElement): void {
  for (const [name, matches] of Object.entries(SIZES)) root.classList.toggle(name, matches(size));
  // 1vh・1vmin の代わりに使う長さ
  root.style.setProperty('--vh', `${size.height / 100}px`);
  root.style.setProperty('--vmin', `${Math.min(size.width, size.height) / 100}px`);
}
