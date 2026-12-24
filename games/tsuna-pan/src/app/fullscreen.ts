/**
 * 画面を広く使う。ブラウザのアドレス欄などを隠して、ゲームだけを画面いっぱいに映す。
 *
 * - Android とパソコン … ボタンを押すだけで切り替わる
 * - iPhone と iPad … ページの側からは切り替えられないので、「ホーム画面に追加」を案内する
 */
import type { SaveStore } from '../core/storage';

/** 画面を広くする方法。もうアドレス欄が出ていないときや、方法がないときは none。 */
export type WideMeans = 'switch' | 'homeScreen' | 'none';

/** 方法を決めるのに要る、端末の様子。 */
export interface DeviceTraits {
  readonly userAgent: string;
  /** 同時に触れられる指の数。 */
  readonly touchPoints: number;
  /** ホーム画面などから、アプリとして開いているか。アドレス欄は初めから出ない。 */
  readonly installed: boolean;
  /** 全画面にする命令を使えるか。 */
  readonly switchable: boolean;
}

/** 端末の様子を調べる。 */
export function deviceTraits(): DeviceTraits {
  const shownAs = (mode: string): boolean => matchMedia(`(display-mode: ${mode})`).matches;
  return {
    userAgent: navigator.userAgent,
    touchPoints: navigator.maxTouchPoints,
    installed: (navigator as { readonly standalone?: boolean }).standalone === true || shownAs('standalone') || shownAs('fullscreen'),
    switchable: document.fullscreenEnabled === true,
  };
}

/** この端末で、画面を広くする方法。 */
export function wideMeans({ userAgent, touchPoints, installed, switchable }: DeviceTraits): WideMeans {
  if (installed) return 'none';
  // iPad は、パソコンと同じ名前を名乗る。全画面にする命令は使えるが、下へなぞると終わってしまう。
  // なぞって遊ぶこのゲームには向かないので、iPhone と同じように案内する
  if (/iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && touchPoints > 1)) return 'homeScreen';
  return switchable ? 'switch' : 'none';
}

/** LINE など、ほかのアプリの中で開いたページか。iPhone では、そこから「ホーム画面に追加」を選べない。 */
export function isInsideApp({ userAgent }: Pick<DeviceTraits, 'userAgent'>): boolean {
  return !userAgent.includes('Safari/');
}

/**
 * 全画面が終わるのと、ページが隠れたり戻ったりするのとが、これより近ければ、
 * 別のアプリへ移ったせいで終わったとみなす（ミリ秒）。どちらの知らせが先に届くかは、決まっていない。
 */
const LEAVING = 1000;

/**
 * 全画面への切り替え。
 *
 * 広い画面で遊んでいた人は、次に開いたときや、別のアプリから戻ったときも、また広い画面で遊べるようにする。
 * ブラウザは指やキーの操作の中でしか全画面にさせてくれないので、ゲームを進めるボタンを押したときに戻す。
 * 自分で全画面を終わらせた人を、勝手に戻すことはしない。
 */
export class FullScreen {
  /** 次に進むボタンを押したら、広い画面に戻すか。 */
  private pending = false;
  private wasActive = false;
  private endedAt = -Infinity;

  constructor(readonly means: WideMeans, private readonly save: Pick<SaveStore, 'data' | 'setFullscreen'>, private readonly onChange: (active: boolean) => void) {
    if (means !== 'switch') return;
    this.pending = save.data.fullscreen;
    document.addEventListener('fullscreenchange', () => this.changed());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.leave();
      else setTimeout(() => this.comeBack(), LEAVING);
    });
  }

  /** 今、広げているか。 */
  get active(): boolean {
    return Boolean(document.fullscreenElement);
  }

  /**
   * 広げているなら戻し、そうでなければ広げる。
   * @returns 切り替えられたか
   */
  async toggle(): Promise<boolean> {
    try {
      if (this.active) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      return true;
    } catch {
      return false;
    }
  }

  /** 広い画面で遊んでいた人なら、また広げる。指やキーの操作の中で呼ぶ。 */
  restore(): void {
    if (!this.pending) return;
    this.pending = false;
    if (!this.active) void this.toggle();
  }

  private changed(): void {
    const { active } = this;
    this.wasActive = active;
    if (active) this.pending = false;
    else this.endedAt = performance.now();
    // 別のアプリへ移ったせいで終わったのなら、覚えたことは変えない
    if (!this.pending) this.save.setFullscreen(active);
    this.onChange(active);
  }

  /** 別のアプリへ移った。Android では、このとき全画面も終わる。 */
  private leave(): void {
    if (!this.wasActive && performance.now() - this.endedAt > LEAVING) return;
    this.pending = true;
    this.save.setFullscreen(true);
  }

  /** 戻ってきて、もう落ち着いた。パソコンのように広いままなら、移ったことは忘れる。 */
  private comeBack(): void {
    if (this.active) this.pending = false;
  }
}
