/** 飛ばすキャラクター「もちうさ」。うさぎの形をしたおもち。 */
import type { MaterialId } from './materials';

/** もちうさの種類。 */
export type MochiKind = 'shiro' | 'sakura' | 'yomogi' | 'yaki' | 'anko' | 'kurumi' | 'kabo' | 'warabi' | 'mitarashi' | 'kashiwa';

/** 飛んでいるときに画面を押すと出る技。 */
export type Ability =
  /** 技なし。 */
  | 'none'
  /** 3 つに分かれる。 */
  | 'split'
  /** まっすぐ突っ込む。 */
  | 'dash'
  /** ふくらんではじける。 */
  | 'puff'
  /** 真下に落ちる。 */
  | 'stomp'
  /** くるっと回って、来た方へ戻る。 */
  | 'turn'
  /** 大きく、重くなる。 */
  | 'grow'
  /** もう一度はね上がる。 */
  | 'hop'
  /** まわりの物を引きよせる。 */
  | 'pull'
  /** 葉っぱを広げて、遠くまですべっていく。 */
  | 'glide';

/** 何かに当たったあとでも使える技。 */
export const LATE_ABILITIES: readonly Ability[] = ['puff', 'hop', 'pull'];

/** もちうさの性質。 */
export interface MochiSpec {
  /** 名前。 */
  readonly name: string;
  /** どんなおもちか。 */
  readonly title: string;
  /** 技の説明。 */
  readonly description: string;
  /** 半径。 */
  readonly radius: number;
  /** 1 平方メートルあたりの重さ。 */
  readonly density: number;
  /** はずみやすさ。 */
  readonly restitution: number;
  /** 技。 */
  readonly ability: Ability;
  /** 得意な素材ほど大きい、与える衝撃の倍率。書いていない物には 1 倍。 */
  readonly power: Readonly<Partial<Record<MaterialId | 'tanuki', number>>>;
}

/** もちうさの一覧。 */
export const MOCHI: Readonly<Record<MochiKind, MochiSpec>> = {
  shiro: {
    name: 'シロ',
    title: 'かがみもち',
    description: 'ぽよんと よく はずむ。まっすぐな がんばりやさん',
    radius: 0.5,
    density: 1.25,
    restitution: 0.42,
    ability: 'none',
    power: { wood: 1.1, ice: 1.2, stone: 0.9, sand: 1.2, straw: 1.2, coral: 1.1, tanuki: 1.2 },
  },
  sakura: {
    name: 'サクラ',
    title: 'さくらもち',
    description: 'とんでいるときに おすと 3つに わかれる。こおりが とくい',
    radius: 0.44,
    density: 1.25,
    restitution: 0.3,
    ability: 'split',
    power: { wood: 0.8, ice: 3, stone: 0.5, sand: 1.6, straw: 1.5, bamboo: 0.8, coral: 1.3, crystal: 1.7, tanuki: 1.4 },
  },
  yomogi: {
    name: 'ヨモギ',
    title: 'よもぎもち',
    description: 'とんでいるときに おすと まっすぐ つっこむ。きが とくい',
    radius: 0.46,
    density: 1.3,
    restitution: 0.18,
    ability: 'dash',
    power: { wood: 1.9, ice: 1.2, stone: 0.6, sand: 1.4, melon: 1.4, straw: 1.6, bamboo: 1.9, coral: 1.2, tanuki: 1.2 },
  },
  yaki: {
    name: 'ヤキ',
    title: 'やきもち',
    description: 'おすと ぷくーっと ふくらんで まわりを ふきとばす',
    radius: 0.5,
    density: 1.3,
    restitution: 0.15,
    ability: 'puff',
    power: { tanuki: 1.1 },
  },
  anko: {
    name: 'アンコ',
    title: 'あんころもち',
    description: 'おすと ましたに どすんと おちる。いしが とくい',
    radius: 0.6,
    density: 2.3,
    restitution: 0.05,
    ability: 'stomp',
    power: { wood: 1.1, ice: 1.3, stone: 2.1, snow: 1.5, sand: 1.5, melon: 1.8, pumpkin: 1.8, coral: 1.5, crystal: 1.6, tanuki: 1.2 },
  },
  kurumi: {
    name: 'クルミ',
    title: 'くるみもち',
    description: 'わすれんぼう。おすと くるっと もどってきて うらから あたる',
    radius: 0.48,
    density: 1.35,
    restitution: 0.25,
    ability: 'turn',
    power: { wood: 1.2, ice: 1.2, stone: 0.7, sand: 2, melon: 1.2, straw: 1.4, bamboo: 1.2, coral: 1.2, tanuki: 1.7 },
  },
  kabo: {
    name: 'カボ',
    title: 'かぼちゃもち',
    description: 'くいしんぼう。おすと どーんと おおきく おもくなって なんでも おしつぶす',
    radius: 0.5,
    density: 1.2,
    restitution: 0.2,
    ability: 'grow',
    power: { straw: 1.4, pumpkin: 1.6, tanuki: 1.1 },
  },
  warabi: {
    name: 'ワラビ',
    title: 'わらびもち',
    description: 'ぷるぷるの のんびりやさん。おすと もういちど はねる。おちたあとでも つかえるよ',
    radius: 0.47,
    density: 1.25,
    restitution: 0.5,
    ability: 'hop',
    power: { ice: 1.2, sand: 1.3, straw: 1.3, coral: 1.7, tanuki: 1.4 },
  },
  mitarashi: {
    name: 'ミタラシ',
    title: 'みたらしもち',
    description: 'おすと とろーり ねばって まわりの ものを ぎゅーっと ひきよせる',
    radius: 0.5,
    density: 1.4,
    restitution: 0.08,
    ability: 'pull',
    power: { egg: 1.5, tanuki: 1.2 },
  },
  kashiwa: {
    name: 'カシワ',
    title: 'かしわもち',
    description: 'おすと はっぱを ひろげて ふわーっと すべっていく。かぜに のるのが とくい',
    radius: 0.47,
    density: 1.35,
    restitution: 0.2,
    ability: 'glide',
    power: { straw: 1.4, paper: 1.2, cloud: 1.3, tanuki: 1.8 },
  },
};

