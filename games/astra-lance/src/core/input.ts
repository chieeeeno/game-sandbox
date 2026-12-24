/**
 * キーボード・マウス・タッチ・ゲームパッドの入力を、1 つの操作内容にまとめる。
 *
 * どの機器で遊んでいるかは、最後に触られたものから自動で判断する。
 */
import { clamp } from './math';
import { toNormalized, toStagePoint } from './viewport';
import type { Viewport } from './viewport';

/** 操作に使っている機器。 */
export type ControlScheme = 'keyboard' | 'mouse' | 'touch' | 'gamepad';

/** 1 フレーム分の操作内容。 */
export interface ControlFrame {
  /** 左右の操作（左が -1、右が 1）。 */
  steerX: number;
  /** 上下の操作（下が -1、上が 1）。 */
  steerY: number;
  /** 機銃を撃っているか。 */
  fire: boolean;
  /** ミサイルのボタンを押しているか。 */
  missile: boolean;
  /** 加速しているか。 */
  boost: boolean;
  /** 減速しているか。 */
  brake: boolean;
  /** このフレームで回避行動を始めるか。左が -1、右が 1、しないなら 0。 */
  roll: -1 | 0 | 1;
  /** このフレームで一時停止が押されたか。 */
  pause: boolean;
  /** 使っている機器。 */
  scheme: ControlScheme;
  /** マウスの横位置（左端が -1、右端が 1）。 */
  pointerX: number;
  /** マウスの縦位置（下端が -1、上端が 1）。 */
  pointerY: number;
}

/** タッチ画面の操作部品が書き込む状態。 */
export interface TouchState {
  /** スティックを触っているか。 */
  active: boolean;
  /** スティックの左右（-1〜1）。 */
  x: number;
  /** スティックの上下（-1〜1、上が正）。 */
  y: number;
  /** 機銃ボタン。 */
  fire: boolean;
  /** ミサイルボタン。 */
  missile: boolean;
  /** 加速ボタン。 */
  boost: boolean;
  /** 減速ボタン。 */
  brake: boolean;
  /** 回避ボタンが押されたか。読み取ると消える。 */
  roll: boolean;
}

/**
 * 何も操作していない状態を作る。
 * @returns 操作内容
 */
export function createControlFrame(): ControlFrame {
  return {
    steerX: 0,
    steerY: 0,
    fire: false,
    missile: false,
    boost: false,
    brake: false,
    roll: 0,
    pause: false,
    scheme: 'keyboard',
    pointerX: 0,
    pointerY: 0,
  };
}

/**
 * スティックの遊びを取り除き、小さな動きほど細かく効くようにする。
 * @param value 元の値（-1〜1）
 * @param deadZone 無視する幅
 * @param exponent 大きいほど中央付近がゆるやかになる
 * @returns 調整した値（-1〜1）
 */
export function shapeAxis(value: number, deadZone: number, exponent: number): number {
  const magnitude = Math.abs(value);
  if (magnitude <= deadZone) return 0;
  const normalized = clamp((magnitude - deadZone) / (1 - deadZone), 0, 1);
  return Math.sign(value) * normalized ** exponent;
}

/** 触った場所を中心にする仮想スティック。 */
export class VirtualStick {
  /** 触っている指の番号。触っていなければ null。 */
  pointerId: number | null = null;
  /** スティックの中心の X。 */
  originX = 0;
  /** スティックの中心の Y。 */
  originY = 0;
  /** 左右の値（-1〜1）。 */
  x = 0;
  /** 上下の値（-1〜1、上が正）。 */
  y = 0;

  /**
   * @param radius 端まで倒したとみなす距離（ピクセル）
   */
  constructor(public radius: number) {}

  /**
   * 指を置く。
   * @param pointerId 指の番号
   * @param x 画面上の X
   * @param y 画面上の Y
   */
  begin(pointerId: number, x: number, y: number): void {
    this.pointerId = pointerId;
    this.originX = x;
    this.originY = y;
    this.x = 0;
    this.y = 0;
  }

  /**
   * 指を動かす。半径より外へ出たら中心も付いていくので、すぐに切り返せる。
   * @param pointerId 指の番号
   * @param x 画面上の X
   * @param y 画面上の Y
   */
  move(pointerId: number, x: number, y: number): void {
    if (pointerId !== this.pointerId) return;
    let dx = x - this.originX;
    let dy = y - this.originY;
    const distance = Math.hypot(dx, dy);
    if (distance > this.radius) {
      const excess = (distance - this.radius) / distance;
      this.originX += dx * excess;
      this.originY += dy * excess;
      dx = x - this.originX;
      dy = y - this.originY;
    }
    this.x = clamp(dx / this.radius, -1, 1);
    this.y = clamp(-dy / this.radius, -1, 1);
  }

  /**
   * 指を離す。
   * @param pointerId 指の番号
   */
  end(pointerId: number): void {
    if (pointerId !== this.pointerId) return;
    this.pointerId = null;
    this.x = 0;
    this.y = 0;
  }
}

