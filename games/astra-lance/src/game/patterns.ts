/**
 * 敵の編隊と飛び方。
 *
 * 位置は自機の進むレールを基準に「右・上・前方」の距離で表す。
 * 自機と一緒に前へ進む座標なので、画面の中での動きをそのまま書ける。
 */
import type { Vector3 } from 'three';
import { clamp } from '../core/math';

/** 通過する時刻と位置。 */
export interface PathPoint {
  /** 時刻（秒）。 */
  readonly t: number;
  /** 右方向の距離。 */
  readonly x: number;
  /** 上方向の距離。 */
  readonly y: number;
  /** 前方の距離。 */
  readonly z: number;
}

/** 時刻の決まった点をなめらかに結ぶ道筋。 */
export class TimedPath {
  /** 終わりの時刻（秒）。 */
  readonly duration: number;

  /**
   * @param points 時刻の順に並んだ点（2 つ以上）
   */
  constructor(private readonly points: readonly PathPoint[]) {
    if (points.length < 2) throw new Error('道筋には 2 点以上が必要です');
    for (let i = 1; i < points.length; i++) {
      if ((points[i] as PathPoint).t <= (points[i - 1] as PathPoint).t) throw new Error('道筋の時刻が順番になっていません');
    }
    this.duration = (points[points.length - 1] as PathPoint).t;
  }

  /**
   * 指定した時刻の位置を求める。
   * @param time 時刻（秒）
   * @param out 書き込み先（x が右、y が上、z が前方）
   * @returns 書き込み先と同じもの
   */
  evaluate(time: number, out: Vector3): Vector3 {
    const p = this.points;
    const t = clamp(time, (p[0] as PathPoint).t, this.duration);
    let i = 0;
    while (i < p.length - 2 && t > (p[i + 1] as PathPoint).t) i++;
    const a = p[i] as PathPoint;
    const b = p[i + 1] as PathPoint;
    const before = p[Math.max(0, i - 1)] as PathPoint;
    const after = p[Math.min(p.length - 1, i + 2)] as PathPoint;
    const h = b.t - a.t;
    const s = (t - a.t) / h;
    // 前後の点から通過時の速度を決め、速度が途切れないようにつなぐ
    const blend = (key: 'x' | 'y' | 'z'): number => {
      const va = ((b[key] - before[key]) / (b.t - before.t)) * h;
      const vb = ((after[key] - a[key]) / (after.t - a.t)) * h;
      const s2 = s * s;
      const s3 = s2 * s;
      return (
        (2 * s3 - 3 * s2 + 1) * a[key] + (s3 - 2 * s2 + s) * va + (-2 * s3 + 3 * s2) * b[key] + (s3 - s2) * vb
      );
    };
    return out.set(blend('x'), blend('y'), blend('z'));
  }
}

/** 編隊の並び方。 */
export type Formation = 'line' | 'vee' | 'ring' | 'column' | 'wall';

/** 編隊の中の 1 機の、先頭からのずれ。 */
export interface FormationSlot {
  /** 右方向のずれ。 */
  readonly x: number;
  /** 上方向のずれ。 */
  readonly y: number;
  /** 前方のずれ。 */
  readonly z: number;
  /** 出てくるまでの遅れ（秒）。 */
  readonly delay: number;
}

/**
 * 編隊の並びを作る。
 * @param formation 並び方
 * @param count 機数
 * @param spacing 間隔
 * @returns 各機のずれ
 */
export function createFormation(formation: Formation, count: number, spacing: number): FormationSlot[] {
  return Array.from({ length: count }, (_, i): FormationSlot => {
    const middle = (count - 1) / 2;
    switch (formation) {
      case 'line':
        return { x: (i - middle) * spacing, y: 0, z: 0, delay: 0 };
      case 'vee': {
        const rank = Math.ceil(i / 2);
        const side = i % 2 === 0 ? 1 : -1;
        return { x: side * rank * spacing, y: rank * spacing * 0.18, z: rank * spacing * 0.8, delay: 0 };
      }
      case 'ring': {
        const angle = (i / count) * Math.PI * 2 + Math.PI / 2;
        const radius = Math.max(spacing, (spacing * count) / (Math.PI * 2));
        return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius * 0.72, z: 0, delay: 0 };
      }
      case 'column':
        return { x: 0, y: 0, z: 0, delay: i * 0.38 };
      case 'wall': {
        const columns = Math.ceil(Math.sqrt(count * 1.6));
        const rows = Math.ceil(count / columns);
        const row = Math.floor(i / columns);
        const inRow = Math.min(columns, count - row * columns);
        return {
          x: ((i % columns) - (inRow - 1) / 2) * spacing,
          y: ((rows - 1) / 2 - row) * spacing * 0.8,
          z: 0,
          delay: 0,
        };
      }
    }
  });
}

