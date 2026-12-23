/** 衝撃と爆発の威力の計算。 */
import type { Vec } from '../core/math';
import type { BlockShape } from './entities';
import { MATERIALS } from './materials';
import type { MaterialId } from './materials';

/** 積み木の傷み具合。0 は無傷、2 は今にも壊れそう。 */
export type DamageLevel = 0 | 1 | 2;

/** 爆発の強さ。 */
export interface BlastSpec {
  /** 届く範囲。 */
  readonly radius: number;
  /** 吹き飛ばす強さ。 */
  readonly push: number;
  /** 中心での威力。 */
  readonly damage: number;
}

/** 花火玉の強さ。 */
export const FIREWORK = {
  hp: 1.5,
  armor: 1.3,
  /** 火がついてから爆発するまでの時間。 */
  fuse: 0.16,
  points: 1000,
  blast: { radius: 3.8, push: 12, damage: 26 } satisfies BlastSpec,
} as const;

/** かみなり雲が落とす雷。 */
export const THUNDER = {
  /** いちばん上の物が受ける威力。 */
  power: 30,
  /** 1 つ貫くごとに、残る威力の割合。 */
  keep: 0.8,
  /** 雷の太さの半分。 */
  reach: 0.55,
  /** 打たれた物が、下へ押される速さ。 */
  push: 5,
  points: 500,
} as const;

/** 温泉の噴き出し方。 */
export const JET = {
  /** これより強く当たると噴き出す。上に積んだ物の重さでは噴き出さない。 */
  trigger: 2.2,
  /** 噴き出している時間。 */
  time: 1.5,
  /** 届く高さ。 */
  height: 7,
  /** 噴き出し口での速さ。 */
  speed: 15,
  /** 物を押し上げる勢い。大きいほど、すぐにお湯と同じ速さになる。 */
  grip: 14,
} as const;

/** ぶつかった衝撃から、受ける傷を計算する。 */
export function impactDamage(impulse: number, armor: number, power = 1): number {
  return Math.max(0, impulse * power - armor);
}

/** 積み木の形の面積。 */
export function shapeArea(shape: BlockShape): number {
  switch (shape.form) {
    case 'box':
      return shape.w * shape.h;
    case 'roof':
      return (shape.w * shape.h) / 2;
    case 'ball':
      return Math.PI * shape.r * shape.r;
  }
}

/** 積み木の耐久力。大きいほど丈夫だが、面積ほどには増えない。 */
export function blockHp(material: MaterialId, shape: BlockShape): number {
  return MATERIALS[material].hp * Math.min(1.8, Math.max(0.7, Math.sqrt(shapeArea(shape))));
}

/** 残りの耐久力から、傷み具合を求める。 */
export function damageLevel(hp: number, maxHp: number): DamageLevel {
  const ratio = hp / maxHp;
  return ratio > 0.66 ? 0 : ratio > 0.33 ? 1 : 2;
}

/** 爆発が 1 つの物に与える影響。 */
export interface BlastEffect {
  /** 中心で 1、端で 0 になる強さ。 */
  readonly falloff: number;
  /** 加える速さ。 */
  readonly velocity: Vec;
}

/**
 * 爆発の影響を計算する。届かないときは null。
 * @param center 爆発の中心
 * @param target 物の重心
 * @param size 物の中心から表面までのおよその距離
 * @param mass 物の重さ。軽いほど遠くへ飛ぶ
 */
export function blastEffect(center: Vec, target: Vec, size: number, mass: number, blast: BlastSpec): BlastEffect | null {
  const dx = target.x - center.x;
  const dy = target.y - center.y;
  const gap = Math.max(0, Math.hypot(dx, dy) - size);
  if (gap >= blast.radius) return null;
  const falloff = 1 - gap / blast.radius;
  const speed = (blast.push * falloff) / (0.6 + mass * 0.5);
  // 少しだけ上向きに飛ばすと、ふわっと舞い上がって見える
  const up = dy + 0.4;
  const len = Math.hypot(dx, up) || 1;
  return { falloff, velocity: { x: (dx / len) * speed, y: (up / len) * speed } };
}
