/** パンごとの色。消えたときのパンくずや、スキルの演出に使う。 */
import type { BreadKind } from '../game/breads';

/** 2 色ずつ。1 つめがおもな色。 */
export const BREAD_COLORS: Readonly<Record<BreadKind, readonly [number, number]>> = {
  tsuna: [0xffc063, 0xfff0c0],
  moka: [0xb97a4c, 0x6b3c28],
  piyo: [0xffe063, 0xfffbe0],
  miru: [0xffc4d2, 0xffffff],
  kame: [0xc4e294, 0xf0dd7c],
  berry: [0x8193ea, 0xffffff],
  panta: [0xffffff, 0x52433e],
  hot: [0xf5c781, 0xe8412f],
  kon: [0xf5a13c, 0xfff6e2],
  korone: [0xe3d6fb, 0xf7c981],
  leo: [0xffd673, 0xe08a34],
  wani: [0x7ad8c6, 0xeda24a],
};

/** 紙ふぶきの色。 */
export const CONFETTI: readonly number[] = [0xff8fa8, 0xffd13d, 0x8fd45f, 0x63c7ef, 0xb28cf0, 0xffffff];

/** 2 つの色の間。t は 0〜1。 */
export function blend(a: number, b: number, t: number): number {
  const mix = (shift: number): number => Math.round(((a >> shift) & 255) + (((b >> shift) & 255) - ((a >> shift) & 255)) * t) << shift;
  return mix(16) | mix(8) | mix(0);
}
