/** 物理の世界にいる物。 */
import type { Body } from 'planck';
import type { MaterialId } from './materials';
import type { MochiKind } from './mochi';
import type { BouncerLook } from './stages/types';
import type { TanukiKind } from './tanuki';

/** 位置と傾き。 */
export interface Pose {
  x: number;
  y: number;
  angle: number;
}

/** すべての物に共通する情報。 */
interface Base {
  /** 通し番号。 */
  readonly id: number;
  /** 物理エンジンの物体。 */
  readonly body: Body;
  /** 今の位置。 */
  readonly pose: Pose;
  /** 1 コマ前の位置。描画のときに間をなめらかにつなぐ。 */
  readonly prev: Pose;
  /** まだ世界にいるか。 */
  alive: boolean;
  /** 最後にぶつかった音や粉を出した時刻。 */
  lastImpact: number;
}

/** 積み木の形。 */
export type BlockShape =
  | { readonly form: 'box'; readonly w: number; readonly h: number }
  | { readonly form: 'roof'; readonly w: number; readonly h: number }
  | { readonly form: 'ball'; readonly r: number };

/** 積み木。 */
export interface Block extends Base {
  readonly kind: 'block';
  readonly material: MaterialId;
  readonly shape: BlockShape;
  readonly maxHp: number;
  hp: number;
}

/** まめだぬき。 */
export interface Tanuki extends Base {
  readonly kind: 'tanuki';
  readonly type: TanukiKind;
  readonly radius: number;
  readonly maxHp: number;
  hp: number;
  /** まだ宙に浮いているか。何かが当たると落ちる。 */
  floating: boolean;
}

/** 花火玉。 */
export interface Firework extends Base {
  readonly kind: 'firework';
  hp: number;
  /** 爆発するまでの残り時間。火がついていなければ null。 */
  fuse: number | null;
}

/** 鐘。 */
export interface Bell extends Base {
  readonly kind: 'bell';
  /** ぶら下がっている積み木。 */
  readonly beam: Block;
  /** ひもの長さ。 */
  readonly rope: number;
}

/** 風船。物をひもでつるしている。何かが当たると割れて、つるしていた物が落ちる。 */
export interface Balloon extends Base {
  readonly kind: 'balloon';
  /** つるしている物。 */
  readonly load: Block | Tanuki;
  /** つるしている物の、ひもの結び目。中心から見た位置。 */
  readonly knot: Readonly<{ x: number; y: number }>;
  /** 色の番号。 */
  readonly hue: number;
}

/** 枝からの糸。たぬきをつるしている。 */
export interface Thread extends Base {
  readonly kind: 'thread';
  readonly load: Tanuki;
  /** つるしているたぬきの、結び目。中心から見た位置。 */
  readonly knot: Readonly<{ x: number; y: number }>;
}

/** 太鼓・きのこ・くらげ。当たった物をはね返す。 */
export interface Drum extends Base {
  readonly kind: 'drum';
  readonly look: BouncerLook;
}

/** 温泉の噴き出し口。 */
export interface Geyser extends Base {
  readonly kind: 'geyser';
  /** 噴き出し始めてからの時間。静かなときは null。 */
  erupting: number | null;
  /** もう噴き出したか。次のもちうさを飛ばすまでは、もう噴き出さない。 */
  spent: boolean;
}

/** かみなり雲。触れると雷を落として消える。 */
export interface Thunder extends Base {
  readonly kind: 'thunder';
}

/** 飛んでいるもちうさ。 */
export interface Mochi extends Base {
  readonly kind: 'mochi';
  readonly type: MochiKind;
  /** 半径。大きくなる技で変わる。 */
  radius: number;
  /** 飛び始めてからの時間。 */
  age: number;
  /** ゴムを抜けたか。抜けるまでは重力がかからない。 */
  released: boolean;
  /** 初めて何かに当たってからの時間。まだなら null。 */
  sinceHit: number | null;
  /** 止まっている時間。 */
  still: number;
  /** 技を使ってからの時間。まだなら null。 */
  sinceAbility: number | null;
  /** 技が使えるか。分かれたあとの小さなもちうさは使えない。 */
  readonly hasAbility: boolean;
  /** 真下に落ちる技や引きよせる技の、最後の一撃をもう出したか。 */
  stomped: boolean;
  /** くるっと戻る技で、あと何ラジアン回るか。 */
  turning: number;
}

/** 世界にいる物。 */
export type Entity = Block | Tanuki | Firework | Bell | Balloon | Thread | Drum | Geyser | Thunder | Mochi;
