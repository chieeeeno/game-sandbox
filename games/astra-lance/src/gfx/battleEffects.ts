/** 爆発・火花・揺れなど、戦闘の演出を実際の描画と音に変える。 */
import { Color, Vector3 } from 'three';
import type { SoundId } from '../audio/soundIds';
import { clamp, Random } from '../core/math';
import type { Effects } from '../game/effects';
import type { Graphics } from './graphics';
import { ParticleKind } from './particles';

/** 音を鳴らす相手。 */
export interface SoundOutput {
  /**
   * 効果音を鳴らす。
   * @param id 音の名前
   * @param volume 音量（0〜1）
   * @param pan 左右の位置（-1〜1）
   * @param pitch 高さの倍率
   */
  play(id: SoundId, volume: number, pan: number, pitch: number): void;
}

/** 揺れを伝える相手。 */
export interface ShakeOutput {
  /**
   * 画面を揺らす。
   * @param amount 強さ（0〜1）
   */
  shake(amount: number): void;
}

/** 演出で使う色。1 より大きい値は、にじんで光る。 */
const COLORS = {
  flash: new Color(7, 5.4, 3.6),
  flame: new Color(3.6, 1.25, 0.26),
  ember: new Color(0.42, 0.06, 0.015),
  spark: new Color(5, 2.7, 0.9),
  sparkEnd: new Color(1.3, 0.2, 0.04),
  smoke: new Color(0.11, 0.1, 0.105),
  smokeEnd: new Color(0.018, 0.018, 0.022),
  wave: new Color(1.5, 0.95, 0.6),
  hit: new Color(2.6, 3.8, 4.6),
  hitEnd: new Color(0.2, 0.7, 1.4),
  black: new Color(0, 0, 0),
  light: new Color(1, 0.62, 0.3),
} as const;

/** 戦闘の演出。 */
export class BattleEffects implements Effects {
  /** ばらつきを作る乱数。 */
  private readonly random = new Random(8086);
  /** 計算用の一時領域。 */
  private readonly velocity = new Vector3();
  /** 計算用の一時領域。 */
  private readonly offset = new Vector3();
  /** 計算用の一時領域。 */
  private readonly place = new Vector3();
  /** 止まっている物の速度。 */
  private readonly still = new Vector3();

  /**
   * @param gfx 描画
   * @param audio 音を鳴らす相手
   * @param rig 揺れを伝える相手
   */
  constructor(
    private readonly gfx: Graphics,
    private readonly audio: SoundOutput,
    private readonly rig: ShakeOutput,
  ) {}

