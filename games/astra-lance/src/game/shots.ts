/** 弾の管理。使い終わった弾を使い回して、遊んでいる最中のメモリ確保を避ける。 */
import { Vector3 } from 'three';

/** どちらが撃ったか。 */
export type Side = 'player' | 'enemy';

/** 1 発の弾。 */
export interface Shot {
  /** 飛んでいるか。 */
  active: boolean;
  /** どちらが撃ったか。 */
  side: Side;
  /** 現在の位置。 */
  readonly position: Vector3;
  /** 1 つ前のフレームの位置。 */
  readonly previous: Vector3;
  /** 自機の前進を基準にした速度。 */
  readonly velocity: Vector3;
  /** 残りの寿命（秒）。 */
  life: number;
  /** 威力。 */
  damage: number;
  /** 当たり判定の半径。 */
  radius: number;
}

/** 弾をまとめて管理する。 */
export class ShotPool {
  /** すべての弾（飛んでいないものも含む）。 */
  readonly items: Shot[];
  /** 次に使う場所。 */
  private cursor = 0;

  /**
   * @param capacity 同時に飛ばせる数
   */
  constructor(capacity: number) {
    this.items = Array.from({ length: capacity }, () => ({
      active: false,
      side: 'player',
      position: new Vector3(),
      previous: new Vector3(),
      velocity: new Vector3(),
      life: 0,
      damage: 0,
      radius: 0,
    }));
  }

  /**
   * 弾を撃つ。
   * @param side どちらが撃ったか
   * @param position 位置
   * @param velocity 自機の前進を基準にした速度
   * @param damage 威力
   * @param life 寿命（秒）
   * @param radius 当たり判定の半径
   * @returns 撃った弾
   */
  spawn(side: Side, position: Vector3, velocity: Vector3, damage: number, life: number, radius: number): Shot {
    // 空きを探し、なければ最も古い弾を置き換える
    let index = this.cursor;
    for (let i = 0; i < this.items.length; i++) {
      const candidate = (this.cursor + i) % this.items.length;
      if (!(this.items[candidate] as Shot).active) {
        index = candidate;
        break;
      }
    }
    this.cursor = (index + 1) % this.items.length;
    const shot = this.items[index] as Shot;
    shot.active = true;
    shot.side = side;
    shot.position.copy(position);
    shot.previous.copy(position);
    shot.velocity.copy(velocity);
    shot.damage = damage;
    shot.life = life;
    shot.radius = radius;
    return shot;
  }

  /**
   * すべての弾を動かす。
   * @param dt 経過秒数
   * @param carrier 自機の前進の速度
   */
  update(dt: number, carrier: Vector3): void {
    for (const shot of this.items) {
      if (!shot.active) continue;
      shot.life -= dt;
      if (shot.life <= 0) {
        shot.active = false;
        continue;
      }
      shot.previous.copy(shot.position);
      shot.position.addScaledVector(shot.velocity, dt).addScaledVector(carrier, dt);
    }
  }

  /**
   * 弾を消す。
   * @param side 消す側。省略するとすべて消す
   */
  clear(side?: Side): void {
    for (const shot of this.items) if (!side || shot.side === side) shot.active = false;
  }

  /** 飛んでいる弾の数。 */
  get count(): number {
    return this.items.reduce((n, shot) => (shot.active ? n + 1 : n), 0);
  }
}
