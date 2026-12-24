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
  | 'okami'
  /** 枝からぶら下がった、みのむしのまねをするたぬき。 */
  | 'mino'
  /** きのこの笠をかぶった、はずむたぬき。 */
  | 'kinoko'
  /** 白い布をかぶって、宙に浮いているたぬき。 */
  | 'obake'
  /** からかさおばけに化けた、たけやぶの主。 */
  | 'karakasa'
  /** 魚の着ぐるみを着たたぬき。 */
  | 'sakana'
  /** りゅうぐうの乙姫。 */
  | 'otohime'
  /** 湯おけに入った、がんじょうなたぬき。 */
  | 'oke'
  /** 火山の赤鬼。 */
  | 'oni'
  /** 小さな雲に乗った、かみなりのたぬき。 */
  | 'raijin'
  /** 風をあやつる天狗。 */
  | 'tengu'
  /** 宇宙服を着て、ふわふわ浮いているたぬき。 */
  | 'uchu'
  /** たぬきたちの大王。 */
  | 'daio';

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
  /** 宙に浮いているか。何かが当たると、びっくりして落ちる。 */
  readonly floats?: boolean;
  /** ボスか。いるステージでは、曲が変わる。 */
  readonly boss?: boolean;
}

/** まめだぬきの一覧。 */
export const TANUKI: Readonly<Record<TanukiKind, TanukiSpec>> = {
  chibi: { name: 'ちびぽん', radius: 0.42, hp: 1.6, armor: 0.9, points: 3000 },
  mame: { name: 'まめぽん', radius: 0.55, hp: 3, armor: 1.1, points: 5000 },
  kasa: { name: 'かさぽん', radius: 0.62, hp: 6, armor: 1.4, points: 7000 },
  kabuto: { name: 'かぶとぽん', radius: 0.65, hp: 12, armor: 2.2, points: 9000 },
  oyabun: { name: 'おやぶん', radius: 1.05, hp: 30, armor: 3, points: 20000, boss: true },
  ukiwa: { name: 'うきわぽん', radius: 0.64, hp: 7, armor: 2, points: 7000, bounce: 0.5 },
  okami: { name: 'おかみさん', radius: 1.05, hp: 34, armor: 3, points: 25000, boss: true },
  mino: { name: 'みのむしぽん', radius: 0.5, hp: 3, armor: 1.1, points: 5000 },
  kinoko: { name: 'きのこぽん', radius: 0.62, hp: 6, armor: 1.5, points: 7000, bounce: 0.35 },
  obake: { name: 'おばけぽん', radius: 0.55, hp: 3, armor: 0.9, points: 6000, floats: true },
  karakasa: { name: 'からかさ おばけ', radius: 1, hp: 28, armor: 2.6, points: 20000, boss: true },
  sakana: { name: 'さかなぽん', radius: 0.58, hp: 3.8, armor: 1.2, points: 6000 },
  otohime: { name: 'おとひめさま', radius: 1.05, hp: 34, armor: 3, points: 25000, boss: true },
  oke: { name: 'おけぽん', radius: 0.66, hp: 11, armor: 2.2, points: 8000 },
  oni: { name: 'あかおに', radius: 1.1, hp: 40, armor: 3.2, points: 25000, boss: true },
  raijin: { name: 'かみなりぽん', radius: 0.6, hp: 5, armor: 1.3, points: 7000, floats: true },
  tengu: { name: 'てんぐ', radius: 1.05, hp: 32, armor: 3, points: 25000, boss: true },
  uchu: { name: 'うちゅうぽん', radius: 0.62, hp: 8, armor: 1.8, points: 8000, floats: true },
  daio: { name: 'だいおう', radius: 1.3, hp: 60, armor: 3.5, points: 50000, boss: true },
};

/** 1 平方メートルあたりの重さ。 */
export const TANUKI_DENSITY = 0.75;
