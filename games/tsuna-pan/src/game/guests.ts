/** お客さん。遊んでいる間にやってきて、ほしいパンを注文する。 */
import { GUEST } from './balance';
import type { BreadKind } from './breads';

/** お客さんの種類。パンの動物とは重ならないようにする。 */
export type GuestId = 'risu' | 'hari' | 'buta' | 'kaeru' | 'tanuki' | 'zou';

/** お客さん。 */
export interface Guest {
  readonly name: string;
  /** 注文がそろったときの、お礼の言葉。 */
  readonly thanks: string;
}

/** すべてのお客さん。 */
export const GUESTS: Readonly<Record<GuestId, Guest>> = {
  risu: { name: 'りす', thanks: 'やきたてだ！' },
  hari: { name: 'はりねずみ', thanks: 'ありがとう！' },
  buta: { name: 'ぶた', thanks: 'おいしそう！' },
  kaeru: { name: 'かえる', thanks: 'ケロケロ！' },
  tanuki: { name: 'たぬき', thanks: 'まってました！' },
  zou: { name: 'ぞう', thanks: 'パオーン！' },
};

/** 来る順番を決めるための一覧。 */
export const GUEST_IDS = Object.keys(GUESTS) as readonly GuestId[];

/** 今来ているお客さんと、その注文。 */
export interface Visit {
  readonly guest: GuestId;
  /** ほしいパン。 */
  readonly kind: BreadKind;
  /** ほしい数。 */
  readonly goal: number;
  /** もう渡した数。 */
  served: number;
  /** 待ってくれる残り時間。 */
  left: number;
}

/** 注文の数。1 回の遊びの中で、喜んでもらった人が増えるほど多くなる。 */
export function goalAfter(guests: number): number {
  return Math.min(GUEST.most, GUEST.goal + guests * 2);
}

/** 注文がそろったときの、コインと点。こちらもだんだん増える。 */
export function thanksAfter(guests: number): { readonly coins: number; readonly points: number } {
  return { coins: Math.min(20, 8 + guests * 2), points: Math.min(12_000, 2000 + guests * 1000) };
}
