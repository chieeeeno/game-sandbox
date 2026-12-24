/**
 * もちうさが飛ぶ空の様子。重力・風・泡の流れ・小さな星の引力・ワープの鳥居。
 *
 * 物理の世界と、狙いの点線の両方が同じ計算を使う。だから点線は、
 * 風に流されても鳥居をくぐっても、実際の飛び方とぴったり重なる。
 */
import { clamp, rotate } from '../core/math';
import type { Vec } from '../core/math';
import type { StageLayout, StageRule, StreamLook } from './stages/types';

/** 鳥居のまんなかから、くぐれる端までの長さ。 */
export const TORII_REACH = 1.2;

/** 鳥居から出てくるとき、鳥居の柱から離しておく長さ。 */
const TORII_MARGIN = 0.05;

/** 流れの、押し流す強さ。大きいほど、すぐに流れと同じ速さになる。 */
const STREAM_GRIP: Readonly<Record<StreamLook, number>> = { wind: 2.4, bubble: 4 };

/** 小さな星の表面での、引きよせる強さ（メートル毎秒毎秒）。 */
const PLANET_PULL = 24;

/** 風や泡の流れ。 */
export interface Stream {
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
  readonly top: number;
  /** 流れる向き。長さは 1。 */
  readonly direction: Readonly<Vec>;
  readonly speed: number;
  readonly grip: number;
}

/** 小さな星。 */
export interface Planet {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  /** 引力が届く、中心からの長さ。 */
  readonly reach: number;
}

/** ワープの鳥居。 */
export interface Torii {
  readonly x: number;
  readonly y: number;
  /** くぐって出ていく向き。 */
  readonly angle: number;
  readonly pair: number;
}

/** 空の様子。 */
export interface Air {
  /** 重力の倍率。 */
  readonly gravity: number;
  readonly streams: readonly Stream[];
  readonly planets: readonly Planet[];
  readonly gates: readonly Torii[];
}

/** 何もない、ふつうの空。 */
export const PLAIN_AIR: Air = { gravity: 1, streams: [], planets: [], gates: [] };

/** ステージの配置と決まりから、空の様子をまとめる。 */
export function airOf({ pieces }: StageLayout, rule: StageRule = {}): Air {
  const streams = pieces.flatMap((p): Stream[] => (p.type === 'stream'
    ? [{ left: p.x - p.w / 2, right: p.x + p.w / 2, bottom: p.y - p.h / 2, top: p.y + p.h / 2, direction: { x: Math.cos(p.angle), y: Math.sin(p.angle) }, speed: p.speed, grip: STREAM_GRIP[p.look] }]
    : []));
  const planets = pieces.flatMap((p): Planet[] => (p.type === 'planet' ? [{ x: p.x, y: p.y, r: p.r, reach: p.reach }] : []));
  const gates = pieces.flatMap((p): Torii[] => (p.type === 'torii' ? [{ x: p.x, y: p.y, angle: p.angle, pair: p.pair }] : []));
  return { gravity: rule.gravity ?? 1, streams, planets, gates };
}

/**
 * その場所で受ける、重力のほかの加速度。
 * @param sail 流れを受ける強さの倍率
 */
export function drift({ streams, planets }: Air, at: Vec, velocity: Vec, sail = 1): Vec {
  const sum = { x: 0, y: 0 };
  for (const { left, right, bottom, top, direction, speed, grip } of streams) {
    if (at.x < left || at.x > right || at.y < bottom || at.y > top) continue;
    // もう流れより速ければ、押されない
    const along = velocity.x * direction.x + velocity.y * direction.y;
    const push = Math.max(0, speed - along) * grip * sail;
    sum.x += direction.x * push;
    sum.y += direction.y * push;
  }
  for (const { x, y, r, reach } of planets) {
    const dx = x - at.x;
    const dy = y - at.y;
    const distance = Math.hypot(dx, dy);
    if (distance >= reach || distance === 0) continue;
    // 近いほど強く、端では 0 になる
    const pull = PLANET_PULL * clamp((reach - distance) / (reach - r), 0, 1);
    sum.x += (dx / distance) * pull;
    sum.y += (dy / distance) * pull;
  }
  return sum;
}

/** 鳥居をくぐった結果。 */
export interface Passage {
  /** 入った鳥居と、出てきた鳥居。 */
  readonly from: Torii;
  readonly to: Torii;
  /** 出てきた所と、そのときの速さ。 */
  readonly position: Vec;
  readonly velocity: Vec;
}

/**
 * before から after へ動く間に、鳥居をくぐったか。
 *
 * 前から入ると、もう片方の前へ出る。後ろから入れば、後ろへ出る。
 * 鳥居の向きが違うときは、飛ぶ向きもその分だけ回る。
 */
export function passTorii({ gates }: Air, before: Vec, after: Vec, velocity: Vec): Passage | null {
  for (const from of gates) {
    const to = gates.find((gate) => gate !== from && gate.pair === from.pair);
    if (!to) continue;
    // 鳥居から見た位置。x は、くぐる向きへどれだけ進んだか
    const a = rotate({ x: before.x - from.x, y: before.y - from.y }, -from.angle);
    const b = rotate({ x: after.x - from.x, y: after.y - from.y }, -from.angle);
    if ((a.x < 0) === (b.x < 0)) continue;
    const t = a.x / (a.x - b.x);
    const height = a.y + (b.y - a.y) * t;
    if (Math.abs(height) > TORII_REACH) continue;
    const out = rotate({ x: b.x + (b.x < 0 ? -TORII_MARGIN : TORII_MARGIN), y: b.y }, to.angle);
    return { from, to, position: { x: to.x + out.x, y: to.y + out.y }, velocity: rotate(velocity, to.angle - from.angle) };
  }
  return null;
}
