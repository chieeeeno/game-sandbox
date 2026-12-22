/** 敵の種類ごとの性能と、撃つタイミングの管理。 */
import type { EnemyModelKind } from '../gfx/ships';

/** 敵の種類。 */
export type EnemyKind = 'drone' | 'fighter' | 'lancer' | 'gunship' | 'turret' | 'mine';

/** 敵が撃つ弾の種類。 */
export type EnemyShotKind =
  /** 自機を狙うまっすぐな弾。 */
  | 'aimed'
  /** 扇状に広がる弾。 */
  | 'spread'
  /** 追いかけてくるミサイル。撃ち落とせる。 */
  | 'homing';

/** 撃ち方の指定。 */
export interface FirePattern {
  /** 弾の種類。 */
  readonly shot: EnemyShotKind;
  /** 現れてから最初に撃つまでの時間（秒）。 */
  readonly first: number;
  /** 次に撃ち始めるまでの時間（秒）。 */
  readonly interval: number;
  /** 続けて撃つ数。 */
  readonly burst: number;
  /** 続けて撃つときの間隔（秒）。 */
  readonly gap: number;
}

/** 敵の性能。 */
export interface EnemySpec {
  /** 表示名。 */
  readonly label: string;
  /** 形。 */
  readonly model: EnemyModelKind;
  /** 耐久力。 */
  readonly hp: number;
  /** 当たり判定の半径。 */
  readonly radius: number;
  /** 得点。 */
  readonly score: number;
  /** 同時に何発までロックオンできるか。 */
  readonly maxLocks: number;
  /** 撃ち方。撃たない敵は null。 */
  readonly fire: FirePattern | null;
  /** 表示の大きさ。 */
  readonly scale: number;
  /** 体当たりのダメージ。 */
  readonly ram: number;
  /** 噴射口の位置（表示の大きさを掛ける前）。 */
  readonly engines: readonly (readonly [number, number, number])[];
}

/** 種類ごとの性能。 */
export const ENEMY_SPECS: Readonly<Record<EnemyKind, EnemySpec>> = {
  drone: {
    label: '偵察機',
    model: 'drone',
    hp: 18,
    radius: 3.4,
    score: 100,
    maxLocks: 1,
    fire: { shot: 'aimed', first: 1.9, interval: 3.4, burst: 1, gap: 0.2 },
    scale: 1.15,
    ram: 16,
    engines: [[0, 0, 1.7]],
  },
  fighter: {
    label: '戦闘機',
    model: 'fighter',
    hp: 36,
    radius: 4.4,
    score: 200,
    maxLocks: 1,
    fire: { shot: 'aimed', first: 1.7, interval: 2.7, burst: 3, gap: 0.15 },
    scale: 1.15,
    ram: 22,
    engines: [
      [-0.62, 0.08, 3.8],
      [0.62, 0.08, 3.8],
    ],
  },
  lancer: {
    label: '迎撃機',
    model: 'lancer',
    hp: 52,
    radius: 4.4,
    score: 350,
    maxLocks: 2,
    fire: { shot: 'spread', first: 1.5, interval: 2.6, burst: 1, gap: 0.2 },
    scale: 1.1,
    ram: 24,
    engines: [[0, 0, 3.9]],
  },
  gunship: {
    label: '攻撃機',
    model: 'gunship',
    hp: 330,
    radius: 9,
    score: 1200,
    maxLocks: 6,
    fire: { shot: 'homing', first: 2.2, interval: 3.6, burst: 2, gap: 0.4 },
    scale: 1.25,
    ram: 32,
    engines: [
      [-6.8, -0.5, 6.4],
      [6.8, -0.5, 6.4],
      [-1.2, 0.3, 9.5],
      [1.2, 0.3, 9.5],
    ],
  },
  turret: {
    label: '砲台',
    model: 'turretHead',
    hp: 58,
    radius: 4.6,
    score: 250,
    maxLocks: 2,
    fire: { shot: 'aimed', first: 0.9, interval: 2.3, burst: 2, gap: 0.18 },
    scale: 1.15,
    ram: 22,
    engines: [],
  },
  mine: {
    label: '機雷',
    model: 'mine',
    hp: 14,
    radius: 3.4,
    score: 60,
    maxLocks: 1,
    fire: null,
    scale: 1.3,
    ram: 26,
    engines: [],
  },
};

/** 撃つタイミングを管理する。 */
export class FireControl {
  /** 次に撃つまでの時間（秒）。 */
  private wait: number;
  /** 続けて撃つ残りの数。 */
  private left: number;

  /**
   * @param pattern 撃ち方
   * @param rate 撃つ頻度の倍率
   * @param offset 編隊の中でずらす時間（秒）
   */
  constructor(
    private readonly pattern: FirePattern,
    private readonly rate: number,
    offset = 0,
  ) {
    this.wait = pattern.first / rate + offset;
    this.left = pattern.burst;
  }

  /**
   * 時間を進める。
   * @param dt 経過秒数
   * @returns 今撃つか
   */
  update(dt: number): boolean {
    this.wait -= dt;
    if (this.wait > 0) return false;
    this.left--;
    if (this.left > 0) {
      this.wait += this.pattern.gap;
    } else {
      this.left = this.pattern.burst;
      this.wait += this.pattern.interval / this.rate;
    }
    // 処理落ちの後にまとめて撃たないようにする
    this.wait = Math.max(this.wait, 0.02);
    return true;
  }
}