  /**
   * ランダムな向きを作る。
   * @param length 長さ
   * @returns 向き（次に呼ぶと上書きされる）
   */
  private scatter(length: number): Vector3 {
    const r = this.random;
    return this.offset.set(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize().multiplyScalar(length);
  }

  /** @inheritdoc */
  explosion(position: Vector3, size: number, velocity: Vector3 = this.still): void {
    const { particles, debris } = this.gfx;
    const r = this.random;
    const n = clamp(size, 1, 90);
    const rich = this.gfx.profile.particles / 5200;
    particles.emit({
      kind: ParticleKind.glow,
      position,
      velocity: this.velocity.copy(velocity).multiplyScalar(0.8),
      life: 0.2 + n * 0.004,
      sizeStart: n * 2.2,
      sizeEnd: n * 5,
      colorStart: COLORS.flash,
      colorEnd: COLORS.flame,
    });
    particles.emit({
      kind: ParticleKind.star,
      position,
      velocity: this.velocity,
      life: 0.26,
      sizeStart: n * 3,
      sizeEnd: n * 7,
      colorStart: COLORS.flash,
      colorEnd: COLORS.flame,
      rotation: r.range(0, 3),
    });
    const flames = Math.round(clamp(6 + n * 1.1, 6, 30) * clamp(rich, 0.5, 1.3));
    for (let i = 0; i < flames; i++) {
      this.velocity.copy(velocity).multiplyScalar(0.8).add(this.scatter(n * r.range(0.6, 3.4)));
      particles.emit({
        kind: ParticleKind.fire,
        position: this.place.copy(position).add(this.scatter(n * r.range(0, 0.55))),
        velocity: this.velocity,
        life: r.range(0.45, 1.05) * (0.85 + n * 0.018),
        sizeStart: n * r.range(0.4, 0.85),
        sizeEnd: n * r.range(1.2, 2.3),
        colorStart: COLORS.flame,
        colorEnd: COLORS.ember,
        drag: 1.9,
        rotation: r.range(0, 6),
        delay: r.range(0, 0.09),
      });
    }
    const sparks = Math.round(clamp(8 + n * 2, 8, 44) * clamp(rich, 0.4, 1.3));
    for (let i = 0; i < sparks; i++) {
      this.velocity.copy(velocity).multiplyScalar(0.8).add(this.scatter(r.range(22, 60) + n * r.range(2, 8)));
      particles.emit({
        kind: ParticleKind.spark,
        position,
        velocity: this.velocity,
        life: r.range(0.35, 1),
        sizeStart: r.range(0.14, 0.3) + n * 0.008,
        sizeEnd: 0.04,
        colorStart: COLORS.spark,
        colorEnd: COLORS.sparkEnd,
        drag: 1.1,
        stretch: 0.035,
      });
    }
    const smokes = Math.round(clamp(2 + n * 0.5, 2, 14) * clamp(rich, 0.3, 1.2));
    for (let i = 0; i < smokes; i++) {
      this.velocity.copy(velocity).multiplyScalar(0.7).add(this.scatter(n * r.range(0.5, 1.8)));
      particles.emit({
        kind: ParticleKind.smoke,
        position: this.place.copy(position).add(this.scatter(n * 0.5)),
        velocity: this.velocity,
        life: r.range(1.1, 2.3),
        sizeStart: n * r.range(0.6, 1),
        sizeEnd: n * r.range(2, 3.4),
        colorStart: COLORS.smoke,
        colorEnd: COLORS.smokeEnd,
        drag: 1.4,
        rotation: r.range(0, 6),
        delay: 0.1,
      });
    }
    if (n > 3) {
      particles.emit({
        kind: ParticleKind.ring,
        position,
        velocity: this.velocity.copy(velocity).multiplyScalar(0.8),
        life: 0.5 + n * 0.012,
        sizeStart: n * 0.8,
        sizeEnd: n * 7,
        colorStart: COLORS.wave,
        colorEnd: COLORS.sparkEnd,
      });
    }
    debris.burst(position, this.velocity.copy(velocity).multiplyScalar(0.85), Math.round(clamp(2 + n, 3, 26)), 9 + n * 2.2, 0.3 + n * 0.09);
    this.gfx.flash(position, COLORS.light, 1100 * n, 0.45 + n * 0.012);
    this.sound(n < 5 ? 'explosionSmall' : n < 16 ? 'explosionMedium' : 'explosionLarge', position, clamp(0.45 + n * 0.04, 0.45, 1), r.range(0.9, 1.1));
    this.shake(clamp(n * 0.028, 0.03, 0.6), position);
  }

  /** @inheritdoc */
  impact(position: Vector3, strength: number): void {
    const { particles } = this.gfx;
    particles.emit({
      kind: ParticleKind.star,
      position,
      velocity: this.still,
      life: 0.09 + strength * 0.03,
      sizeStart: 1.1 * strength,
      sizeEnd: 2.6 * strength,
      colorStart: COLORS.hit,
      colorEnd: COLORS.hitEnd,
      rotation: this.random.range(0, 3),
    });
    const count = Math.round(2 + strength * 3);
    for (let i = 0; i < count; i++) {
      particles.emit({
        kind: ParticleKind.spark,
        position,
        velocity: this.scatter(this.random.range(14, 46) * Math.sqrt(strength)),
        life: this.random.range(0.12, 0.34),
        sizeStart: 0.13,
        sizeEnd: 0.03,
        colorStart: COLORS.hit,
        colorEnd: COLORS.hitEnd,
        drag: 2,
        stretch: 0.03,
      });
    }
  }

  /** @inheritdoc */
  sound(id: SoundId, position: Vector3 | null = null, volume = 1, pitch = 1): void {
    if (!position) {
      this.audio.play(id, volume, 0, pitch);
      return;
    }
    // 遠いほど小さく、画面の左右に合わせて鳴らす
    const local = this.offset.copy(position).applyMatrix4(this.gfx.camera.matrixWorldInverse);
    const distance = local.length();
    const loudness = volume / (1 + (distance / 150) ** 1.6);
    if (loudness < 0.02) return;
    this.audio.play(id, loudness, clamp((local.x / Math.max(distance, 1)) * 0.8, -0.8, 0.8), pitch);
  }

  /** @inheritdoc */
  shake(amount: number, position?: Vector3): void {
    if (!position) {
      this.rig.shake(amount);
      return;
    }
    const distance = position.distanceTo(this.gfx.camera.position);
    this.rig.shake(amount / (1 + (distance / 70) ** 1.7));
  }
}
