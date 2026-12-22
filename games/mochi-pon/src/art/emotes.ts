/** 気持ちを表す、頭の上の小さなふきだし。1 メートルを 100 目盛りとして描く。 */
import { INK } from './svg';
import type { Art } from './svg';

/** ふきだしの種類。 */
export type EmoteKind =
  /** はっとした。 */
  | 'alert'
  /** なになに？ */
  | 'question'
  /** ごきげん。 */
  | 'note'
  /** うとうと。 */
  | 'sleep'
  /** ひやひや。 */
  | 'sweat'
  /** うれしい。 */
  | 'heart';

/** すべての種類。 */
export const EMOTE_KINDS: readonly EmoteKind[] = ['alert', 'question', 'note', 'sleep', 'sweat', 'heart'];

/** 下にしっぽのついた、丸いふきだし。しっぽの先が原点。 */
const BUBBLE = `<path d="M0 -112C34 -112 54 -92 54 -66C54 -42 37 -24 14 -20L0 0L-14 -20C-37 -24 -54 -42 -54 -66C-54 -92 -34 -112 0 -112Z" fill="#fff" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`;

const SYMBOLS: Readonly<Record<EmoteKind, string>> = {
  alert: '<path d="M0 -94V-62" stroke="#f0525f" stroke-width="15" stroke-linecap="round"/><circle cy="-41" r="8.5" fill="#f0525f"/>',
  question: '<path d="M-15 -80C-14 -99 18 -99 17 -78C16 -65 0 -66 0 -54" fill="none" stroke="#4aa6e0" stroke-width="12" stroke-linecap="round"/><circle cy="-37" r="7.5" fill="#4aa6e0"/>',
  note: '<path d="M-4 -46V-92L20 -84V-68" fill="none" stroke="#ff7fa0" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="-14" cy="-44" rx="13" ry="10" fill="#ff7fa0" transform="rotate(-18 -14 -44)"/>',
  sleep: '<g fill="none" stroke="#7d6fd0" stroke-linecap="round" stroke-linejoin="round"><path d="M-30 -92H-4L-30 -62H-4" stroke-width="9"/><path d="M10 -64H28L10 -42H28" stroke-width="7.5"/></g>',
  sweat: '<path d="M-10 -96Q8 -70 -10 -60Q-28 -70 -10 -96Z" fill="#8fd8f8" stroke="#3f9ccb" stroke-width="5" stroke-linejoin="round"/><path d="M18 -74Q32 -52 18 -44Q4 -52 18 -74Z" fill="#8fd8f8" stroke="#3f9ccb" stroke-width="5" stroke-linejoin="round"/>',
  heart: '<path d="M0 -38C-44 -66 -34 -98 -14 -95Q-3 -93 0 -82Q3 -93 14 -95C34 -98 44 -66 0 -38Z" fill="#ff7f9c"/><path d="M-20 -80q3 -6 9 -6" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
};

/** ふきだしの絵。 */
export function emoteArt(kind: EmoteKind): Art {
  return { body: `${BUBBLE}${SYMBOLS[kind]}`, box: { x: -60, y: -118, w: 120, h: 122 }, unit: 100 };
}
