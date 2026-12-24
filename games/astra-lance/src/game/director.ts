/** ステージの進行係。自機がどこまで進んだかに応じて、決められた出来事を起こす。 */
import type { RadioLine } from './radio';
import type { Formation, PatternName } from './patterns';
import type { EnemyKind } from './enemySpecs';

/** 敵の一団の指定。 */
export interface WaveSpec {
  /** 敵の種類。 */
  readonly kind: EnemyKind;
  /** 機数。 */
  readonly count: number;
  /** 飛び方。 */
  readonly pattern: PatternName;
  /** 並び方。 */
  readonly formation: Formation;
  /** 左右の位置。 */
  readonly x?: number;
  /** 上下の位置。 */
  readonly y?: number;
  /** 前方の距離。 */
  readonly z?: number;
  /** 留まる時間（秒）。 */
  readonly hold?: number;
  /** 左右のどちらから入るか。 */
  readonly side?: 1 | -1;
  /** 間隔。 */
  readonly spacing?: number;
}

/** 品物の種類。 */
export type PickupKind = 'repair' | 'power' | 'missile';

/** ステージの途中で起こる出来事。 */
export type StageEvent =
  /** 敵の一団が現れる。 */
  | { readonly at: number; readonly type: 'wave'; readonly wave: WaveSpec }
  /** その場に固定された敵が置かれる。前方 ahead の位置に現れる。 */
  | {
      readonly at: number;
      readonly type: 'place';
      readonly kind: EnemyKind;
      readonly ahead: number;
      readonly x: number;
      readonly y: number;
      /** 取り付ける面の向き（ラジアン、0 で上向き）。 */
      readonly roll?: number;
    }
  /** 無線が入る。 */
  | { readonly at: number; readonly type: 'radio'; readonly lines: readonly RadioLine[] }
  /** 操作の説明を出す。 */
  | { readonly at: number; readonly type: 'hint'; readonly hint: 'move' | 'fire' | 'missile' | 'roll' | 'boost' }
  /** 背景に合図を送る。 */
  | { readonly at: number; readonly type: 'cue'; readonly cue: string }
  /** 品物が置かれる。 */
  | { readonly at: number; readonly type: 'pickup'; readonly kind: PickupKind; readonly x: number; readonly y: number }
  /** 進む速さを変える。 */
  | { readonly at: number; readonly type: 'speed'; readonly factor: number }
  /** ここまで来れば、やり直しはここから始まる。 */
  | { readonly at: number; readonly type: 'checkpoint' }
  /** ボスが現れる。 */
  | { readonly at: number; readonly type: 'boss' };

/** ステージの進行係。 */
export class Director {
  /** 起こる順に並べた出来事。 */
  private readonly events: readonly StageEvent[];
  /** 次に起こる出来事の番号。 */
  private next = 0;

  /**
   * @param events 出来事の一覧（順番はそろっていなくてよい）
   */
  constructor(events: readonly StageEvent[]) {
    this.events = [...events].sort((a, b) => a.at - b.at);
  }

  /** まだ起きていない出来事の数。 */
  get remaining(): number {
    return this.events.length - this.next;
  }

  /**
   * 進んだ距離に応じて、起こる出来事を取り出す。
   * @param distance 自機が進んだ距離
   * @returns 今回起こる出来事
   */
  advance(distance: number): StageEvent[] {
    const fired: StageEvent[] = [];
    while (this.next < this.events.length && (this.events[this.next] as StageEvent).at <= distance) {
      fired.push(this.events[this.next] as StageEvent);
      this.next++;
    }
    return fired;
  }

  /**
   * 途中から始める。それより前の出来事は起こらない。
   * @param distance 始める距離
   */
  seek(distance: number): void {
    this.next = this.events.findIndex((event) => event.at >= distance);
    if (this.next < 0) this.next = this.events.length;
  }

  /**
   * 指定した距離までに有効になっている速さを返す。途中から始めるときに使う。
   * @param distance 距離
   * @returns 速さの倍率
   */
  speedAt(distance: number): number {
    let factor = 1;
    for (const event of this.events) {
      if (event.at > distance) break;
      if (event.type === 'speed') factor = event.factor;
    }
    return factor;
  }
}
