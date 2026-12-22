/** キーボードとゲームパッドで画面の選択肢を移動する。 */

/** 選べる部品の条件。 */
const FOCUSABLE = 'button:not([disabled]), input';

/** 画面の選択肢の移動を受け持つ。 */
export class MenuNavigator {
  /** 前回のゲームパッドの状態。 */
  private pad = { up: false, down: false, left: false, right: false, ok: false, back: false };

  /**
   * @param root 画面を置く場所
   */
  constructor(private readonly root: HTMLElement) {}

  /** 今選べる部品の一覧。 */
  private get items(): HTMLElement[] {
    return [...this.root.querySelectorAll<HTMLElement>(FOCUSABLE)];
  }

  /**
   * 選択を前後に動かす。
   * @param step 動かす数（1 で次、-1 で前）
   */
  move(step: 1 | -1): void {
    const { items } = this;
    if (items.length === 0) return;
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next = index < 0 ? (step > 0 ? 0 : items.length - 1) : (index + step + items.length) % items.length;
    items[next]?.focus();
  }

  /** 最も目立つ選択肢。 */
  private get primary(): HTMLElement | undefined {
    return this.root.querySelector<HTMLElement>('button.primary:not([disabled])') ?? this.items[0];
  }

  /** 最も目立つ選択肢を選んだ状態にする。 */
  focusPrimary(): void {
    // ほかのページに埋め込まれているとき、触られる前に選ぼうとするとブラウザに止められる
    if (navigator.userActivation?.hasBeenActive === false) return;
    this.primary?.focus();
  }

  /**
   * キー操作を受け取る。
   * @param event キーの出来事
   * @returns 処理したか
   */
  handleKey(event: KeyboardEvent): boolean {
    if (['Enter', 'Space'].includes(event.code) && !this.items.includes(document.activeElement as HTMLElement)) {
      // まだ何も選んでいないときは、最も目立つ選択肢を押したことにする
      event.preventDefault();
      this.primary?.click();
      return true;
    }
    const slider = document.activeElement instanceof HTMLInputElement;
    if (['ArrowDown', 'KeyS'].includes(event.code)) this.move(1);
    else if (['ArrowUp', 'KeyW'].includes(event.code)) this.move(-1);
    else if (['ArrowRight', 'KeyD'].includes(event.code) && !slider) this.move(1);
    else if (['ArrowLeft', 'KeyA'].includes(event.code) && !slider) this.move(-1);
    else return false;
    event.preventDefault();
    return true;
  }

  /**
   * ゲームパッドの操作を受け取る。
   * @param pads 接続中のゲームパッド
   * @returns 戻るボタンが押されたか
   */
  poll(pads: readonly (Gamepad | null)[]): boolean {
    const pad = pads.find((p) => p?.connected);
    if (!pad) return false;
    const pressed = (index: number): boolean => pad.buttons[index]?.pressed ?? false;
    const now = {
      up: pressed(12) || (pad.axes[1] ?? 0) < -0.6,
      down: pressed(13) || (pad.axes[1] ?? 0) > 0.6,
      left: pressed(14) || (pad.axes[0] ?? 0) < -0.6,
      right: pressed(15) || (pad.axes[0] ?? 0) > 0.6,
      ok: pressed(0),
      back: pressed(1),
    };
    const before = this.pad;
    this.pad = now;
    if ((now.down && !before.down) || (now.right && !before.right)) this.move(1);
    if ((now.up && !before.up) || (now.left && !before.left)) this.move(-1);
    if (now.ok && !before.ok) (document.activeElement as HTMLElement | null)?.click();
    return now.back && !before.back;
  }
}
