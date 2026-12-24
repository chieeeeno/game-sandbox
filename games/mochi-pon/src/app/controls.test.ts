// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { length } from '../core/math';
import { MAX_PULL } from '../game/balance';
import { Controls, dragToPull, fullPullPixels } from './controls';

describe('引く長さの換算', () => {
  it('大きな画面では、もちうさがマウスにぴったりついてくる', () => {
    expect(fullPullPixels({ width: 1920, height: 1080 }, 80)).toBe(MAX_PULL * 80);
  });

  it('小さな画面でも、いっぱいまで引くのに 90px 以上使える', () => {
    for (const viewport of [{ width: 390, height: 750 }, { width: 667, height: 300 }]) {
      expect(fullPullPixels(viewport, 16)).toBeGreaterThanOrEqual(90);
    }
  });

  it('左下へ引くと、左下への引きになる', () => {
    const pull = dragToPull({ x: -50, y: 50 }, 100);
    expect(pull.x).toBeCloseTo(-MAX_PULL / 2);
    expect(pull.y).toBeCloseTo(-MAX_PULL / 2);
    expect(length(dragToPull({ x: -900, y: 900 }, 100))).toBeCloseTo(MAX_PULL);
  });
});

describe('Controls', () => {
  let surface: HTMLElement;
  let controls: Controls;
  let aimable: boolean;
  const target = { canAim: () => aimable, onAimStart: vi.fn(), onAim: vi.fn(), onRelease: vi.fn(), onCancel: vi.fn(), onTap: vi.fn() };

  const pointer = (type: string, x: number, y: number, id = 1, button = 0): void => {
    surface.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: id, button, bubbles: true, cancelable: true }));
  };
  const key = (type: string, code: string): KeyboardEvent => {
    const event = new KeyboardEvent(type, { code, cancelable: true });
    window.dispatchEvent(event);
    return event;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    aimable = true;
    surface = document.createElement('div');
    controls = new Controls(surface, target, () => ({ viewport: { width: 1000, height: 500 }, scale: 50 }));
  });
  afterEach(() => controls.dispose());

  it('どこから引き始めても、動かした量だけで狙いが決まる', () => {
    pointer('pointerdown', 700, 300);
    pointer('pointermove', 625, 300);
    pointer('pointerup', 625, 300);
    expect(target.onAimStart).toHaveBeenCalledOnce();
    expect(target.onAim.mock.lastCall![0].x).toBeCloseTo((-75 / fullPullPixels({ width: 1000, height: 500 }, 50)) * MAX_PULL);
    expect(target.onRelease).toHaveBeenCalledOnce();
    expect(target.onTap).not.toHaveBeenCalled();
  });

  it('小窓のボタンを選んでいるときの Space は、そのボタンを押すのに使える', () => {
    aimable = false;
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    const button = document.createElement('button');
    overlay.append(button);
    document.body.replaceChildren(overlay);
    const event = new KeyboardEvent('keydown', { code: 'Space', bubbles: true, cancelable: true });
    button.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(target.onTap).not.toHaveBeenCalled();
  });

  it('2 本目の指や右クリックでは、狙いが乱れない', () => {
    pointer('pointerdown', 100, 100, 1);
    pointer('pointerdown', 300, 300, 2);
    pointer('pointermove', 500, 500, 2);
    pointer('pointerup', 500, 500, 2);
    expect(target.onAimStart).toHaveBeenCalledOnce();
    expect(target.onAim).not.toHaveBeenCalled();
    expect(target.onRelease).not.toHaveBeenCalled();
    pointer('pointerup', 100, 100, 1);
    pointer('pointerdown', 100, 100, 1, 2);
    expect(target.onAimStart).toHaveBeenCalledOnce();
  });

  it('狙えないとき（飛んでいるとき）に押すと、技の合図になる', () => {
    aimable = false;
    pointer('pointerdown', 10, 10);
    pointer('pointerup', 10, 10);
    key('keydown', 'Space');
    expect(target.onTap).toHaveBeenCalledTimes(2);
    expect(target.onRelease).not.toHaveBeenCalled();
  });

  it('電話の着信などで指の動きが途切れたら、飛ばさずに取り消す', () => {
    pointer('pointerdown', 100, 100);
    pointer('pointermove', 50, 120);
    pointer('pointercancel', 50, 120);
    expect(target.onCancel).toHaveBeenCalledOnce();
    expect(target.onRelease).not.toHaveBeenCalled();
  });

  it('矢印キーで狙い、スペースキーで飛ばせる', () => {
    expect(key('keydown', 'ArrowUp').defaultPrevented).toBe(true);
    controls.update(0.1);
    const first = target.onAim.mock.lastCall![0];
    controls.update(0.5);
    const second = target.onAim.mock.lastCall![0];
    expect(second.y).toBeLessThan(first.y);
    key('keyup', 'ArrowUp');
    controls.update(0.5);
    expect(target.onAim.mock.lastCall![0]).toEqual(second);
    key('keydown', 'Space');
    expect(target.onRelease).toHaveBeenCalledOnce();
  });

  it('一時停止したら、途中の引きを取り消す', () => {
    pointer('pointerdown', 100, 100);
    controls.cancel();
    pointer('pointerup', 50, 100);
    expect(target.onCancel).toHaveBeenCalledOnce();
    expect(target.onRelease).not.toHaveBeenCalled();
  });

  it('片づけたあとは何も受け付けない', () => {
    controls.dispose();
    pointer('pointerdown', 100, 100);
    key('keydown', 'ArrowUp');
    expect(target.onAimStart).not.toHaveBeenCalled();
  });
});
