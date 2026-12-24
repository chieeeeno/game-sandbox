/**
 * 操作の受け付け。マウス・指・キーボードのどれでも同じように遊べるようにする。
 *
 * もちうさを直接つかまなくても、画面のどこからでも引っぱれる。
 * 小さな画面でも指でもちうさが隠れず、細かく狙える。
 */
import { clamp, limitLength } from '../core/math';
import type { Vec } from '../core/math';
import { MAX_PULL } from '../game/balance';
import { pullFrom } from '../game/sling';
import type { Viewport } from '../gfx/camera';

/** 操作の届け先。 */
export interface ControlTarget {
  /** 狙いをつけられる状態か。 */
  readonly canAim: () => boolean;
  /** 引き始めた。 */
  readonly onAimStart: () => void;
  /** 引きが変わった。 */
  readonly onAim: (pull: Vec) => void;
  /** 放した。 */
  readonly onRelease: () => void;
  /** 引くのをやめた。 */
  readonly onCancel: () => void;
  /** 飛んでいるときに押した。 */
  readonly onTap: () => void;
}

/**
 * いっぱいまで引くのに必要な、画面上の長さ。
 *
 * 大きな画面では、もちうさが指やマウスにぴったりついてくる。
 * 小さな画面ではそのままだと数ミリしか動かせないので、長めに引けるようにする。
 */
export function fullPullPixels(viewport: Viewport, scale: number): number {
  return Math.max(MAX_PULL * scale, clamp(Math.min(viewport.width, viewport.height) * 0.32, 90, 150));
}

/** 指を動かした量から引きを求める。画面は下が正、世界は上が正。 */
export function dragToPull(drag: Vec, fullPixels: number): Vec {
  const k = MAX_PULL / fullPixels;
  return limitLength({ x: drag.x * k, y: -drag.y * k }, MAX_PULL);
}

/** キーボードで狙うときの角度と強さ。 */
interface KeyAim {
  angle: number;
  power: number;
}

/** 操作を受け付け、ゲームに伝える。 */
export class Controls {
  private pointer: { id: number; start: Vec } | null = null;
  private keyAim: KeyAim | null = null;
  private readonly held = new Set<string>();
  private readonly abort = new AbortController();

  /**
   * @param surface 引っぱる操作を受け付ける場所
   * @param target 操作の届け先
   * @param screen 今の画面の大きさと、1 メートルのピクセル数
   */
  constructor(
    surface: HTMLElement,
    private readonly target: ControlTarget,
    private readonly screen: () => { viewport: Viewport; scale: number },
  ) {
    const { signal } = this.abort;
    surface.addEventListener('pointerdown', (e) => this.onDown(e, surface), { signal });
    surface.addEventListener('pointermove', (e) => this.onMove(e), { signal });
    surface.addEventListener('pointerup', (e) => this.onUp(e), { signal });
    surface.addEventListener('pointercancel', (e) => this.onLost(e), { signal });
    window.addEventListener('keydown', (e) => this.onKeyDown(e), { signal });
    window.addEventListener('keyup', (e) => this.held.delete(e.code), { signal });
    window.addEventListener('blur', () => this.held.clear(), { signal });
  }

  /** 受け付けをやめる。 */
  dispose(): void {
    this.abort.abort();
  }

  /** 途中の引きを取り消す。一時停止したときなどに使う。 */
  cancel(): void {
    if (this.pointer || this.keyAim) this.target.onCancel();
    this.pointer = null;
    this.keyAim = null;
    this.held.clear();
  }

  /** 押し続けている矢印キーに合わせて、狙いを少しずつ動かす。 */
  update(dt: number): void {
    if (!this.keyAim) return;
    if (!this.target.canAim()) {
      this.keyAim = null;
      return;
    }
    const axis = (plus: string, minus: string): number => Number(this.held.has(plus)) - Number(this.held.has(minus));
    const aim = this.keyAim;
    aim.angle = clamp(aim.angle + axis('ArrowUp', 'ArrowDown') * 0.55 * dt, -0.5, 1.5);
    aim.power = clamp(aim.power + axis('ArrowLeft', 'ArrowRight') * 0.6 * dt, 0.2, 1);
    this.target.onAim(pullFrom(aim.angle, aim.power));
  }

  private onDown(event: PointerEvent, surface: HTMLElement): void {
    // 2 本目の指や右クリックは無視する
    if (this.pointer || event.button !== 0) return;
    event.preventDefault();
    if (!this.target.canAim()) {
      this.target.onTap();
      return;
    }
    this.keyAim = null;
    this.pointer = { id: event.pointerId, start: { x: event.clientX, y: event.clientY } };
    // 指が画面の外へ出ても、放すまで追いかける
    surface.setPointerCapture?.(event.pointerId);
    this.target.onAimStart();
  }

  private onMove(event: PointerEvent): void {
    if (event.pointerId !== this.pointer?.id) return;
    const { viewport, scale } = this.screen();
    const drag = { x: event.clientX - this.pointer.start.x, y: event.clientY - this.pointer.start.y };
    this.target.onAim(dragToPull(drag, fullPullPixels(viewport, scale)));
  }

  private onUp(event: PointerEvent): void {
    if (event.pointerId !== this.pointer?.id) return;
    this.pointer = null;
    this.target.onRelease();
  }

  private onLost(event: PointerEvent): void {
    if (event.pointerId !== this.pointer?.id) return;
    this.pointer = null;
    this.target.onCancel();
  }

  private onKeyDown(event: KeyboardEvent): void {
    // 小窓のボタンを選んでいるときは、キーボードでそのボタンを押せるようにする
    if (event.target instanceof Element && event.target.closest('.overlay')) return;
    if (event.code.startsWith('Arrow')) {
      if (!this.target.canAim() || this.pointer) return;
      event.preventDefault();
      if (!this.keyAim) {
        this.keyAim = { angle: 0.35, power: 0.85 };
        this.target.onAimStart();
      }
      this.held.add(event.code);
      return;
    }
    if (event.code !== 'Space' || event.repeat) return;
    event.preventDefault();
    if (this.keyAim) {
      this.keyAim = null;
      this.held.clear();
      this.target.onRelease();
    } else if (!this.target.canAim()) {
      this.target.onTap();
    }
  }
}