/** 同じ方向の素早い 2 回押しを見つける。 */
export class DoubleTap {
  /** 前回押された方向。 */
  private lastDirection = 0;
  /** 前回押された時刻（ミリ秒）。 */
  private lastTime = Number.NEGATIVE_INFINITY;

  /**
   * @param windowMs 2 回押しとみなす間隔（ミリ秒）
   */
  constructor(private readonly windowMs = 260) {}

  /**
   * 1 回押されたことを記録する。
   * @param direction 押された方向
   * @param now 現在の時刻（ミリ秒）
   * @returns 2 回押しが成立したか
   */
  tap(direction: -1 | 1, now: number): boolean {
    const hit = direction === this.lastDirection && now - this.lastTime <= this.windowMs;
    this.lastDirection = hit ? 0 : direction;
    this.lastTime = now;
    return hit;
  }
}

/** キーの割り当て。 */
export const KEY_BINDINGS = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  fire: ['Space', 'KeyJ', 'KeyZ'],
  missile: ['KeyK', 'KeyX', 'KeyF'],
  boost: ['ShiftLeft', 'ShiftRight'],
  brake: ['KeyC', 'KeyV', 'KeyL'],
  rollLeft: ['KeyQ'],
  rollRight: ['KeyE'],
  pause: ['Escape', 'KeyP'],
} as const satisfies Record<string, readonly string[]>;

