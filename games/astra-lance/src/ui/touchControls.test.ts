// @vitest-environment happy-dom
/** スマホ用の操作部品のテスト。 */
import { beforeEach, describe, expect, it } from 'vitest';
import { InputManager } from '../core/input';
import { computeViewport } from '../core/viewport';
import { h } from './dom';
import { TouchControls } from './touchControls';

describe('TouchControls', () => {
  let root: HTMLElement;
  let input: InputManager;
  let controls: TouchControls;

  beforeEach(() => {
    root = h('div');
    input = new InputManager();
    controls = new TouchControls(root, input.touch, () => computeViewport(844, 390, true));
    controls.setVisible(true);
  });

  /**
   * 指の動きを再現する。
   * @param selector 触る場所
   * @param type 動きの種類
   * @param x 横位置
   * @param y 縦位置
   */
  const touch = (selector: string, type: string, x = 0, y = 0): void => {
    const event = new PointerEvent(type, { pointerId: 1, clientX: x, clientY: y, pointerType: 'touch', bubbles: true });
    root.querySelector(selector)!.dispatchEvent(event);
  };

  it('左側をなぞると、その向きに動く', () => {
    touch('.stick-zone', 'pointerdown', 100, 200);
    touch('.stick-zone', 'pointermove', 160, 200);
    const frame = input.update();
    expect(frame.scheme).toBe('touch');
    expect(frame.steerX).toBeGreaterThan(0.9);
    touch('.stick-zone', 'pointerup', 160, 200);
    expect(input.update().steerX).toBe(0);
  });

  it('ボタンは押している間だけ効き、回避は 1 度だけ伝わる', () => {
    touch('.missile', 'pointerdown');
    expect(input.update().missile).toBe(true);
    touch('.missile', 'pointerup');
    expect(input.update().missile).toBe(false);
    touch('.roll', 'pointerdown');
    expect(input.update().roll).not.toBe(0);
    expect(input.update().roll).toBe(0);
  });

  it('隠したときは、押したままのボタンが離される', () => {
    touch('.boost', 'pointerdown');
    touch('.stick-zone', 'pointerdown', 100, 200);
    controls.setVisible(false);
    expect(input.touch).toMatchObject({ boost: false, active: false });
  });

  it('捉えた数をミサイルのボタンに出す', () => {
    controls.setMissiles(3, 5);
    const button = root.querySelector<HTMLElement>('.missile')!;
    expect(button.dataset.locks).toBe('3');
    controls.setMissiles(0, 0);
    expect(button.classList.contains('empty')).toBe(true);
  });
});
