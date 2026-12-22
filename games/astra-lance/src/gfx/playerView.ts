/** 自機の表示。翼の動き・噴射炎・翼の先の軌跡・被弾時の防御膜を受け持つ。 */
import { Color, Group, Mesh, SphereGeometry, Vector3 } from 'three';
import { clamp, damp } from '../core/math';
import type { Player } from '../game/player';
import { BeamStyle } from './beams';
import type { Graphics } from './graphics';
import { HullMaterial, ShieldMaterial } from './materials';
import { ParticleKind } from './particles';
import { buildPlayerBody, buildPlayerWing, PLAYER_ENGINE, PLAYER_WING_ROOT } from './ships';
import type { Trail } from './trails';

/** 噴射炎の色。 */
const FLAME = new Color(0.3, 0.85, 1.6);
/** 加速中の噴射炎の色。 */
const BOOST_FLAME = new Color(0.75, 0.9, 2.4);
/** 翼の先の軌跡の色。 */
const WINGTIP = new Color(0.45, 0.8, 1.2);
/** 銃口の光の色。 */
const MUZZLE = new Color(1.6, 3.6, 4.4);
/** 消えていくときの色。 */
const FADE = new Color(0, 0.1, 0.2);

/** 自機の表示。 */
export class PlayerView {
  /** 場面に置く表示物。 */
  readonly object = new Group();
  /** 装甲の質感。 */
  private readonly material: HullMaterial;
  /** 左右の主翼（右、左の順）。 */
  private readonly wings: Mesh[] = [];
  /** 防御膜。 */
  private readonly shield: Mesh<SphereGeometry, ShieldMaterial>;
  /** 防御膜の明るさ。 */
  private shieldPower = 0;
  /** 翼の開き具合。 */
  private sweep = 0;
  /** 翼の先の軌跡（右、左の順）。 */
  private trails: Trail[] = [];
  /** 計算用の一時領域。 */
  private readonly a = new Vector3();
  /** 計算用の一時領域。 */
  private readonly b = new Vector3();

  /**
   * @param gfx 描画
   */
  constructor(private readonly gfx: Graphics) {
    this.material = new HullMaterial(gfx.textures, {
      tile: 9,
      panel: 0.6,
      bump: gfx.profile.bump,
      rim: 0x9fd0ff,
      rimPower: 0.5,
      reflection: 1.2,
    });
    const body = new Mesh(buildPlayerBody(), this.material);
    body.castShadow = body.receiveShadow = true;
    this.object.add(body);
    const wingGeometry = buildPlayerWing();
    for (const side of [1, -1]) {
      const wing = new Mesh(wingGeometry, this.material);
      wing.scale.x = side;
      wing.position.set(PLAYER_WING_ROOT[0] * side, PLAYER_WING_ROOT[1], PLAYER_WING_ROOT[2]);
      wing.castShadow = wing.receiveShadow = true;
      this.wings.push(wing);
      this.object.add(wing);
    }
    this.shield = new Mesh(new SphereGeometry(1, 32, 20), new ShieldMaterial(0x59c8ff, 9));
    this.shield.scale.set(6.4, 3.2, 7.6);
    this.shield.visible = false;
    this.object.add(this.shield);
  }

  /**
   * 被弾した方向に防御膜を光らせる。
   * @param from 弾が来た場所。分からないときは null
   */
  showHit(from: Vector3 | null): void {
    this.shieldPower = 1;
    this.a.copy(from ?? this.b.set(0, 0, -1).add(this.object.position)).sub(this.object.position);
    this.shield.material.hit(this.a.applyQuaternion(this.object.quaternion.clone().invert()));
  }

