/** 溜めてから放つ太いレーザー。ボスの大技に使う。 */
import { Vector3 } from 'three';
import type { Color } from 'three';
import type { BeamBatch } from '../../gfx/beams';
import { BeamStyle } from '../../gfx/beams';
import { segmentSphere } from '../collision';
import { PLAYER } from '../balance';
import type { World } from '../world';

/** 光の帯を足せる相手。テストでは代わりを使う。 */
export type BeamOutput = Pick<BeamBatch, 'add'>;

/** レーザーの性能。 */
export interface LaserSpec {
  /** 溜める時間（秒）。この間は細い予告の線が出る。 */
  readonly charge: number;
  /** 撃ち続ける時間（秒）。 */
  readonly fire: number;
  /** 太さ。 */
  readonly width: number;
  /** 長さ。 */
  readonly length: number;
  /** 威力。 */
  readonly damage: number;
  /** 色。 */
  readonly color: Color;
}

/** 計算用の一時領域。 */
const end = new Vector3();

/** 溜めてから放つレーザー。 */
export class LaserCannon {
  /** 撃つ位置。 */
  readonly origin = new Vector3();
  /** 撃つ向き（長さ 1）。 */
  readonly direction = new Vector3(0, 0, -1);
  /** 状態。 */
  state: 'idle' | 'charge' | 'fire' = 'idle';
  /** 現在の状態が始まってからの時間（秒）。 */
  private time = 0;

  /**
   * @param spec 性能
   */
  constructor(readonly spec: LaserSpec) {}

  /** 溜めを始める。すでに動いているときは何もしない。
   * @param world 戦場
   */
  start(world: World): void {
    if (this.state !== 'idle') return;
    this.state = 'charge';
    this.time = 0;
    world.effects.sound('charge', this.origin, 1.4);
  }

  /** 途中でやめる。 */
  cancel(): void {
    this.state = 'idle';
  }

  /**
   * 1 フレーム分進めて、描画と当たり判定を行う。
   * @param dt 経過秒数
   * @param world 戦場
   * @param beams 光の帯を足す先
   */
  update(dt: number, world: World, beams: BeamOutput): void {
    if (this.state === 'idle') return;
    this.time += dt;
    const { spec } = this;
    end.copy(this.origin).addScaledVector(this.direction, spec.length);
    if (this.state === 'charge') {
      const t = this.time / spec.charge;
      // 細い予告の線と、砲口で大きくなる光
      beams.add(this.origin, end, 0.35 + t * 0.4, spec.color, 0.25 + t * 0.5, BeamStyle.laser);
      beams.add(this.origin, this.origin, spec.width * (0.4 + t * 1.3), spec.color, 0.5 + t * 1.5, BeamStyle.bolt);
      if (this.time >= spec.charge) {
        this.state = 'fire';
        this.time = 0;
        world.effects.sound('beam', this.origin, 1.6);
        world.effects.shake(0.45, this.origin);
      }
      return;
    }
    const t = this.time / spec.fire;
    const width = spec.width * Math.min(1, t * 12) * Math.min(1, (1 - t) * 7);
    if (width > 0.05) {
      beams.add(this.origin, end, width * 1.9, spec.color, 0.8, BeamStyle.laser);
      beams.add(this.origin, end, width, spec.color, 1.6, BeamStyle.laser);
      beams.add(this.origin, this.origin, width * 2.4, spec.color, 1.8, BeamStyle.bolt);
      const { player } = world;
      if (!player.rolling && segmentSphere(this.origin, end, player.position, width * 0.75 + PLAYER.radius) >= 0) {
        world.damagePlayer(spec.damage, player.position);
      }
    }
    if (this.time >= spec.fire) this.state = 'idle';
  }
}
