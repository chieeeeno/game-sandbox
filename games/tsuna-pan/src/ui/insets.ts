/** 画面の切り欠きや、下の操作用の線を避けるための余白を調べる。 */
import type { Insets } from '../gfx/layout';

let probe: HTMLElement | null = null;

/** 今の余白（CSS ピクセル）。 */
export function readInsets(): Insets {
  if (!probe) {
    // env() は CSS の中でしか読めないので、見えない箱の余白に入れて測る
    probe = document.createElement('div');
    probe.setAttribute('style', 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)');
    document.body.append(probe);
  }
  const style = getComputedStyle(probe);
  const read = (value: string): number => Number.parseFloat(value) || 0;
  return { top: read(style.paddingTop), right: read(style.paddingRight), bottom: read(style.paddingBottom), left: read(style.paddingLeft) };
}