  /**
   * 自機の状態に合わせて表示を更新する。
   * @param dt 経過秒数
   * @param player 自機
   * @param muzzleFlash 銃口の光の強さ
   * @param carrier 自機の前進の速度
   */
  update(dt: number, player: Player, muzzleFlash: number, carrier: Vector3): void {
    this.object.visible = player.alive;
    this.object.position.copy(player.position);
    this.object.quaternion.copy(player.quaternion);
    // 無敵の間は点滅させる
    this.material.flash = player.invulnerable > 0 ? 0.1 + 0.16 * Math.max(0, Math.sin(this.gfx.time * 34)) : 0;

    // 加速すると翼を後ろへたたみ、減速すると広げる
    this.sweep = damp(this.sweep, player.thrust > 0 ? player.thrust * 0.55 : player.thrust * 0.24, 7, dt);
    this.wings.forEach((wing, i) => {
      wing.rotation.y = -this.sweep * (i === 0 ? 1 : -1);
      wing.rotation.z = (i === 0 ? 1 : -1) * (0.02 + clamp(player.bank * (i === 0 ? 1 : -1), -0.12, 0.12) * 0.5);
    });

    this.shieldPower = Math.max(0, this.shieldPower - dt * 1.7);
    this.shield.visible = this.shieldPower > 0.01;
    this.shield.material.strength = this.shieldPower * 1.5;
    this.shield.material.advance(dt);
    if (!player.alive) {
      this.releaseTrails();
      return;
    }

    this.drawFlames(player);
    this.drawTrails(player);
    if (muzzleFlash > 0.9) this.drawMuzzle(player, carrier);
  }

  /**
   * 噴射炎を描く。
   * @param player 自機
   */
  private drawFlames(player: Player): void {
    const { beams } = this.gfx;
    const power = 1 + player.thrust * 1.1;
    const length = 4.6 + Math.max(0, player.thrust) * 9 + Math.min(0, player.thrust) * 4;
    const color = player.boosting ? BOOST_FLAME : FLAME;
    for (const side of [1, -1]) {
      this.a.set(PLAYER_ENGINE[0] * side, PLAYER_ENGINE[1], PLAYER_ENGINE[2]);
      this.b.copy(this.a).setZ(this.a.z + length);
      this.a.applyQuaternion(player.quaternion).add(player.position);
      this.b.applyQuaternion(player.quaternion).add(player.position);
      beams.add(this.a, this.b, 0.62, color, power, BeamStyle.flame);
    }
  }

  /**
   * 翼の先の軌跡を伸ばす。
   * @param player 自機
   */
  private drawTrails(player: Player): void {
    if (this.trails.length === 0) {
      this.trails = [1, -1].map(() => this.gfx.trails.create({ color: WINGTIP, width: 0.1, life: 0.5 }));
    }
    const effort = clamp(Math.abs(player.bank) * 1.1 + Math.max(0, player.thrust) + (player.rolling ? 1 : 0), 0.06, 0.85);
    this.trails.forEach((trail, i) => {
      const side = i === 0 ? 1 : -1;
      this.a.set(4.14, -0.16, -0.6).applyAxisAngle(this.b.set(0, 1, 0), -this.sweep);
      this.a.set((this.a.x + PLAYER_WING_ROOT[0]) * side, this.a.y + PLAYER_WING_ROOT[1], this.a.z + PLAYER_WING_ROOT[2]);
      trail.extend(this.a.applyQuaternion(player.quaternion).add(player.position));
      trail.opacity = effort;
    });
  }

  /**
   * 銃口の光を描く。
   * @param player 自機
   * @param carrier 自機の前進の速度
   */
  private drawMuzzle(player: Player, carrier: Vector3): void {
    for (const side of [1, -1]) {
      this.a.set(1.05 * side, -0.36, -3.6).applyQuaternion(player.quaternion).add(player.position);
      this.gfx.particles.emit({
        kind: ParticleKind.star,
        position: this.a,
        velocity: carrier,
        life: 0.05,
        sizeStart: 1,
        sizeEnd: 1.6,
        colorStart: MUZZLE,
        colorEnd: FADE,
        rotation: this.gfx.time * 50,
      });
    }
  }

  /** 軌跡を伸ばすのをやめる。場面が変わるときにも呼ぶ。 */
  releaseTrails(): void {
    for (const trail of this.trails) trail.release();
    this.trails = [];
  }
}