/** 技の強さ。 */
export const ABILITY = {
  split: {
    /** 分かれたあとの半径。 */
    radius: 0.3,
    /** 左右に広がる角度（ラジアン）。 */
    spread: 0.17,
  },
  dash: {
    /** 突っ込む速さ。 */
    speed: 25,
    /** 重力がほとんど効かない時間。 */
    straightTime: 0.7,
    /** その間の重力の割合。 */
    gravityScale: 0.12,
  },
  puff: {
    /** 押してからはじけるまでの時間。 */
    swellTime: 0.32,
    /** 当たってから自然にはじけるまでの時間。 */
    fuse: 1.1,
    /** はじける範囲。 */
    radius: 3.4,
    /** 吹き飛ばす強さ。 */
    push: 11,
    /** 中心での威力。 */
    damage: 24,
  },
  stomp: {
    /** 落ちる速さ。 */
    speed: 24,
    /** 落ちたときに広がる衝撃の範囲。 */
    radius: 2.1,
    /** 吹き飛ばす強さ。 */
    push: 4.5,
    /** 中心での威力。 */
    damage: 7,
  },
  turn: {
    /** 回っている間と、戻るときの速さ。 */
    speed: 16,
    /** 回る輪の半径。通りすぎた高さより、この 2 倍だけ低い所を戻ってくる。 */
    radius: 1.7,
    /** 回り終えてから、重力がほとんど効かない時間。 */
    straightTime: 0.45,
    /** その間の重力の割合。 */
    gravityScale: 0.12,
  },
  grow: {
    /** 大きさの倍率。重さは、この 2 乗で増える。 */
    scale: 1.9,
    /** ふくらみきるまでの時間。見た目だけに使う。 */
    time: 0.24,
  },
  hop: {
    /** はね上がる速さ。 */
    lift: 9.5,
    /** 前へ進む速さの、少なくともこれだけ。 */
    forward: 7,
    /** 飛んでいた速さを、どれだけ残すか。 */
    keep: 0.85,
  },
  pull: {
    /** 引きよせている時間。 */
    time: 0.62,
    /** 届く範囲。 */
    radius: 4.4,
    /** 引きよせる強さ（1 秒あたりの速さ）。 */
    force: 40,
    /** 最後に、ぎゅっと固まるときの範囲と威力。 */
    squeeze: { radius: 1.9, push: 0, damage: 10 },
  },
  glide: {
    /** すべっている間の重力の割合。 */
    gravityScale: 0.16,
    /** 前へ進む速さの、少なくともこれだけ。 */
    forward: 9.5,
    /** 開いたときに、ふわっと持ち上がる速さ。 */
    lift: 1.4,
    /** これより速くは落ちない。 */
    sink: 2,
    /** すべっていられる時間。 */
    time: 3,
    /** 風を受ける強さの倍率。 */
    sail: 1.7,
  },
} as const;
