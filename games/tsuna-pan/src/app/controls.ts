/** 指とマウスとキーボードの受け付け。 */
import { distance } from '../core/math';
import type { Vec } from '../core/math';

/** 操作の届け先。位置は盤面の単位。 */
export interface ControlTarget {
  readonly press: (p: Vec) => void;
  readonly move: (p: Vec) => void;
  readonly release: () => void;
  readonly cancel: () => void;
  readonly skill: () => void;
  readonly shake: () => void;
}

/** すばやくなぞったときに、間のパンを飛ばさないための細かさ（盤面の単位）。 */
const STRIDE = 0.28;

/** 前の位置から今の位置までを、細かく区切った点。今の位置は必ず入る。 */
export function between(from: Vec, to: Vec, stride = STRIDE): Vec[] {
  const steps = Math.max(1, Math.ceil(distance(from, to) / stride));
  return Array.from({ length: steps }, (_, i) => {
    const t = (i + 1) / steps;
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
  });
}

/** 操作を受け付け、ゲームに伝える。 */
export class Controls {
  private pointer: { id: number; last: Vec } | null = null;
  private readonly abort = new AbortController();

  /**
   * @param surface なぞる操作を受け付ける場所
   * @param target 操作の届け先
   * @param locate 画面の位置を、盤面の位置に直す
   */
  constructor(private readonly surface: HTMLElement, private readonly target: ControlTarget, private readonly locate: (p: Vec) => Vec) {
    const { signal } = this.abort;
    surface.addEventListener('pointerdown', (event) => this.onDown(event), { signal });
    surface.addEventListener('pointermove', (event) => this.onMove(event), { signal });
    surface.addEventListener('pointerup', (event) => this.onUp(event), { signal });
    surface.addEventListener('pointercancel', (event) => this.onLost(event), { signal });
    window.addEventListener('keydown', (event) => this.onKey(event), { signal });
  }

  /** 受け付けをやめる。 */
  dispose(): void {
    this.abort.abort();
  }

  /** 途中のなぞりを取り消す。 */
  cancel(): void {
    if (this.pointer) this.target.cancel();
    this.pointer = null;
  }

  private onDown(event: PointerEvent): void {
    // 2 本目の指や右クリックは無視する
    if (this.pointer || event.button !== 0) return;
    event.preventDefault();
    const p = this.locate({ x: event.clientX, y: event.clientY });
    this.pointer = { id: event.pointerId, last: p };
    // 指が画面の外へ出ても、放すまで追いかける
    this.surface.setPointerCapture?.(event.pointerId);
    this.target.press(p);
  }

  private onMove(event: PointerEvent): void {
    if (event.pointerId !== this.pointer?.id) return;
    // ブラウザは、速く動かした指の位置をまとめて届けることがある
    const events = event.getCoalescedEvents?.() ?? [];
    for (const { clientX, clientY } of events.length > 0 ? events : [event]) {
      const p = this.locate({ x: clientX, y: clientY });
      for (const spot of between(this.pointer.last, p)) this.target.move(spot);
      this.pointer.last = p;
    }
  }

  private onUp(event: PointerEvent): void {
    if (event.pointerId !== this.pointer?.id) return;
    this.pointer = null;
    this.target.release();
  }

  private onLost(event: PointerEvent): void {
    if (event.pointerId !== this.pointer?.id) return;
    this.pointer = null;
    this.target.cancel();
  }

  private onKey(event: KeyboardEvent): void {
    // 小窓のボタンを選んでいるときは、キーボードでそのボタンを押せるようにする
    if (event.repeat || (event.target instanceof Element && event.target.closest('.overlay'))) return;
    if (event.code === 'Space') {
      event.preventDefault();
      this.target.skill();
    }
    if (event.code === 'KeyS') this.target.shake();
  }
}