/** 飛び方の名前。 */
export type PatternName =
  /** 横から入って画面を横切る。 */
  | 'sweep'
  /** 上から降りてきて、しばらく留まる。 */
  | 'hover'
  /** 正面から突っ込んできて、すれ違う。 */
  | 'dive'
  /** 後ろから追い抜いて、前に留まる。 */
  | 'overtake'
  /** 下から浮かび上がる。 */
  | 'rise'
  /** 正面の遠くから近づいて留まる。狭い通路でも使える。 */
  | 'approach'
  /** 左右に蛇行しながら近づく。 */
  | 'weave';

/** 飛び方の指定。 */
export interface PatternParams {
  /** 主な左右の位置。 */
  readonly x: number;
  /** 主な上下の位置。 */
  readonly y: number;
  /** 主な前方の距離。 */
  readonly z: number;
  /** 留まる時間（秒）。 */
  readonly hold: number;
  /** 左右のどちらから入るか。1 が右、-1 が左。 */
  readonly side: 1 | -1;
}

/**
 * 飛び方の名前から道筋を作る。
 * @param name 飛び方
 * @param params 位置や時間の指定
 * @returns 道筋
 */
export function createPath(name: PatternName, params: PatternParams): TimedPath {
  const { x, y, z, hold, side } = params;
  switch (name) {
    case 'sweep':
      return new TimedPath([
        { t: 0, x: side * 95, y: y + 22, z: z + 150 },
        { t: 1.3, x: side * 34 + x, y: y + 6, z: z + 32 },
        { t: 2.5, x: x + side * 6, y, z },
        { t: 3.7 + hold, x: x - side * 18, y: y - 4, z: z + 6 },
        { t: 5.4 + hold, x: x - side * 100, y: y + 18, z: z + 120 },
      ]);
    case 'hover':
      return new TimedPath([
        { t: 0, x: x * 2.4 + side * 24, y: y + 62, z: z + 190 },
        { t: 1.2, x: x * 1.15, y: y + 7, z: z + 24 },
        { t: 1.9, x, y, z },
        { t: 1.9 + hold * 0.5, x: x + side * 5, y: y + 2.4, z: z - 5 },
        { t: 1.9 + hold, x: x - side * 4, y: y - 1.6, z: z + 3 },
        { t: 3.7 + hold, x: x * 2 + side * 70, y: y + 66, z: z + 90 },
      ]);
    case 'dive':
      return new TimedPath([
        { t: 0, x: x * 0.4, y: y + 12, z: 360 },
        { t: 1.6, x, y, z: 190 },
        { t: 2.8, x: x * 0.6, y: y * 0.6, z: 84 },
        { t: 3.8, x: x * 0.5, y: y * 0.4, z: 4 },
        { t: 4.5, x: x * 0.7, y: y + 6, z: -60 },
      ]);
    case 'overtake':
      return new TimedPath([
        { t: 0, x: side * 30 + x * 0.4, y: y + 20, z: -36 },
        { t: 1.1, x: side * 14 + x * 0.7, y: y + 7, z: 46 },
        { t: 2.1, x, y, z },
        { t: 2.1 + hold * 0.5, x: x - side * 8, y: y + 2, z: z + 6 },
        { t: 2.1 + hold, x: x + side * 5, y: y - 2, z: z + 2 },
        { t: 3.9 + hold, x: x + side * 85, y: y + 44, z: z + 170 },
      ]);
    case 'rise':
      return new TimedPath([
        { t: 0, x: x * 1.4, y: y - 74, z: z + 60 },
        { t: 1.3, x: x * 1.05, y: y - 7, z: z + 9 },
        { t: 2.0, x, y, z },
        { t: 2.0 + hold, x: x + side * 7, y: y + 2, z: z + 3 },
        { t: 3.7 + hold, x: x * 1.6 + side * 44, y: y + 70, z: z + 80 },
      ]);
    case 'approach':
      return new TimedPath([
        { t: 0, x: x * 0.6, y: y * 0.6, z: 430 },
        { t: 1.8, x, y, z: z + 26 },
        { t: 2.5, x, y, z },
        { t: 2.5 + hold * 0.5, x: x * 0.5 + side * 4, y: y + 1.5, z: z - 4 },
        { t: 2.5 + hold, x, y: y - 1.5, z: z + 4 },
        { t: 4.6 + hold, x: x * 0.4, y: y * 0.4, z: 520 },
      ]);
    case 'weave':
      return new TimedPath([
        { t: 0, x: side * 20, y: y + 8, z: 340 },
        { t: 1.2, x: x - side * 17, y: y + 3, z: 225 },
        { t: 2.3, x: x + side * 16, y: y - 3, z: 150 },
        { t: 3.4, x: x - side * 14, y: y + 3, z: 96 },
        { t: 4.4, x: x + side * 10, y, z: 48 },
        { t: 5.4, x: x - side * 34, y: y + 16, z: -50 },
      ]);
  }
}
