/** 遠くで撃ち合う艦隊。砲火と小さな爆発を散らして、大きな戦いの中にいる感じを出す。 */
import { Color, Vector3 } from 'three';
import { Random } from '../../core/math';
import { BeamStyle } from '../beams';
import type { Graphics } from '../graphics';
import { ParticleKind } from '../particles';

/** 撃ち合いに加わる艦。 */
export interface Combatant {
  /** 位置。 */
  readonly position: Vector3;
  /** 艦のおおよその大きさ。 */
  readonly size: number;
  /** 味方か。 */
  readonly ally: boolean;
}

/** 飛んでいる砲火。 */
interface Volley {
  /** 始点。 */
  readonly from: Vector3;
  /** 終点。 */
  readonly to: Vector3;
  /** 撃ってからの時間（秒）。 */
  age: number;
  /** 続く時間（秒）。 */
  readonly life: number;
  /** 味方の砲火か。 */
  readonly ally: boolean;
  /** 当たるか。外れた砲火は爆発しない。 */
  readonly lands: boolean;
}

/** 味方の砲火の色。 */
const ALLY_FIRE = new Color(0.45, 1.1, 2.6);
/** 敵の砲火の色。 */
const ENEMY_FIRE = new Color(2.8, 0.45, 0.35);
/** 爆発の色。 */
const BLAST = new Color(4, 1.8, 0.6);
/** 消えていく爆発の色。 */
const EMBER = new Color(0.5, 0.08, 0.02);
/** 止まっている物の速度。 */
const STILL = new Vector3();

/** 艦隊どうしの撃ち合い。 */
export class Skirmish {
  /** 飛んでいる砲火。 */
  private readonly volleys: Volley[] = [];
  /** ばらつきを作る乱数。 */
  private readonly random = new Random(1066);
  /** 次に撃つまでの時間（秒）。 */
  private wait = 0;
  /** 計算用の一時領域。 */
  private readonly a = new Vector3();
  /** 計算用の一時領域。 */
  private readonly b = new Vector3();

  /**
   * @param gfx 描画
   * @param ships 撃ち合う艦
   * @param interval 砲火のおおよその間隔（秒）
   */
  constructor(
    private readonly gfx: Graphics,
    private readonly ships: readonly Combatant[],
    private readonly interval: number,
  ) {}

  /**
   * 1 フレーム分進める。
   * @param dt 経過秒数
   * @param viewer 見ている場所。近くの艦だけを撃ち合わせる
   */
  update(dt: number, viewer: Vector3): void {
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = this.random.range(0.4, 1.6) * this.interval;
      this.fire(viewer);
    }
    const { beams, particles } = this.gfx;
    for (let i = this.volleys.length - 1; i >= 0; i--) {
      const volley = this.volleys[i] as Volley;
      volley.age += dt;
      const t = volley.age / volley.life;
      if (t >= 1) {
        if (volley.lands) {
          for (let k = 0; k < 3; k++) {
            particles.emit({
              kind: k === 0 ? ParticleKind.glow : ParticleKind.fire,
              position: this.a.copy(volley.to).addScalar(this.random.range(-4, 4)),
              velocity: STILL,
              life: 0.5 + k * 0.4,
              sizeStart: 8,
              sizeEnd: 22,
              colorStart: BLAST,
              colorEnd: EMBER,
              rotation: this.random.range(0, 6),
            });
          }
        }
        this.volleys.splice(i, 1);
        continue;
      }
      // 始点から終点へ、短い光の筋が走る
      this.a.lerpVectors(volley.from, volley.to, Math.max(0, t * 1.25 - 0.25));
      this.b.lerpVectors(volley.from, volley.to, Math.min(1, t * 1.25));
      beams.add(this.a, this.b, 1.3, volley.ally ? ALLY_FIRE : ENEMY_FIRE, 1.1, BeamStyle.bolt);
    }
  }

  /**
   * 近くの艦から相手の艦へ撃つ。
   * @param viewer 見ている場所
   */
  private fire(viewer: Vector3): void {
    const near = this.ships.filter((ship) => ship.position.distanceTo(viewer) < 1900);
    if (near.length === 0 || this.volleys.length > 40) return;
    const from = this.random.pick(near);
    const enemies = near.filter((ship) => ship.ally !== from.ally);
    if (enemies.length === 0) return;
    const to = this.random.pick(enemies);
    const lands = this.random.chance(0.6);
    const count = this.random.int(2, 4);
    for (let i = 0; i < count; i++) {
      const jitter = (size: number): number => this.random.range(-0.32, 0.32) * size;
      const start = from.position.clone().add(new Vector3(jitter(from.size * 0.4), jitter(from.size * 0.3), jitter(from.size)));
      const end = to.position.clone().add(new Vector3(jitter(to.size * 0.4), jitter(to.size * 0.3), jitter(to.size)));
      if (!lands) end.add(end.clone().sub(start).setLength(500));
      this.volleys.push({
        from: start,
        to: end,
        age: -i * 0.09,
        life: start.distanceTo(end) / 900,
        ally: from.ally,
        lands,
      });
    }
  }
}
