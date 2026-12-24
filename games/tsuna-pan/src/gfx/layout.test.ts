import { describe, expect, it } from 'vitest';
import { RIM } from '../art/scene';
import { RADIUS } from '../game/balance';
import { SHAPES } from '../game/board';
import { layoutOf, NO_INSETS, toBoard, toScreen } from './layout';
import type { Insets, Viewport } from './layout';

const NOTCH: Insets = { top: 47, right: 0, bottom: 34, left: 0 };
const NOTCH_SIDE: Insets = { top: 0, right: 59, bottom: 21, left: 59 };

const SCREENS: readonly (readonly [string, Viewport, 'tall' | 'wide', Insets])[] = [
  ['iPhone 縦', { width: 390, height: 664 }, 'tall', NO_INSETS],
  ['iPhone 縦・ホーム画面から', { width: 390, height: 844 }, 'tall', NOTCH],
  ['小さなスマホ 縦', { width: 320, height: 500 }, 'tall', NO_INSETS],
  ['iPhone 横・アドレス欄つき', { width: 844, height: 306 }, 'wide', NO_INSETS],
  ['iPhone 横・全画面', { width: 844, height: 390 }, 'wide', NOTCH_SIDE],
  ['小さい Android 横', { width: 640, height: 280 }, 'wide', NO_INSETS],
  ['iPad 縦', { width: 820, height: 1106 }, 'tall', NO_INSETS],
  ['iPad 横', { width: 1180, height: 770 }, 'wide', NO_INSETS],
  ['PC', { width: 1280, height: 720 }, 'wide', NO_INSETS],
  ['大きなモニター', { width: 2560, height: 1300 }, 'wide', NO_INSETS],
];

describe.each(SCREENS)('%s', (_name, viewport, shape, insets) => {
  const layout = layoutOf(viewport, insets);

  it('画面の向きに合ったかごになり、はみ出さない', () => {
    expect(layout.shape).toBe(shape);
    const { width, height } = SHAPES[shape];
    const [low, high] = [toScreen(layout, { x: -width / 2 - RIM, y: -RIM }), toScreen(layout, { x: width / 2 + RIM, y: height })];
    expect(low.x).toBeGreaterThanOrEqual(insets.left);
    expect(high.x).toBeLessThanOrEqual(viewport.width - insets.right);
    expect(low.y).toBeLessThanOrEqual(viewport.height - insets.bottom);
    // いつもの山のてっぺんは、上の屋根に隠れない
    expect(high.y).toBeGreaterThanOrEqual(layout.frame.top);
  });

  it('パンは、指で触れる大きさがある', () => {
    expect(layout.scale * RADIUS.min * 2).toBeGreaterThan(38);
  });

  it('スキルのボタンを置く場所が残っている', () => {
    const free = shape === 'tall' ? viewport.height - insets.bottom - (layout.frame.top + layout.frame.height) : layout.frame.left - insets.left;
    expect(free).toBeGreaterThanOrEqual(shape === 'tall' ? 80 : 90);
  });
});

describe('位置の変換', () => {
  it('盤面 → 画面 → 盤面 で元に戻る。盤面は上が正', () => {
    const layout = layoutOf({ width: 844, height: 390 });
    const p = toBoard(layout, toScreen(layout, { x: 1.5, y: 3.2 }));
    expect([p.x, p.y]).toEqual([expect.closeTo(1.5), expect.closeTo(3.2)]);
    expect(toScreen(layout, { x: 0, y: 1 }).y).toBeLessThan(toScreen(layout, { x: 0, y: 0 }).y);
  });
});