/** ブラウザ標準の動作（スクロールなど）を止めるキー。 */
const PREVENTED_KEYS = new Set<string>(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

/** すべての入力をまとめる。 */
export class InputManager {
  /** タッチ画面の部品が書き込む状態。 */
  readonly touch: TouchState = {
    active: false,
    x: 0,
    y: 0,
    fire: false,
    missile: false,
    boost: false,
    brake: false,
    roll: false,
  };
  /** 上下を逆にするか。 */
  invertY = false;
  /** 押されているキー。 */
  private readonly keys = new Set<string>();
  /** 前回の更新から押されたキー。 */
  private readonly pressed = new Set<string>();
  /** 左右キーの 2 回押し。 */
  private readonly doubleTap = new DoubleTap();
  /** 2 回押しで要求された回避の向き。 */
  private tappedRoll: -1 | 0 | 1 = 0;
  /** マウスの状態。 */
  private readonly mouse = { x: 0, y: 0, left: false, right: false, travel: 0 };
  /** 前回の更新でのゲームパッドのボタン。 */
  private padButtons: boolean[] = [];
  /** 最後に使われた機器。 */
  private scheme: ControlScheme = 'keyboard';
  /** 前回の更新での左右の向き。回避の向きを決めるために使う。 */
  private lastSteer: -1 | 1 = 1;
  /** 使い回す操作内容。 */
  private readonly frame = createControlFrame();

  /**
   * 指定したキーのどれかが押されているかを調べる。
   * @param codes キーの一覧
   * @returns 押されているか
   */
  private held(codes: readonly string[]): boolean {
    return codes.some((code) => this.keys.has(code));
  }

  /**
   * 指定したキーのどれかが、前回の更新から押されたかを調べる。
   * @param codes キーの一覧
   * @returns 押されたか
   */
  private justPressed(codes: readonly string[]): boolean {
    return codes.some((code) => this.pressed.has(code));
  }

  /**
   * ブラウザの入力を受け取り始める。
   * @param surface マウス操作を受け取る要素
   * @param view 現在の画面の大きさと向きを返す関数
   */
  attach(surface: HTMLElement, view: () => Viewport): void {
    window.addEventListener('keydown', (event) => {
      if (event.metaKey || event.altKey) return;
      if (PREVENTED_KEYS.has(event.code)) event.preventDefault();
      if (!event.repeat) this.keyDown(event.code, event.timeStamp);
    });
    window.addEventListener('keyup', (event) => this.keyUp(event.code));
    window.addEventListener('blur', () => this.releaseAll());
    surface.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const point = toStagePoint(event.clientX, event.clientY, view());
      const normalized = toNormalized(point.x, point.y, view());
      this.mouseMove(normalized.x, normalized.y);
    });
    const setButton = (event: PointerEvent | MouseEvent, down: boolean): void => {
      if ('pointerType' in event && event.pointerType !== 'mouse') return;
      if (event.button === 0) this.mouseButton('left', down);
      if (event.button === 2) this.mouseButton('right', down);
    };
    // 片方のボタンを押したまま、もう片方を押しても拾えるよう mouse 系のイベントを使う
    surface.addEventListener('mousedown', (event) => {
      event.preventDefault();
      setButton(event, true);
    });
    window.addEventListener('mouseup', (event) => setButton(event, false));
    surface.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /**
   * キーが押されたことを記録する。
   * @param code キーの名前
   * @param now 現在の時刻（ミリ秒）
   */
  keyDown(code: string, now: number): void {
    this.keys.add(code);
    this.pressed.add(code);
    const left = (KEY_BINDINGS.left as readonly string[]).includes(code);
    const right = (KEY_BINDINGS.right as readonly string[]).includes(code);
    if (left || right) {
      const direction = left ? -1 : 1;
      if (this.doubleTap.tap(direction, now)) this.tappedRoll = direction;
    }
    const steering = [...KEY_BINDINGS.left, ...KEY_BINDINGS.right, ...KEY_BINDINGS.up, ...KEY_BINDINGS.down];
    if ((steering as string[]).includes(code)) {
      this.scheme = 'keyboard';
      this.mouse.travel = 0;
    }
  }

  /**
   * キーが離されたことを記録する。
   * @param code キーの名前
   */
  keyUp(code: string): void {
    this.keys.delete(code);
  }

  /**
   * マウスが動いたことを記録する。
   * @param x 横位置（-1〜1）
   * @param y 縦位置（-1〜1、上が正）
   */
  mouseMove(x: number, y: number): void {
    this.mouse.travel += Math.hypot(x - this.mouse.x, y - this.mouse.y);
    this.mouse.x = x;
    this.mouse.y = y;
    // わずかな揺れでは切り替えない
    if (this.mouse.travel > 0.05) this.scheme = 'mouse';
  }

  /**
   * マウスのボタンの状態を記録する。
   * @param button 左右どちらか
   * @param down 押されたか
   */
  mouseButton(button: 'left' | 'right', down: boolean): void {
    this.mouse[button] = down;
    if (down) this.scheme = 'mouse';
  }

  /**
   * まだ何も操作されていないときに使う機器を決める。スマホで始めるときに呼ぶ。
   * @param scheme 機器
   */
  prefer(scheme: ControlScheme): void {
    this.scheme = scheme;
  }

  /** すべてのキーとボタンを離したことにする。 */
  releaseAll(): void {
    this.keys.clear();
    this.pressed.clear();
    this.mouse.left = false;
    this.mouse.right = false;
    this.tappedRoll = 0;
    Object.assign(this.touch, {
      active: false,
      x: 0,
      y: 0,
      fire: false,
      missile: false,
      boost: false,
      brake: false,
      roll: false,
    });
  }

  /**
   * 現在の入力を 1 フレーム分の操作内容にまとめる。
   * @param pads 接続中のゲームパッド
   * @returns 操作内容（次の更新で上書きされる）
   */
  update(pads: readonly (Gamepad | null)[] = []): ControlFrame {
    const frame = this.frame;
    const touch = this.touch;
    const pad = pads.find((p) => p?.connected && p.axes.length >= 2) ?? null;
    const button = (index: number): boolean => pad?.buttons[index]?.pressed ?? false;
    const padX = pad ? shapeAxis(pad.axes[0] ?? 0, 0.15, 1.4) : 0;
    const padY = pad ? shapeAxis(-(pad.axes[1] ?? 0), 0.15, 1.4) : 0;
    const padPressed = (index: number): boolean => button(index) && !(this.padButtons[index] ?? false);

    if (touch.active || touch.fire || touch.missile || touch.boost || touch.brake || touch.roll) this.scheme = 'touch';
    if (padX !== 0 || padY !== 0 || pad?.buttons.some((b) => b.pressed)) this.scheme = 'gamepad';

    const keyX = Number(this.held(KEY_BINDINGS.right)) - Number(this.held(KEY_BINDINGS.left));
    const keyY = Number(this.held(KEY_BINDINGS.up)) - Number(this.held(KEY_BINDINGS.down));
    let x = 0;
    let y = 0;
    if (this.scheme === 'keyboard') {
      // 斜めに押しても速くならないようにする
      const length = Math.max(1, Math.hypot(keyX, keyY));
      x = keyX / length;
      y = keyY / length;
    } else if (this.scheme === 'touch') {
      x = shapeAxis(touch.x, 0.08, 1.35);
      y = shapeAxis(touch.y, 0.08, 1.35);
    } else if (this.scheme === 'gamepad') {
      x = padX;
      y = padY;
    }
    const flip = this.invertY && this.scheme !== 'mouse' ? -1 : 1;
    frame.steerX = x;
    frame.steerY = y * flip;
    if (Math.abs(x) > 0.2) this.lastSteer = x < 0 ? -1 : 1;

    frame.scheme = this.scheme;
    frame.pointerX = this.mouse.x;
    frame.pointerY = this.mouse.y;
    frame.fire = this.held(KEY_BINDINGS.fire) || this.mouse.left || touch.fire || button(0) || button(7);
    frame.missile = this.held(KEY_BINDINGS.missile) || this.mouse.right || touch.missile || button(2) || button(6);
    frame.boost = this.held(KEY_BINDINGS.boost) || touch.boost || button(5);
    frame.brake = this.held(KEY_BINDINGS.brake) || touch.brake || button(4);
    frame.pause = this.justPressed(KEY_BINDINGS.pause) || padPressed(9);

    let roll: -1 | 0 | 1 = this.tappedRoll;
    if (this.justPressed(KEY_BINDINGS.rollLeft)) roll = -1;
    if (this.justPressed(KEY_BINDINGS.rollRight)) roll = 1;
    if (touch.roll || padPressed(1) || padPressed(3)) roll = this.lastSteer;
    frame.roll = roll;

    this.tappedRoll = 0;
    this.pressed.clear();
    touch.roll = false;
    this.padButtons = pad ? pad.buttons.map((b) => b.pressed) : [];
    return frame;
  }
}
