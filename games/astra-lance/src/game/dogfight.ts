/** ボス戦で飛び回る敵機の判断。攻撃と離脱を繰り返す。 */
import { Vector3 } from 'three';
import type { Random } from '../core/math';
import { rotateTowards } from './homing';

/** 計算用の一時領域。 */
const wanted = new Vector3();

/** 飛び回る敵機の判断。 */
export class DogfightBrain {
  /** 現在の行動。 */
  state: 'attack' | 'break' = 'attack';
  /** 現在の行動を続けている時間（秒）。 */
  private elapsed = 0;
  /** 離脱するときに向かう場所。 */
  private readonly goal = new Vector3();
  /** 離脱を続ける時間（秒）。 */
  private breakTime = 3;

  /**
   * @param center 戦域の中心
   * @param radius 戦域の半径
   * @param random 乱数
   */
  constructor(
    private readonly center: Vector3,
    private readonly radius: number,
    private readonly random: Random,
  ) {}

  /** 現在の行動での速さ。 */
  get speed(): number {
    return this.state === 'attack' ? 74 : 104;
  }

  /**
   * 次の向きを決める。
   * @param dt 経過秒数
   * @param position 自分の位置
   * @param heading 自分の向き（長さ 1）。この値を書き換える
   * @param player 自機の位置
   */
  update(dt: number, position: Vector3, heading: Vector3, player: Vector3): void {
    this.elapsed += dt;
    const distance = position.distanceTo(player);
    if (this.state === 'attack') {
      wanted.copy(player).sub(position).normalize();
      if (distance < 62 || this.elapsed > 8) this.breakAway();
    } else {
      wanted.copy(this.goal).sub(position).normalize();
      if (this.elapsed > this.breakTime || position.distanceTo(this.goal) < 40) {
        this.state = 'attack';
        this.elapsed = 0;
      }
    }
    rotateTowards(heading, wanted, (this.state === 'attack' ? 1.15 : 1.7) * dt);
  }

  /**
   * 今撃てば当たりそうかを判断する。
   * @param position 自分の位置
   * @param heading 自分の向き
   * @param player 自機の位置
   * @returns 撃ってよいか
   */
  canFire(position: Vector3, heading: Vector3, player: Vector3): boolean {
    wanted.copy(player).sub(position);
    const distance = wanted.length();
    return this.state === 'attack' && distance < 280 && distance > 40 && heading.dot(wanted) / distance > 0.95;
  }

  /** 攻撃をやめて、戦域の中の別の場所へ向かう。 */
  private breakAway(): void {
    this.state = 'break';
    this.elapsed = 0;
    this.breakTime = this.random.range(2.2, 4);
    const r = this.random;
    this.goal
      .set(r.range(-1, 1), r.range(-0.6, 0.6), r.range(-1, 1))
      .normalize()
      .multiplyScalar(this.radius * r.range(0.45, 0.8))
      .add(this.center);
  }
}
