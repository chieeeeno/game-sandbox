/** 弾・ミサイル・噴射炎など、戦場の動くものを毎フレーム描く。 */
import { Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { Random } from '../core/math';
import type { Missile } from '../game/missile';
import type { World } from '../game/world';
import { BeamStyle } from './beams';
import type { Graphics } from './graphics';
import { HullMaterial } from './materials';
import { ParticleKind } from './particles';
import { buildEnemy, buildPlayerMissile } from './ships';
import type { Trail } from './trails';

/** 自機の弾の色（機銃の段階ごと）。 */
const SHOT_COLORS = [new Color(0.3, 1.5, 1.8), new Color(0.35, 2.2, 1.0), new Color(2.4, 1.0, 2.9)] as const;
/** 敵の弾の色。 */
const ENEMY_SHOT = new Color(3.4, 0.42, 0.75);
/** 敵の噴射炎の色。 */
const ENEMY_FLAME = new Color(2.6, 0.38, 0.3);
/** 自機のミサイルの噴射炎の色。 */
const MISSILE_FLAME = new Color(1.4, 1.7, 2.4);
/** 自機のミサイルの軌跡の色。 */
const MISSILE_TRAIL = new Color(0.75, 0.9, 1.15);
/** 敵のミサイルの軌跡の色。 */
const ENEMY_TRAIL = new Color(1.5, 0.45, 0.35);
/** ミサイルの煙の色。 */
const PUFF = new Color(0.17, 0.18, 0.2);
/** 消えていく煙の色。 */
const PUFF_END = new Color(0.02, 0.02, 0.025);
/** 同時に描けるミサイルの数。 */
const MAX_MISSILES = 32;

/** 戦場の動くものを描く。 */
export class WorldRenderer {
  /** 場面に置く表示物。 */
  readonly group = new Group();
  /** 自機のミサイル。 */
  private readonly ours: InstancedMesh;
  /** 敵のミサイル。 */
  private readonly theirs: InstancedMesh;
  /** ミサイルごとの軌跡。 */
  private readonly trails = new Map<Missile, Trail>();
  /** ばらつきを作る乱数。 */
  private readonly random = new Random(555);
  /** 煙を出すまでの時間（秒）。 */
  private puffWait = 0;
  /** 計算用の一時領域。 */
  private readonly a = new Vector3();
  /** 計算用の一時領域。 */
  private readonly b = new Vector3();
  /** 計算用の一時領域。 */
  private readonly matrix = new Matrix4();
  /** 計算用の一時領域。 */
  private readonly rotation = new Quaternion();
  /** 計算用の一時領域。 */
  private readonly size = new Vector3(1, 1, 1);
  /** 前方の軸。 */
  private readonly front = new Vector3(0, 0, -1);

  /**
   * @param gfx 描画
   */
  constructor(private readonly gfx: Graphics) {
    const create = (geometry: ReturnType<typeof buildEnemy>, rim: number): InstancedMesh => {
      const mesh = new InstancedMesh(geometry, new HullMaterial(gfx.textures, { bump: false, panel: 0.3, rim, rimPower: 0.8 }), MAX_MISSILES);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
      return mesh;
    };
    this.ours = create(buildPlayerMissile(), 0x9fd0ff);
    this.theirs = create(buildEnemy('missile'), 0xff6a55);
  }

  /**
   * 戦場の状態に合わせて描く内容を並べる。
   * @param dt 経過秒数
   * @param world 戦場
   */
  update(dt: number, world: World): void {
    this.drawShots(world);
    this.drawEnemyFlames(world);
    this.drawMissiles(dt, world);
  }

  /**
   * 弾を並べる。
   * @param world 戦場
   */
  private drawShots(world: World): void {
    const { beams } = this.gfx;
    const color = SHOT_COLORS[world.player.gunLevel - 1] ?? SHOT_COLORS[0];
    for (const shot of world.shots.items) {
      if (!shot.active) continue;
      if (shot.side === 'player') {
        this.a.copy(shot.velocity).normalize().multiplyScalar(-7.5).add(shot.position);
        beams.add(this.a, shot.position, 0.36, color, 1.25, BeamStyle.bolt);
      } else {
        this.a.copy(shot.velocity).multiplyScalar(-0.012).add(shot.position);
        beams.add(this.a, shot.position, 1.55, ENEMY_SHOT, 1, BeamStyle.orb);
      }
    }
  }

  /**
   * 敵の噴射炎を並べる。
   * @param world 戦場
   */
  private drawEnemyFlames(world: World): void {
    const { beams } = this.gfx;
    for (const enemy of world.enemies) {
      if (!enemy.view.object.visible) continue;
      const { scale } = enemy.spec;
      for (const [x, y, z] of enemy.spec.engines) {
        this.a.set(x, y, z).multiplyScalar(scale).applyQuaternion(enemy.quaternion).add(enemy.position);
        this.b.set(x, y, z + 5.5).multiplyScalar(scale).applyQuaternion(enemy.quaternion).add(enemy.position);
        beams.add(this.a, this.b, 0.62 * scale, ENEMY_FLAME, 1.1, BeamStyle.flame);
      }
    }
  }

  /**
   * ミサイルの本体・噴射炎・軌跡・煙を並べる。
   * @param dt 経過秒数
   * @param world 戦場
   */
  private drawMissiles(dt: number, world: World): void {
    const { beams, trails, particles } = this.gfx;
    let ours = 0;
    let theirs = 0;
    this.puffWait -= dt;
    const puff = this.puffWait <= 0;
    if (puff) this.puffWait = 0.028;
    for (const missile of world.missiles) {
      if (!missile.alive) continue;
      const friendly = missile.side === 'player';
      this.rotation.setFromUnitVectors(this.front, missile.direction);
      this.matrix.compose(missile.position, this.rotation, this.size.setScalar(friendly ? 1.25 : 1.35));
      if (friendly && ours < MAX_MISSILES) this.ours.setMatrixAt(ours++, this.matrix);
      if (!friendly && theirs < MAX_MISSILES) this.theirs.setMatrixAt(theirs++, this.matrix);

      this.a.copy(missile.direction).multiplyScalar(-1.5).add(missile.position);
      this.b.copy(missile.direction).multiplyScalar(-6).add(missile.position);
      beams.add(this.a, this.b, 0.55, friendly ? MISSILE_FLAME : ENEMY_FLAME, 1.5, BeamStyle.flame);

      let trail = this.trails.get(missile);
      if (!trail) {
        trail = trails.create({
          color: friendly ? MISSILE_TRAIL : ENEMY_TRAIL,
          width: friendly ? 0.42 : 0.5,
          life: friendly ? 0.85 : 0.7,
        });
        this.trails.set(missile, trail);
      }
      trail.extend(this.a);
      if (puff) {
        const r = this.random;
        particles.emit({
          kind: ParticleKind.smoke,
          position: this.a,
          velocity: this.b.set(r.range(-2, 2), r.range(-2, 2), r.range(-2, 2)).addScaledVector(world.carrier, 0.25),
          life: r.range(0.5, 0.9),
          sizeStart: 0.5,
          sizeEnd: r.range(1.8, 2.8),
          colorStart: PUFF,
          colorEnd: PUFF_END,
          rotation: r.range(0, 6),
          drag: 1.5,
        });
      }
    }
    for (const [missile, trail] of this.trails) {
      if (missile.alive && world.missiles.includes(missile)) continue;
      trail.release();
      this.trails.delete(missile);
    }
    for (const [mesh, count] of [
      [this.ours, ours],
      [this.theirs, theirs],
    ] as const) {
      mesh.count = count;
      mesh.visible = count > 0;
      if (count > 0) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** 残っている軌跡を手放す。 */
  clear(): void {
    for (const trail of this.trails.values()) trail.release();
    this.trails.clear();
    this.ours.count = 0;
    this.theirs.count = 0;
  }
}
