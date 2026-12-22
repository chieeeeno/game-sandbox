/** 相手役の「まめだぬき」。やられると、ぽんっと葉っぱに戻る。 */

/** まめだぬきの種類。 */
export type TanukiKind =
  /** ちいさいまめだぬき。 */
  | 'chibi'
  /** ふつうのまめだぬき。 */
  | 'mame'
  /** 笠をかぶった、少しがんじょうなたぬき。 */
  | 'kasa'
  /** かぶとをかぶった、かなりがんじょうなたぬき。 */
  | 'kabuto'
  /** 親分。 */
  | 'oyabun'
  /** 浮き輪をつけた、よくはずむたぬき。 */
  | 'ukiwa'
  /** 親分のおかみさん。 */
  | 'okami';

/** まめだぬきの性質。 */
export interface TanukiSpec {
  /** 名前。 */
  readonly name: string;
  /** 半径。 */
  readonly radius: number;
  /** 耐久力。 */
  readonly hp: number;
  /** これ以下の衝撃は平気。 */
  readonly armor: number;
  /** 倒したときの得点。 */
  readonly points: number;
  /** はずみやすさ。省略すると、ほとんどはずまない。 */
  readonly bounce?: number;
}

/** まめだぬきの一覧。 */
export const TANUKI: Readonly<Record<TanukiKind, TanukiSpec>> = {
  chibi: { name: 'ちびぽん', radius: 0.42, hp: 1.6, armor: 0.9, points: 3000 },
  mame: { name: 'まめぽん', radius: 0.55, hp: 3, armor: 1.1, points: 5000 },
  kasa: { name: 'かさぽん', radius: 0.62, hp: 6, armor: 1.4, points: 7000 },
  kabuto: { name: 'かぶとぽん', radius: 0.65, hp: 12, armor: 2.2, points: 9000 },
  oyabun: { name: 'おやぶん', radius: 1.05, hp: 30, armor: 3, points: 20000 },
  ukiwa: { name: 'うきわぽん', radius: 0.64, hp: 7, armor: 2, points: 7000, bounce: 0.5 },
  okami: { name: 'おかみさん', radius: 1.05, hp: 34, armor: 3, points: 25000 },
};

/** 1 平方メートルあたりの重さ。 */
export const TANUKI_DENSITY = 0.75;
