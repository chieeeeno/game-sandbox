/** ステージの内容を表す型。 */
import type { Vec } from '../../core/math';
import type { MaterialId } from '../materials';
import type { MochiKind } from '../mochi';
import type { TanukiKind } from '../tanuki';

/** 世界の番号。1: 春の原っぱ、2: お月見の丘、3: 雪国の山、4: 夏祭りの浜、5: 紅葉の山里、6: おばけの竹やぶ、7: 竜宮の海、8: 湯けむりの火山、9: 雲の上の都、10: お月さま。 */
export type WorldId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/** ステージの番号。'1-3' は 1 つめの世界の 3 番目。 */
export type StageId = `${WorldId}-${1 | 2 | 3 | 4 | 5}`;

/** はね返す物の見た目。 */
export type BouncerLook = 'drum' | 'kinoko' | 'kurage';

/** 流れの見た目。 */
export type StreamLook = 'wind' | 'bubble';

/** 置く物。x と y は中心の位置、角度は反時計回りのラジアン。 */
export type Piece =
  /** 四角い積み木。 */
  | { readonly type: 'box'; readonly material: MaterialId; readonly x: number; readonly y: number; readonly w: number; readonly h: number }
  /** 三角の屋根。 */
  | { readonly type: 'roof'; readonly material: MaterialId; readonly x: number; readonly y: number; readonly w: number; readonly h: number }
  /** 玉。 */
  | { readonly type: 'ball'; readonly material: MaterialId; readonly x: number; readonly y: number; readonly r: number }
  /** まめだぬき。 */
  | { readonly type: 'tanuki'; readonly kind: TanukiKind; readonly x: number; readonly y: number }
  /** 花火玉。強い衝撃で爆発する。 */
  | { readonly type: 'firework'; readonly x: number; readonly y: number }
  /** お寺の鐘。beam 番目の積み木から、長さ rope のひもでぶら下がる。 */
  | { readonly type: 'bell'; readonly x: number; readonly y: number; readonly beam: number; readonly rope: number }
  /** 風船。load 番目の物を、長さ rope のひもでつるす。knot は、つるす物の中心から見た結び目の位置。 */
  | { readonly type: 'balloon'; readonly x: number; readonly y: number; readonly load: number; readonly rope: number; readonly knot: Readonly<Vec>; readonly hue: number }
  /** 太鼓・きのこ・くらげ。動かず、当たった物をはね返す。 */
  | { readonly type: 'drum'; readonly look: BouncerLook; readonly x: number; readonly y: number; readonly angle: number }
  /** 枝からの糸。load 番目のたぬきを、長さ rope でつるす。x と y は、枝の側の結び目。 */
  | { readonly type: 'thread'; readonly x: number; readonly y: number; readonly load: number; readonly rope: number; readonly knot: Readonly<Vec> }
  /** シーソーの板。まんなかが台に乗っていて、重い方へ傾く。 */
  | { readonly type: 'seesaw'; readonly x: number; readonly y: number; readonly w: number }
  /** ワープの鳥居。pair が同じ 2 つがつながっている。angle は、くぐって出ていく向き。 */
  | { readonly type: 'torii'; readonly x: number; readonly y: number; readonly angle: number; readonly pair: number }
  /** 風や泡の流れ。もちうさを、angle の向きへ押し流す。speed は流れの速さ。 */
  | { readonly type: 'stream'; readonly look: StreamLook; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly angle: number; readonly speed: number }
  /** 温泉。何かが強く当たると、しばらく真上へ噴き出す。 */
  | { readonly type: 'geyser'; readonly x: number; readonly y: number }
  /** かみなり雲。触れると、真下へ雷を落とす。 */
  | { readonly type: 'thunder'; readonly x: number; readonly y: number }
  /** 小さな星。reach の中を飛ぶもちうさを引きよせる。 */
  | { readonly type: 'planet'; readonly x: number; readonly y: number; readonly r: number; readonly reach: number };

/** 動かない足場。 */
export interface Terrain {
  /** 見た目。 */
  readonly look: 'wall' | 'slope' | 'shelf' | 'branch' | 'stand';
  /** 反時計回りに並べた頂点。 */
  readonly points: readonly Vec[];
}

/** 組み立て終わったステージの配置。 */
export interface StageLayout {
  /** 置く物。 */
  readonly pieces: readonly Piece[];
  /** 動かない足場。 */
  readonly terrain: readonly Terrain[];
  /** 画面に映す範囲の右端。 */
  readonly right: number;
  /** いちばん高い物の高さ。 */
  readonly top: number;
}

/** いつもと違う決まり。「きょうの おだい」で使う。 */
export interface StageRule {
  /** 重力の倍率。 */
  readonly gravity?: number;
  /** もちうさの大きさの倍率。 */
  readonly size?: number;
  /** もちうさのはずみやすさ。 */
  readonly bounce?: number;
}

/** ステージの内容。 */
export interface StageDef {
  /** 番号。 */
  readonly id: StageId;
  /** 名前。 */
  readonly name: string;
  /** 使えるもちうさ。先頭から順に飛ばす。 */
  readonly mochi: readonly MochiKind[];
  /** 星 2 つと 3 つに必要な得点。 */
  readonly stars: readonly [number, number];
  /** 最初に出す手引き。 */
  readonly hint?: string;
  /** いつもと違う決まり。 */
  readonly rule?: StageRule;
  /** 配置。 */
  readonly layout: StageLayout;
}
