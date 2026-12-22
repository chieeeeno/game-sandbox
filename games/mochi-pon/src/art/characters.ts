/** キャラクターの絵の組み立て方。部品に分けておき、耳を揺らしたり表情を変えたりする。 */
import type { Vec } from '../core/math';
import type { Art } from './svg';

/** 絵を描くときの半径。どのキャラクターも、体の半径を 100 目盛りとして描く。 */
export const BODY_RADIUS = 100;

/** もちうさの表情。 */
export type MochiFace =
  /** ふだん。 */
  | 'idle'
  /** まばたき。 */
  | 'blink'
  /** 引っぱられて、ふんばっている。 */
  | 'strain'
  /** わくわく飛んでいる。 */
  | 'fly'
  /** 技を出している。 */
  | 'power'
  /** ぶつかって痛い。 */
  | 'ouch'
  /** よろこんでいる。 */
  | 'happy';

/** まめだぬきの表情。 */
export type TanukiFace =
  /** ふだん。 */
  | 'idle'
  /** まばたき。 */
  | 'blink'
  /** もちうさが近づいてきて、あわてている。 */
  | 'scared'
  /** 傷だらけ。 */
  | 'hurt'
  /** 外れたので笑っている。 */
  | 'laugh';

/** もちうさの部品。 */
export interface MochiRig {
  /** 奥に描く、左右の耳。原点は付け根。 */
  readonly ears: { readonly left: Art; readonly right: Art };
  /** 耳の付け根の位置。原点は体の中心。 */
  readonly earAt: { readonly left: Vec; readonly right: Vec };
  /** 体と小物。 */
  readonly body: Art;
  /** 頭に乗せた物を外した体。帽子をかぶるときに使う。 */
  readonly bare: Art;
  /** 表情。 */
  readonly faces: Readonly<Record<MochiFace, Art>>;
}

/** まめだぬきの部品。 */
export interface TanukiRig {
  /** 奥に描くしっぽ。原点は付け根。 */
  readonly tail: Art;
  readonly tailAt: Vec;
  /** 体と、帽子以外の小物。 */
  readonly body: Art;
  /** 表情。 */
  readonly faces: Readonly<Record<TanukiFace, Art>>;
  /** 頭に乗せた葉っぱや笠。原点は体の中心。 */
  readonly hat: Art;
}
