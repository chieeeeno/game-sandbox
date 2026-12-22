/**
 * 数値計算の道具箱。
 *
 * 描画にもゲーム進行にも依存しない、純粋な関数とクラスだけを置く。
 */

/** 円周の角度（ラジアン）。 */
export const TAU = Math.PI * 2;

/**
 * 値を下限と上限の間に収める。
 * @param value 対象の値
 * @param min 下限
 * @param max 上限
 * @returns 範囲内に収めた値
 */
export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/**
 * 値を 0 から 1 の間に収める。
 * @param value 対象の値
 * @returns 0〜1 に収めた値
 */
export function saturate(value: number): number {
  return clamp(value, 0, 1);
}

/**
 * 2 つの値を線形に補間する。
 * @param a t が 0 のときの値
 * @param b t が 1 のときの値
 * @param t 補間の割合
 * @returns 補間した値
 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * 目標値へなめらかに近づける。フレームレートが変わっても同じ速さになる。
 * @param current 現在の値
 * @param target 目標の値
 * @param lambda 追従の強さ（大きいほど速い）
 * @param dt 経過秒数
 * @returns 近づけた後の値
 */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

/**
 * 目標値へ一定の速さで近づける。行き過ぎない。
 * @param current 現在の値
 * @param target 目標の値
 * @param maxDelta 今回動かしてよい最大量
 * @returns 近づけた後の値
 */
export function approach(current: number, target: number, maxDelta: number): number {
  const delta = target - current;
  return Math.abs(delta) <= maxDelta ? target : current + Math.sign(delta) * maxDelta;
}

/**
 * 2 つのしきい値の間を、なめらかな S 字で 0〜1 に変換する。
 * @param edge0 0 になる境界
 * @param edge1 1 になる境界
 * @param x 入力値
 * @returns 0〜1 の値
 */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = saturate((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * ある範囲の値を別の範囲へ写す。範囲の外には出ない。
 * @param value 入力値
 * @param inMin 入力の下限
 * @param inMax 入力の上限
 * @param outMin 出力の下限
 * @param outMax 出力の上限
 * @returns 写した値
 */
export function remap(value: number, inMin: number, inMax: number, outMin: number, outMax: number): number {
  return lerp(outMin, outMax, saturate((value - inMin) / (inMax - inMin)));
}

/**
 * 角度を -π〜π に正規化する。
 * @param angle ラジアン
 * @returns 正規化した角度
 */
export function wrapAngle(angle: number): number {
  const wrapped = (((angle + Math.PI) % TAU) + TAU) % TAU;
  return wrapped - Math.PI;
}

/**
 * 終わりに向かって減速する補間曲線。
 * @param t 0〜1
 * @returns 0〜1
 */
export function easeOutCubic(t: number): number {
  return 1 - (1 - saturate(t)) ** 3;
}

/**
 * 始めと終わりがゆるやかな補間曲線。
 * @param t 0〜1
 * @returns 0〜1
 */
export function easeInOutCubic(t: number): number {
  const x = saturate(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/**
 * 種を指定できる疑似乱数。同じ種なら必ず同じ並びになるので、配置の再現やテストに使える。
 */
export class Random {
  /** 内部状態。 */
  private state: number;

  /**
   * @param seed 乱数の種
   */
  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /**
   * 次の乱数を返す。
   * @returns 0 以上 1 未満の値
   */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * 範囲内の実数を返す。
   * @param min 下限
   * @param max 上限
   * @returns min 以上 max 未満の値
   */
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /**
   * 範囲内の整数を返す。両端を含む。
   * @param min 下限
   * @param max 上限
   * @returns 整数
   */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  /**
   * 配列から 1 つ選ぶ。
   * @param items 候補（空でないこと）
   * @returns 選ばれた要素
   */
  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)] as T;
  }

  /**
   * 指定した確率で真を返す。
   * @param probability 真になる確率（0〜1）
   * @returns 判定結果
   */
  chance(probability: number): boolean {
    return this.next() < probability;
  }

  /**
   * 1 か -1 を返す。
   * @returns 符号
   */
  sign(): 1 | -1 {
    return this.next() < 0.5 ? -1 : 1;
  }
}

/**
 * 整数の格子点に対応する疑似乱数を返す。
 * @param x 格子の X
 * @param y 格子の Y
 * @param z 格子の Z
 * @returns 0 以上 1 未満の値
 */
export function hash3(x: number, y: number, z: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/**
 * なめらかな 3 次元の値ノイズ。周期を指定すると、その長さで繰り返す。
 * @param x X 座標
 * @param y Y 座標
 * @param z Z 座標
 * @param period 繰り返しの長さ（0 なら繰り返さない）
 * @returns 0〜1 の値
 */
export function valueNoise3(x: number, y: number, z: number, period = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const wrap = (v: number): number => (period > 0 ? ((v % period) + period) % period : v);
  const x0 = wrap(ix);
  const x1 = wrap(ix + 1);
  const y0 = wrap(iy);
  const y1 = wrap(iy + 1);
  const z0 = wrap(iz);
  const z1 = wrap(iz + 1);
  const a = lerp(lerp(hash3(x0, y0, z0), hash3(x1, y0, z0), ux), lerp(hash3(x0, y1, z0), hash3(x1, y1, z0), ux), uy);
  const b = lerp(lerp(hash3(x0, y0, z1), hash3(x1, y0, z1), ux), lerp(hash3(x0, y1, z1), hash3(x1, y1, z1), ux), uy);
  return lerp(a, b, uz);
}

/**
 * 値ノイズを細かさを変えながら重ねた、雲や岩肌のような模様。
 * @param x X 座標
 * @param y Y 座標
 * @param z Z 座標
 * @param octaves 重ねる回数
 * @param period 最も粗い層の繰り返しの長さ（0 なら繰り返さない）
 * @returns 0〜1 の値
 */
export function fbm3(x: number, y: number, z: number, octaves: number, period = 0): number {
  let sum = 0;
  let amplitude = 0.5;
  let total = 0;
  let frequency = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amplitude * valueNoise3(x * frequency, y * frequency, z * frequency, period * frequency);
    total += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return sum / total;
}
