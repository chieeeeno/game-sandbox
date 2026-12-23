/** 位置・速さ・なめらかな動きの計算。 */

/** 2 次元の座標や向き。 */
export interface Vec {
  x: number;
  y: number;
}

/** 範囲からはみ出した値を端にそろえる。 */
export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/** a から b への途中の値。t は 0〜1。 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** 値が min〜max のどこにあるかを 0〜1 で返す。 */
export function progress(value: number, min: number, max: number): number {
  return max === min ? (value >= max ? 1 : 0) : clamp((value - min) / (max - min), 0, 1);
}

/** 始めと終わりがゆるやかな 0〜1 の変化。 */
export function smoothstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/** 勢いよく始まって、ゆっくり止まる 0〜1 の変化。 */
export function easeOutCubic(t: number): number {
  const c = 1 - clamp(t, 0, 1);
  return 1 - c * c * c;
}

/** いちど行き過ぎてから戻る 0〜1 の変化。ぽんっと出てくる動きに使う。 */
export function easeOutBack(t: number, overshoot = 1.70158): number {
  const c = clamp(t, 0, 1) - 1;
  return 1 + (overshoot + 1) * c * c * c + overshoot * c * c;
}

/**
 * 目標へなめらかに近づける。画面の更新回数が違っても、同じ時間で同じだけ近づく。
 * @param current 今の値
 * @param target 目標
 * @param speed 近づく速さ。大きいほど速い
 * @param dt 経過した秒数
 */
export function damp(current: number, target: number, speed: number, dt: number): number {
  return lerp(target, current, Math.exp(-speed * dt));
}

/** ベクトルの長さ。 */
export function length(v: Vec): number {
  return Math.hypot(v.x, v.y);
}

/** 2 点の距離。 */
export function distance(a: Vec, b: Vec): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** 長さを max までに抑える。 */
export function limitLength(v: Vec, max: number): Vec {
  const len = length(v);
  return len <= max || len === 0 ? { x: v.x, y: v.y } : { x: (v.x / len) * max, y: (v.y / len) * max };
}

/** 向きを radian だけ反時計回りに回す。 */
export function rotate(v: Vec, radian: number): Vec {
  const c = Math.cos(radian);
  const s = Math.sin(radian);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
}

/** ばねのようにはずみながら目標へ向かう値。耳やほっぺの揺れに使う。 */
export class Spring {
  /** 今の値。 */
  value: number;
  /** 今の速さ。 */
  velocity = 0;

  /**
   * @param value 最初の値
   * @param stiffness ばねの強さ。大きいほど速く揺れる
   * @param damping 揺れのおさまりやすさ
   */
  constructor(
    value: number,
    private readonly stiffness: number,
    private readonly damping: number,
  ) {
    this.value = value;
  }

  /** 目標へ向けて dt 秒だけ動かし、新しい値を返す。 */
  step(target: number, dt: number): number {
    // 画面が一瞬止まったあとでも発散しないように、細かく分けて計算する
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = Math.min(dt, 0.1) / steps;
    for (let i = 0; i < steps; i++) {
      this.velocity += ((target - this.value) * this.stiffness - this.velocity * this.damping) * h;
      this.value += this.velocity * h;
    }
    return this.value;
  }

  /** 勢いを加える。 */
  kick(velocity: number): void {
    this.velocity += velocity;
  }
}
