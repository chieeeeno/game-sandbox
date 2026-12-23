// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Vec } from '../core/math';
import { between, Controls } from './controls';

describe('なぞりの細かさ', () => {
  it('すばやく動かしても、間を細かく区切って伝える。今の位置は必ず入る', () => {
    const spots = between({ x: 0, y: 0 }, { x: 3, y: 4 }, 0.5);
    expect(spots).toHaveLength(10);
    expect(spots.at(-1)).toEqual({ x: 3, y: 4 });
    expect(between({ x: 1, y: 1 }, { x: 1, y: 1 })).toEqual([{ x: 1, y: 1 }]);
  });
});

describe('Controls', () => {
  const target = { press: vi.fn(), move: vi.fn(), release: vi.fn(), cancel: vi.fn(), skill: vi.fn(), shake: vi.fn() };
  let surface: HTMLElement;
  let controls: Controls;
  const send = (type: string, x: number, y: number, more: PointerEventInit = {}): void => void surface.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, button: 0, bubbles: true, ...more }));
  const key = (code: string, from: EventTarget = window, more: KeyboardEventInit = {}): void => void from.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, ...more }));

  beforeEach(() => {
    vi.clearAllMocks();
    surface = document.createElement('div');
    document.body.replaceChildren(surface);
    // 10 ピクセルを 1 単位とみなす
    controls = new Controls(surface, target, (p: Vec) => ({ x: p.x / 10, y: p.y / 10 }));
  });
  afterEach(() => controls.dispose());

  it('押す・なぞる・離すを、盤面の位置で伝える', () => {
    send('pointerdown', 100, 50);
    send('pointermove', 120, 50);
    send('pointerup', 120, 50);
    expect(target.press).toHaveBeenCalledWith({ x: 10, y: 5 });
    expect(target.move.mock.calls.length).toBeGreaterThan(3);
    expect(target.move).toHaveBeenLastCalledWith({ x: 12, y: 5 });
    expect(target.release).toHaveBeenCalledOnce();
  });

  it('2 本目の指と右クリックは無視する', () => {
    send('pointerdown', 0, 0, { button: 2 });
    expect(target.press).not.toHaveBeenCalled();
    send('pointerdown', 0, 0);
    send('pointerdown', 50, 50, { pointerId: 2 });
    send('pointermove', 60, 60, { pointerId: 2 });
    send('pointerup', 60, 60, { pointerId: 2 });
    expect(target.press).toHaveBeenCalledOnce();
    expect(target.move).not.toHaveBeenCalled();
    expect(target.release).not.toHaveBeenCalled();
  });

  it('途中で取り上げられたら、消さずにやめる', () => {
    send('pointerdown', 0, 0);
    send('pointercancel', 0, 0);
    expect(target.cancel).toHaveBeenCalledOnce();
    expect(target.release).not.toHaveBeenCalled();
    controls.cancel();
    expect(target.cancel).toHaveBeenCalledOnce();
  });

  it('キーボードでスキルとゆするが使える。小窓のボタンを選んでいるときは邪魔しない', () => {
    key('Space');
    key('KeyS');
    key('Space', window, { repeat: true });
    expect([target.skill.mock.calls.length, target.shake.mock.calls.length]).toEqual([1, 1]);
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    const inner = document.createElement('button');
    overlay.append(inner);
    document.body.append(overlay);
    key('Space', inner);
    expect(target.skill).toHaveBeenCalledOnce();
  });
});
