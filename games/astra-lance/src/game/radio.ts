/** 仲間との無線。順番に表示し、大事な連絡は割り込ませる。 */

/** 話し手。 */
export type Speaker = 'iris' | 'sena' | 'gald' | 'nyx' | 'system';

/** 話し手の表示名と色。 */
export const SPEAKERS: Readonly<Record<Speaker, { readonly name: string; readonly role: string; readonly color: string }>> = {
  iris: { name: 'イリス', role: '母艦アルゴー 管制', color: '#8fd8ff' },
  sena: { name: 'セナ', role: 'ランス2', color: '#ffb36b' },
  gald: { name: 'ガルド', role: 'ランス3', color: '#a7e08a' },
  nyx: { name: 'ニュクス', role: '無人艦隊 中枢', color: '#ff5c6e' },
  system: { name: '機体', role: 'アストラ・ランス', color: '#e8eef2' },
};

/** 無線の 1 行。 */
export interface RadioLine {
  /** 話し手。 */
  readonly from: Speaker;
  /** 内容。 */
  readonly text: string;
}

/**
 * 読むのに必要な時間を、文字数から決める。
 * @param text 内容
 * @returns 表示する時間（秒）
 */
export function readingTime(text: string): number {
  return Math.min(6.5, 1.5 + text.length * 0.095);
}

/** 無線の順番待ちを管理する。 */
export class RadioQueue {
  /** 現在表示している行。なければ null。 */
  current: RadioLine | null = null;
  /** 順番待ちの行。 */
  private readonly waiting: RadioLine[] = [];
  /** 現在の行を表示し始めてからの時間（秒）。 */
  private elapsed = 0;
  /** 次の行を出すまでの間（秒）。 */
  private pause = 0;

  /** 表示が始まってからの時間（秒）。 */
  get age(): number {
    return this.elapsed;
  }

  /**
   * 行を順番待ちに加える。
   * @param lines 加える行
   */
  push(...lines: readonly RadioLine[]): void {
    this.waiting.push(...lines);
    // 古い連絡がたまって遅れないよう、多すぎる分は捨てる
    if (this.waiting.length > 6) this.waiting.splice(0, this.waiting.length - 6);
  }

  /**
   * 待っている行を捨てて、すぐに表示する。
   * @param lines 表示する行
   */
  interrupt(...lines: readonly RadioLine[]): void {
    this.waiting.length = 0;
    this.current = null;
    this.pause = 0;
    this.waiting.push(...lines);
  }

  /** すべて消す。 */
  clear(): void {
    this.waiting.length = 0;
    this.current = null;
    this.pause = 0;
  }

  /**
   * 時間を進める。
   * @param dt 経過秒数
   * @returns この更新で新しく表示し始めた行。なければ null
   */
  update(dt: number): RadioLine | null {
    if (this.current) {
      this.elapsed += dt;
      if (this.elapsed < readingTime(this.current.text)) return null;
      this.current = null;
      this.pause = 0.25;
      return null;
    }
    this.pause -= dt;
    if (this.pause > 0) return null;
    const next = this.waiting.shift();
    if (!next) return null;
    this.current = next;
    this.elapsed = 0;
    return next;
  }
}
