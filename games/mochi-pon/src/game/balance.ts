/** 遊び心地を決める数値。長さはメートル、時間は秒、向きは上が正。 */
import type { Vec } from '../core/math';

/** 物理計算の 1 コマの長さ。 */
export const STEP = 1 / 60;

/** 重力の強さ。少し弱めにして、ふんわり飛ぶようにしている。 */
export const GRAVITY = 9;

/** パチンコのゴムの中心。もちうさはここを通って飛び出す。 */
export const SLING: Readonly<Vec> = { x: 0, y: 2.7 };

/** ゴムを引ける最大の長さ。 */
export const MAX_PULL = 2;

/** これより弱い引きは「やっぱりやめた」とみなして飛ばさない（0〜1）。 */
export const MIN_POWER = 0.2;

/** いっぱいまで引いたときの速さ。 */
export const MAX_SPEED = 16.5;

/** 画面に映す範囲の左端。順番待ちのもちうさが収まる広さ。 */
export const STAGE_LEFT = -4.2;

/** 物が外へ出たとみなして片づける範囲。 */
export const WORLD_BOUNDS = { left: -14, right: 36, bottom: -4 } as const;

/** 1 ステージの進み方の間合い。 */
export const PACE = {
  /** 何かに当たってから、もちうさが消えるまでの時間。 */
  restAfterHit: 2.6,
  /** 止まったとみなしてから消えるまでの時間。 */
  restWhenStill: 0.5,
  /** 何にも当たらないまま飛び続けられる時間。 */
  maxFlight: 9,
  /** もちうさが消えてから、積み木が落ち着くのを待つ最長の時間。 */
  maxSettle: 3.5,
  /** 最後の 1 匹を使い切ったあとは、逆転があるかもしれないので長めに待つ。 */
  maxFinalSettle: 7,
  /** たぬきが全員いなくなってから、クリアになるまでの最短の時間。 */
  clearDelay: 1.3,
} as const;

/** 残ったもちうさ 1 匹ごとのボーナス。 */
export const SPARE_BONUS = 10000;

/** 風船を割ったときの得点。 */
export const BALLOON_POINTS = 500;

/** 1 匹でまとめて倒したときの、2 ひき目からのボーナスの増え方。 */
export const CHAIN_BONUS = 1000;
