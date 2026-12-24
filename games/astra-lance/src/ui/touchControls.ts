/** スマホ用の操作部品。左側をなぞると自機が動き、右側のボタンで攻撃や回避をする。 */
import { VirtualStick } from '../core/input';
import type { TouchState } from '../core/input';
import { clamp } from '../core/math';
import { toStagePoint } from '../core/viewport';
import type { Viewport } from '../core/viewport';
import { h } from './dom';

/** ボタンの名前。 */
type ButtonName = 'fire' | 'missile' | 'boost' | 'brake' | 'roll';

/** ボタンに出す文字。 */
const LABELS: Readonly<Record<ButtonName, string>> = {
  missile: 'ミサイル',
  fire: '機銃',
  roll: '回避',
  boost: '加速',
  brake: '減速',
};

/** スマホ用の操作部品。 */
export class TouchControls {
  /** スティック。 */
  private readonly stick = new VirtualStick(60);
  /** スティックを受け付ける範囲。 */
  private readonly zone = h('div', { class: 'stick-zone' });
  /** スティックの台座。 */
  private readonly base = h('div', { class: 'stick' }, h('i'));
  /** ミサイルのボタン。 */
  private readonly missile: HTMLButtonElement;

  /**
   * @param root 部品を置く場所
   * @param state 操作の状態の書き込み先
   * @param view 画面の大きさと向きを返す関数
   */
  constructor(
    private readonly root: HTMLElement,
    private readonly state: TouchState,
    private readonly view: () => Viewport,
  ) {
    root.append(this.zone, this.base);
    this.bindStick();
    const buttons = (Object.keys(LABELS) as ButtonName[]).map((name) => this.createButton(name));
    this.missile = buttons[0] as HTMLButtonElement;
    root.append(...buttons);
  }

  /** スティックの動きを受け取る。 */
  private bindStick(): void {
    const { zone, stick, state } = this;
    const apply = (): void => {
      state.active = stick.pointerId !== null;
      state.x = stick.x;
      state.y = stick.y;
      this.drawStick();
    };
    zone.addEventListener('pointerdown', (event) => {
      if (stick.pointerId !== null) return;
      event.preventDefault();
      const point = toStagePoint(event.clientX, event.clientY, this.view());
      // 画面の大きさに合わせて、親指が無理なく届く長さにする
      stick.radius = clamp(this.view().height * 0.15, 44, 84);
      stick.begin(event.pointerId, point.x, point.y);
      zone.setPointerCapture?.(event.pointerId);
      apply();
    });
    zone.addEventListener('pointermove', (event) => {
      const point = toStagePoint(event.clientX, event.clientY, this.view());
      stick.move(event.pointerId, point.x, point.y);
      if (event.pointerId === stick.pointerId) apply();
    });
    const release = (event: PointerEvent): void => {
      stick.end(event.pointerId);
      apply();
    };
    zone.addEventListener('pointerup', release);
    zone.addEventListener('pointercancel', release);
  }

  /** スティックの絵を、触っている場所に合わせる。 */
  private drawStick(): void {
    const { base, stick } = this;
    const active = stick.pointerId !== null;
    base.classList.toggle('on', active);
    if (!active) {
      base.removeAttribute('style');
      return;
    }
    base.style.left = `${stick.originX}px`;
    base.style.top = `${stick.originY}px`;
    base.style.bottom = 'auto';
    base.style.setProperty('--r', `${stick.radius}px`);
    base.style.setProperty('--x', `${stick.x * stick.radius}px`);
    base.style.setProperty('--y', `${-stick.y * stick.radius}px`);
  }

  /**
   * ボタンを 1 つ作る。
   * @param name ボタンの名前
   * @returns ボタン
   */
  private createButton(name: ButtonName): HTMLButtonElement {
    const button = h('button', { class: `pad ${name}`, type: 'button', tabindex: '-1' }, h('span', {}, LABELS[name]));
    const press = (down: boolean): void => {
      button.classList.toggle('down', down);
      // 回避は押した瞬間だけ伝え、ほかは押している間ずっと伝える
      if (name === 'roll') this.state.roll = down || this.state.roll;
      else this.state[name] = down;
    };
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      button.setPointerCapture?.(event.pointerId);
      press(true);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      button.addEventListener(type, () => press(false));
    }
    button.addEventListener('contextmenu', (event) => event.preventDefault());
    return button;
  }

  /**
   * 表示と非表示を切り替える。隠すときは、押したままのボタンを離したことにする。
   * @param visible 表示するか
   */
  setVisible(visible: boolean): void {
    if (this.root.classList.contains('on') === visible) return;
    this.root.classList.toggle('on', visible);
    if (visible) return;
    if (this.stick.pointerId !== null) this.stick.end(this.stick.pointerId);
    this.drawStick();
    for (const button of this.root.querySelectorAll('.down')) button.classList.remove('down');
    Object.assign(this.state, { active: false, x: 0, y: 0, fire: false, missile: false, boost: false, brake: false, roll: false });
  }

  /**
   * ミサイルのボタンに、捉えた数を出す。
   * @param locks 捉えている数
   * @param ready 撃てる数
   */
  setMissiles(locks: number, ready: number): void {
    const label = locks > 0 ? String(locks) : '';
    if (this.missile.dataset.locks !== label) this.missile.dataset.locks = label;
    this.missile.classList.toggle('empty', ready === 0);
  }
}
