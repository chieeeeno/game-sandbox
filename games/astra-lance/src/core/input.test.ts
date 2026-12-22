/** 入力のまとめ役のテスト。 */
import { describe, expect, it } from 'vitest';
import { DoubleTap, InputManager, shapeAxis, VirtualStick } from './input';

/**
 * ゲームパッドの代わりを作る。
 * @param axes スティックの値
 * @param pressed 押されているボタンの番号
 * @returns ゲームパッドとして使える値
 */
function fakePad(axes: number[], pressed: number[] = []): Gamepad {
  const buttons = Array.from({ length: 16 }, (_, i) => ({
    pressed: pressed.includes(i),
    touched: false,
    value: pressed.includes(i) ? 1 : 0,
  }));
  return { connected: true, axes, buttons } as unknown as Gamepad;
}

describe('shapeAxis', () => {
  it('遊びの範囲は 0、端は 1 になり、符号を保つ', () => {
    expect(shapeAxis(0.05, 0.1, 1.5)).toBe(0);
    expect(shapeAxis(1, 0.1, 1.5)).toBe(1);
    expect(shapeAxis(-1, 0.1, 1.5)).toBe(-1);
    expect(shapeAxis(0.5, 0.1, 2)).toBeLessThan(0.5);
  });
});

describe('VirtualStick', () => {
  it('触った場所を中心に、倒した量を返す', () => {
    const stick = new VirtualStick(50);
    stick.begin(1, 100, 200);
    stick.move(1, 125, 175);
    expect(stick.x).toBeCloseTo(0.5);
    expect(stick.y).toBeCloseTo(0.5);
  });

  it('半径の外まで動かすと中心が付いてきて、すぐ切り返せる', () => {
    const stick = new VirtualStick(50);
    stick.begin(1, 0, 0);
    stick.move(1, 200, 0);
    expect(stick.x).toBeCloseTo(1);
    expect(stick.originX).toBeCloseTo(150);
    stick.move(1, 100, 0);
    expect(stick.x).toBeCloseTo(-1);
  });

  it('別の指の動きは無視し、離すと 0 に戻る', () => {
    const stick = new VirtualStick(50);
    stick.begin(1, 0, 0);
    stick.move(2, 50, 0);
    expect(stick.x).toBe(0);
    stick.move(1, 50, 0);
    stick.end(1);
    expect(stick.x).toBe(0);
    expect(stick.pointerId).toBeNull();
  });
});

describe('DoubleTap', () => {
  it('同じ方向を素早く 2 回押したときだけ成立する', () => {
    const tap = new DoubleTap(250);
    expect(tap.tap(1, 0)).toBe(false);
    expect(tap.tap(1, 200)).toBe(true);
    expect(tap.tap(1, 300)).toBe(false);
    expect(tap.tap(-1, 350)).toBe(false);
    expect(tap.tap(-1, 900)).toBe(false);
  });
});

describe('InputManager', () => {
  it('キーボードの斜め入力は長さ 1 に収まる', () => {
    const input = new InputManager();
    input.keyDown('KeyD', 0);
    input.keyDown('KeyW', 0);
    const frame = input.update();
    expect(frame.scheme).toBe('keyboard');
    expect(Math.hypot(frame.steerX, frame.steerY)).toBeCloseTo(1);
    expect(frame.steerX).toBeGreaterThan(0);
    expect(frame.steerY).toBeGreaterThan(0);
  });

  it('左右の 2 回押しで一度だけ回避する', () => {
    const input = new InputManager();
    input.keyDown('ArrowLeft', 0);
    input.keyUp('ArrowLeft');
    input.keyDown('ArrowLeft', 120);
    expect(input.update().roll).toBe(-1);
    expect(input.update().roll).toBe(0);
  });

  it('一時停止は押した瞬間だけ反応する', () => {
    const input = new InputManager();
    input.keyDown('Escape', 0);
    expect(input.update().pause).toBe(true);
    expect(input.update().pause).toBe(false);
  });

  it('マウスを動かすとマウス操作に切り替わり、キーで戻る', () => {
    const input = new InputManager();
    input.mouseMove(0.01, 0);
    expect(input.update().scheme).toBe('keyboard');
    input.mouseMove(0.4, 0.2);
    const frame = input.update();
    expect(frame.scheme).toBe('mouse');
    expect(frame.pointerX).toBeCloseTo(0.4);
    input.keyDown('KeyA', 0);
    expect(input.update().scheme).toBe('keyboard');
  });

  it('左右のマウスボタンを同時に使える', () => {
    const input = new InputManager();
    input.mouseButton('left', true);
    input.mouseButton('right', true);
    expect(input.update()).toMatchObject({ fire: true, missile: true });
    input.mouseButton('right', false);
    expect(input.update()).toMatchObject({ fire: true, missile: false });
  });

  it('タッチの回避ボタンは直前に動いていた向きに回る', () => {
    const input = new InputManager();
    Object.assign(input.touch, { active: true, x: -0.9, y: 0 });
    expect(input.update().steerX).toBeLessThan(-0.5);
    input.touch.roll = true;
    expect(input.update().roll).toBe(-1);
    expect(input.update().roll).toBe(0);
  });

  it('ゲームパッドで操作でき、ボタンの押しっぱなしは一度だけ数える', () => {
    const input = new InputManager();
    const frame = input.update([fakePad([1, -1], [7, 9])]);
    expect(frame.scheme).toBe('gamepad');
    expect(frame.steerX).toBe(1);
    expect(frame.steerY).toBe(1);
    expect(frame.fire).toBe(true);
    expect(frame.pause).toBe(true);
    expect(input.update([fakePad([1, -1], [7, 9])]).pause).toBe(false);
  });

  it('始めに使う機器を指定でき、別の機器を触れば切り替わる', () => {
    const input = new InputManager();
    input.prefer('touch');
    expect(input.update().scheme).toBe('touch');
    input.keyDown('KeyW', 0);
    expect(input.update().scheme).toBe('keyboard');
  });

  it('上下反転はマウス以外に効く', () => {
    const input = new InputManager();
    input.invertY = true;
    input.keyDown('ArrowUp', 0);
    expect(input.update().steerY).toBe(-1);
  });

  it('画面から離れたらすべて離した状態になる', () => {
    const input = new InputManager();
    input.keyDown('Space', 0);
    input.mouseButton('left', true);
    input.touch.missile = true;
    input.releaseAll();
    expect(input.update()).toMatchObject({ fire: false, missile: false });
  });
});
