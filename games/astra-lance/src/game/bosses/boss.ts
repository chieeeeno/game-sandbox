/** ボスに共通の部品と約束。 */
import type { Object3D } from 'three';
import { Vector3 } from 'three';
import { clamp } from '../../core/math';
import type { BeamOutput } from './laser';
import type { SharedTextures } from '../../gfx/textures';
import type { Obstacle } from '../collision';
import type { HitKind, Target } from '../target';
import type { World } from '../world';

/** ボスの、撃って壊せる部品。 */
export class BossPart implements Target {
  /** 位置。ボスの動きに合わせて書き換える。 */
  readonly position = new Vector3();
  /** 速度。 */
  readonly velocity = new Vector3();
  /** 残りの耐久力。 */
  hp: number;
  /** 攻撃が通る状態か。false の間は弾かれる。 */
  vulnerable = true;
  /** 当たり判定そのものを消しているか。 */
  hidden = false;
  /** 被弾の点滅の強さ。 */
  flash = 0;
  /** 装甲に弾かれたか。読み取った側が false に戻す。 */
  ricochet = false;

  /**
   * @param name 部品の名前
   * @param maxHp 耐久力
   * @param radius 当たり判定の半径
   * @param maxLocks 同時にロックオンできる数
   * @param score 壊したときの得点
   */
  constructor(
    readonly name: string,
    readonly maxHp: number,
    readonly radius: number,
    readonly maxLocks: number,
    readonly score: number,
  ) {
    this.hp = maxHp;
  }

  /** 生きているか。隠れている間も弾は当たらない。 */
  get alive(): boolean {
    return this.hp > 0 && !this.hidden;
  }

  /** 壊されたか。 */
  get destroyed(): boolean {
    return this.hp <= 0;
  }

  /** ロックオンできるか。 */
  get lockable(): boolean {
    return this.vulnerable && !this.hidden;
  }

  /** 残りの耐久力の割合。 */
  get ratio(): number {
    return clamp(this.hp / this.maxHp, 0, 1);
  }

  /** @inheritdoc */
  hit(damage: number, _at: Vector3, kind: HitKind): void {
    if (this.destroyed || this.hidden || kind === 'ram') return;
    if (!this.vulnerable) {
      this.ricochet = true;
      return;
    }
    this.hp = Math.max(0, this.hp - damage);
    this.flash = 1;
  }

  /**
   * 点滅を収める。
   * @param dt 経過秒数
   */
  fade(dt: number): void {
    this.flash = Math.max(0, this.flash - dt * 9);
  }
}

/**
 * 複数の部品をまとめた、残りの耐久力の割合を求める。
 * @param parts 部品
 * @returns 0〜1
 */
export function partsRatio(parts: readonly BossPart[]): number {
  const total = parts.reduce((sum, part) => sum + part.maxHp, 0);
  return total > 0 ? parts.reduce((sum, part) => sum + part.hp, 0) / total : 0;
}

/** 決められた順番で攻撃を繰り返すための時計。 */
export class AttackTimer {
  /** 次の攻撃までの時間（秒）。 */
  private wait: number;

  /**
   * @param interval 攻撃の間隔（秒）
   * @param first 最初の攻撃までの時間（秒）
   */
  constructor(
    public interval: number,
    first = interval,
  ) {
    this.wait = first;
  }

  /**
   * 時間を進める。
   * @param dt 経過秒数
   * @returns 今攻撃するか
   */
  update(dt: number): boolean {
    this.wait -= dt;
    if (this.wait > 0) return false;
    this.wait = Math.max(0.01, this.wait + this.interval);
    return true;
  }

  /**
   * 次の攻撃までの時間を決め直す。
   * @param wait 時間（秒）
   */
  delay(wait: number): void {
    this.wait = wait;
  }
}

/** ボスを作るのに必要なもの。 */
export interface BossContext {
  /** 使い回す模様。 */
  readonly textures: SharedTextures;
  /** 光の帯を足す先。 */
  readonly beams: BeamOutput;
  /** 細かい凹凸を付けるか。 */
  readonly bump: boolean;
  /** 細かい部品の量（1 が標準）。 */
  readonly density: number;
  /** 戦域の中心。 */
  readonly center: Vector3;
  /** 戦域の半径。 */
  readonly radius: number;
}

/** 親の動きに付いていく部品。 */
export class MountedPart {
  /** 1 つ前のフレームの位置。 */
  private readonly before = new Vector3();
  /** 位置を一度でも決めたか。 */
  private placed = false;

  /**
   * @param part 撃てる部品
   * @param local 親を基準にした位置
   */
  constructor(
    readonly part: BossPart,
    readonly local: Vector3,
  ) {}

  /**
   * 親の現在の位置に合わせて、部品の位置と速度を更新する。
   * @param parent 親の表示物（matrixWorld が最新であること）
   * @param dt 経過秒数
   */
  follow(parent: Object3D, dt: number): void {
    const { position, velocity } = this.part;
    position.copy(this.local).applyMatrix4(parent.matrixWorld);
    if (this.placed && dt > 0) velocity.copy(position).sub(this.before).divideScalar(dt);
    this.before.copy(position);
    this.placed = true;
  }
}

/** ボス。 */
export interface Boss {
  /** 場面に置く表示物。 */
  readonly object: Object3D;
  /** 撃てる部品。 */
  readonly targets: readonly Target[];
  /** 残りの耐久力の割合（0〜1）。 */
  readonly ratio: number;
  /** 倒されたか。 */
  readonly defeated: boolean;
  /** カメラや操縦の補助が注目する場所。 */
  readonly focus: Vector3;
  /** おおよその大きさ。登場の演出でカメラの距離を決める。 */
  readonly size: number;
  /** ぶつかると危ない部分。ボスの動きに合わせて位置が変わる。 */
  readonly obstacles: readonly Obstacle[];
  /**
   * 1 フレーム分動かす。
   * @param dt 経過秒数
   * @param world 戦場
   * @param active 攻撃してよいか。登場の演出の間は false
   */
  update(dt: number, world: World, active: boolean): void;
  /**
   * 倒された後の、崩れていく様子を進める。
   * @param dt 経過秒数
   * @param world 戦場
   * @returns 演出が終わったか
   */
  collapse(dt: number, world: World): boolean;
  /**
   * 段階が進んだときの無線を取り出す。取り出すと消える。
   * @returns 無線の内容。なければ null
   */
  takeMessage(): string | null;
  /** 使い終わった資源を解放する。 */
  dispose(): void;
}
