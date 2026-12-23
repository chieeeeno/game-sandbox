/** ゲームの中で起きたこと。絵・音・振動は、これを受け取って動く。 */
import type { Vec } from '../core/math';
import type { BombKind, Piece } from './board';
import type { BreadKind, SkillId } from './breads';
import type { GuestId, Visit } from './guests';

/** 何によって消えたか。 */
export type Source = 'chain' | 'bomb' | 'skill';

/** 消えたパン。もう盤面にはいないので、必要なことを写しておく。 */
export interface Popped extends Vec {
  readonly id: number;
  readonly kind: BreadKind;
  readonly r: number;
  readonly big: boolean;
}

/** 起きたこと。 */
export type GameEvent =
  /** 「スタート！」 */
  | { readonly type: 'start' }
  /** 落ちてきたパンが着地した。 */
  | { readonly type: 'land'; readonly strength: number; readonly x: number }
  /** 指でつないだ。count は、大きなパンを何こぶんかに数えた数。 */
  | { readonly type: 'link'; readonly count: number; readonly piece: Piece }
  /** 1 つ戻した。 */
  | { readonly type: 'unlink'; readonly count: number }
  /** 数が足りずに指を離した。 */
  | { readonly type: 'refuse' }
  /** パンが 1 つ消えた。index は、まとめて消えた中の何番目か。 */
  | { readonly type: 'pop'; readonly piece: Popped; readonly index: number; readonly source: Source }
  /** まとめて消し終わった。 */
  | { readonly type: 'cleared'; readonly count: number; readonly points: number; readonly coins: number; readonly combo: number; readonly x: number; readonly y: number; readonly source: Source; readonly fever: boolean }
  /** ボムができた。 */
  | { readonly type: 'bomb'; readonly bomb: BombKind; readonly x: number; readonly y: number }
  /** ボムがはじけた。 */
  | { readonly type: 'blast'; readonly id: number; readonly bomb: BombKind; readonly x: number; readonly y: number; readonly radius: number }
  /** 時間が増えた。 */
  | { readonly type: 'extra'; readonly seconds: number; readonly x: number; readonly y: number }
  /** ボムからコインが出た。 */
  | { readonly type: 'coins'; readonly count: number; readonly x: number; readonly y: number }
  | { readonly type: 'fever' }
  | { readonly type: 'feverEnd' }
  /** スキルが使えるようになった。 */
  | { readonly type: 'ready' }
  /** スキルの絵が出た。この間、時間は止まっている。 */
  | { readonly type: 'cutIn'; readonly lead: BreadKind; readonly skill: SkillId }
  /** スキルが始まった。path は、演出が通る道。 */
  | { readonly type: 'skill'; readonly skill: SkillId; readonly lead: BreadKind; readonly path: readonly Vec[]; readonly targets: readonly Vec[] }
  /** パンが、自分のパンに変わった。 */
  | { readonly type: 'convert'; readonly piece: Piece }
  /** パンが大きくなった。 */
  | { readonly type: 'grow'; readonly piece: Piece }
  | { readonly type: 'freeze'; readonly seconds: number }
  | { readonly type: 'mix'; readonly seconds: number }
  /** かごをゆすった。auto は、つなげる所がなくて自動でゆすったとき。 */
  | { readonly type: 'shake'; readonly auto: boolean }
  /** しばらく手が止まっているので、つなげる所を教える。 */
  | { readonly type: 'hint'; readonly pieces: readonly Piece[] }
  /** お客さんが来た。 */
  | { readonly type: 'guest'; readonly visit: Visit }
  /** ほしいパンが消えて、お客さんに届く。count は、大きなパンを何こぶんかに数えた数。 */
  | { readonly type: 'serve'; readonly kind: BreadKind; readonly count: number; readonly x: number; readonly y: number }
  /** 注文がそろって、お礼をもらった。gift は、あとから落ちてくるボム。 */
  | { readonly type: 'thanks'; readonly guest: GuestId; readonly coins: number; readonly points: number; readonly gift: BombKind }
  /** 待ちきれずに帰った。 */
  | { readonly type: 'goodbye'; readonly guest: GuestId }
  /** 残り 10 秒からの、1 秒ごとの合図。 */
  | { readonly type: 'tick'; readonly left: number }
  | { readonly type: 'timeUp' }
  | { readonly type: 'over' };
