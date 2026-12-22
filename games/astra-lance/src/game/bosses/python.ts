/** ステージ 1 のボス「機械蛇ピュトン」。胴体の核をすべて壊すと、頭の装甲が開く。 */
import { Color, Group, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { clamp, damp, Random } from '../../core/math';
import {
  buildSerpentHead,
  buildSerpentHeart,
  buildSerpentJaw,
  buildSerpentSegment,
  buildSerpentTail,
} from '../../gfx/bossModels';
import { HullMaterial } from '../../gfx/materials';
import type { SharedTextures } from '../../gfx/textures';
import { rotateTowards } from '../homing';
import type { World } from '../world';
import { AttackTimer, BossPart, partsRatio } from './boss';
import type { Boss } from './boss';
import { LaserCannon } from './laser';
import type { BeamOutput } from './laser';

/** ボスを作るのに必要なもの。 */
export interface BossContext {
  /** 使い回す模様。 */
  readonly textures: SharedTextures;
  /** 光の帯を足す先。 */
  readonly beams: BeamOutput;
  /** 細かい凹凸を付けるか。 */
  readonly bump: boolean;
  /** 戦域の中心。 */
  readonly center: Vector3;
  /** 戦域の半径。 */
  readonly radius: number;
}

/** 節の数（頭と尾を含む）。 */
const SEGMENTS = 16;
/** 節どうしの間隔。 */
const SPACING = 15;
/** 通った場所を記録する間隔。 */
const TRACK_STEP = 2.5;
/** 核を持つ節の番号。 */
const CORE_SEGMENTS = [2, 4, 6, 8, 10, 12] as const;
/** 頭のレーザーの色。 */
const LASER_COLOR = new Color(3, 0.9, 0.25);

/** 計算用の一時領域。 */
const goal = new Vector3();
/** 計算用の一時領域。 */
const aim = new Vector3();
/** 計算用の一時領域。 */
const matrix = new Matrix4();
/** 計算用の一時領域。 */
const turn = new Quaternion();
/** 真上の向き。 */
const UP = new Vector3(0, 1, 0);
/** 原点。 */
const ORIGIN = new Vector3();

/** 頭が通った場所を覚えておき、胴体がその跡をたどれるようにする。 */
export class TrackRecorder {
  /** 通った場所（新しい順）。 */
  private readonly points: Vector3[];

  /**
   * @param start 頭の位置
   * @param direction 頭の向き
   * @param length 覚えておく長さ
   * @param step 記録する間隔
   */
  constructor(
    start: Vector3,
    direction: Vector3,
    length: number,
    private readonly step: number,
  ) {
    const count = Math.ceil(length / step) + 2;
    this.points = Array.from({ length: count }, (_, i) => start.clone().addScaledVector(direction, -i * step));
  }

  /**
   * 頭の現在位置を記録する。
   * @param head 頭の位置
   */
  record(head: Vector3): void {
    const { points, step } = this;
    let latest = points[1] as Vector3;
    let gap = head.distanceTo(latest);
    // 速く動いたときも間隔が空かないよう、途中の点を補う
    while (gap >= step) {
      const recycled = points.pop() as Vector3;
      recycled.copy(latest).lerp(head, step / gap);
      points.splice(1, 0, recycled);
      latest = recycled;
      gap = head.distanceTo(latest);
    }
    (points[0] as Vector3).copy(head);
  }

  /**
   * 頭から指定した長さだけ後ろの位置を求める。
   * @param distance 長さ
   * @param out 書き込み先
   * @returns 書き込み先と同じもの
   */
  sample(distance: number, out: Vector3): Vector3 {
    const { points, step } = this;
    const lead = (points[0] as Vector3).distanceTo(points[1] as Vector3);
    if (distance <= lead) return out.lerpVectors(points[0] as Vector3, points[1] as Vector3, lead > 0 ? distance / lead : 0);
    const f = (distance - lead) / step + 1;
    const index = Math.min(points.length - 2, Math.floor(f));
    return out.lerpVectors(points[index] as Vector3, points[index + 1] as Vector3, Math.min(1, f - index));
  }
}

/** 機械蛇ピュトン。 */
export class PythonBoss implements Boss {
  /** @inheritdoc */
  readonly object = new Group();
  /** @inheritdoc */
  readonly targets: BossPart[] = [];
  /** @inheritdoc */
  readonly focus = new Vector3();
  /** @inheritdoc */
  readonly size = 118;
  /** 頭。 */
  readonly head = new BossPart('頭部', 1050, 13, 6, 3000);
  /** 胴体の核。 */
  readonly cores: BossPart[];
  /** 節ごとの当たり判定。 */
  private readonly parts: BossPart[] = [];
  /** 節ごとの表示物。 */
  private readonly meshes: Group[] = [];
  /** 節ごとの質感（点滅させるもの）。 */
  private readonly materials: HullMaterial[] = [];
  /** 掘削盤。 */
  private readonly drill = new Group();
  /** 掘削盤の 4 枚の板。 */
  private readonly jaws: Group[] = [];
  /** 頭の向き。 */
  private readonly heading = new Vector3(0, 0, 1);
  /** 通った場所。 */
  private readonly track: TrackRecorder;
  /** ばらつきを作る乱数。 */
  private readonly random = new Random(1984);
  /** 頭のレーザー。 */
  private readonly laser = new LaserCannon({ charge: 1.5, fire: 2, width: 5.5, length: 620, damage: 24, color: LASER_COLOR });
  /** 頭からの扇状の弾。 */
  private readonly fan = new AttackTimer(2.7, 2.2);
  /** 胴体からのミサイル。 */
  private readonly salvo = new AttackTimer(4.6, 4);
  /** 突進。 */
  private readonly charge = new AttackTimer(13, 9);
  /** レーザー。 */
  private readonly sweep = new AttackTimer(8.5, 3);
  /** 突進を続ける残り時間（秒）。 */
  private charging = 0;
  /** 経過時間（秒）。 */
  private time = 0;
  /** 板の開き具合（0〜1）。 */
  private opening = 0;
  /** 速さ。 */
  private speed = 60;
  /** 伝えたい無線。 */
  private message: string | null = null;
  /** 頭が開いた段階に入ったか。 */
  private exposed = false;
  /** 崩れていく演出の時間（秒）。 */
  private collapseTime = 0;
  /** 崩れた節の数。 */
  private collapsed = 0;
  /** 使い終わったら解放する形状。 */
  private readonly geometries: BufferGeometry[] = [];

  /**
   * @param context ボスを作るのに必要なもの
   */
  constructor(private readonly context: BossContext) {
    const { textures, bump, center } = context;
    const start = center.clone().add(new Vector3(0, 10, -30));
    this.track = new TrackRecorder(start, this.heading, SEGMENTS * SPACING + 20, TRACK_STEP);
    this.head.position.copy(start);

    const plain = this.keep(buildSerpentSegment(false));
    const cored = this.keep(buildSerpentSegment(true));
    const material = (): HullMaterial =>
      new HullMaterial(textures, { tile: 17, panel: 0.85, bump, rim: 0xffb070, rimPower: 0.55, metalness: 0.45 });
    const shared = material();
    for (let i = 0; i < SEGMENTS; i++) {
      const group = new Group();
      const core = (CORE_SEGMENTS as readonly number[]).includes(i);
      const own = i === 0 || core ? material() : shared;
      if (i === 0) {
        group.add(new Mesh(this.keep(buildSerpentHead()), own), new Mesh(this.keep(buildSerpentHeart()), own));
        this.addJaws(group, own);
        this.parts.push(this.head);
      } else if (i === SEGMENTS - 1) {
        group.add(new Mesh(this.keep(buildSerpentTail()), own));
        this.parts.push(new BossPart('尾', 1, 7, 0, 0));
      } else {
        group.add(new Mesh(core ? cored : plain, own));
        this.parts.push(core ? new BossPart('冷却核', 165, 9.5, 3, 1200) : new BossPart('胴体', 1, 8.5, 0, 0));
        group.scale.setScalar(1.04 - i * 0.018);
      }
      group.traverse((node) => (node.castShadow = node.receiveShadow = true));
      this.materials.push(own);
      this.meshes.push(group);
      this.object.add(group);
    }
    this.cores = CORE_SEGMENTS.map((i) => this.parts[i] as BossPart);
    for (const part of this.parts) part.vulnerable = this.cores.includes(part);
    this.targets.push(...this.parts);
    this.placeBody(0);
  }

  /**
   * 使い終わったら解放する形状として覚えておく。
   * @param geometry 形状
   * @returns 渡した形状
   */
  private keep(geometry: BufferGeometry): BufferGeometry {
    this.geometries.push(geometry);
    return geometry;
  }

  /**
   * 頭の前に掘削盤を付ける。
   * @param parent 頭の表示物
   * @param material 質感
   */
  private addJaws(parent: Group, material: HullMaterial): void {
    const geometry = this.keep(buildSerpentJaw());
    for (let i = 0; i < 4; i++) {
      const quarter = new Group();
      quarter.rotation.z = (i / 4) * Math.PI * 2;
      const hinge = new Group();
      hinge.position.set(6.4, 6.4, 0);
      hinge.add(new Mesh(geometry, material));
      quarter.add(hinge);
      this.drill.add(quarter);
      this.jaws.push(hinge);
    }
    this.drill.position.z = -12.6;
    parent.add(this.drill);
  }

  /** @inheritdoc */
  get ratio(): number {
    return partsRatio([...this.cores, this.head]);
  }

  /** @inheritdoc */
  get defeated(): boolean {
    return this.head.destroyed;
  }

  /** @inheritdoc */
  update(dt: number, world: World, active: boolean): void {
    this.time += dt;
    this.steer(dt, world, active);
    this.track.record(this.head.position);
    this.placeBody(dt);
    this.checkDamage(world);
    if (active) this.attack(dt, world);
    this.laser.update(dt, world, this.context.beams);
  }

  /**
   * 頭の向かう先を決めて進める。
   * @param dt 経過秒数
   * @param world 戦場
   * @param active 攻撃してよいか
   */
  private steer(dt: number, world: World, active: boolean): void {
    const { center, radius } = this.context;
    const t = this.time * (this.exposed ? 0.34 : 0.26);
    goal
      .set(Math.cos(t) * 0.56 * radius, Math.sin(t * 1.7) * 0.22 * radius, Math.sin(t * 1.3) * 0.56 * radius)
      .add(center);
    this.charging = Math.max(0, this.charging - dt);
    if (active && this.charge.update(dt)) {
      this.charging = 3.6;
      world.effects.sound('flyby', this.head.position, 1.6, 0.5);
    }
    // レーザーを撃っている間は、自機の方をゆっくり追う
    const hunting = this.charging > 0 || this.laser.state !== 'idle';
    if (hunting) goal.copy(world.player.position);
    const pace = this.laser.state !== 'idle' ? 34 : this.charging > 0 ? 112 : this.exposed ? 80 : 64;
    this.speed = damp(this.speed, pace, 1.8, dt);
    aim.copy(goal).sub(this.head.position).normalize();
    rotateTowards(this.heading, aim, (this.charging > 0 ? 0.95 : this.laser.state === 'fire' ? 0.42 : 0.85) * dt);
    this.head.velocity.copy(this.heading).multiplyScalar(this.speed);
    this.head.position.addScaledVector(this.head.velocity, dt);
    this.focus.copy(this.head.position);
  }

  /**
   * 頭が通った跡に沿って、胴体を並べる。
   * @param dt 経過秒数
   */
  private placeBody(dt: number): void {
    this.parts.forEach((part, i) => {
      const group = this.meshes[i] as Group;
      if (i > 0) {
        aim.copy(part.position);
        this.track.sample(i * SPACING, part.position);
        if (dt > 0) part.velocity.copy(part.position).sub(aim).divideScalar(dt);
      }
      group.position.copy(part.position);
      if (i === 0) aim.copy(this.heading);
      else aim.copy((this.parts[i - 1] as BossPart).position).sub(part.position).normalize();
      matrix.lookAt(ORIGIN, aim, UP);
      group.quaternion.copy(turn.setFromRotationMatrix(matrix));
      if (i > 0) group.rotateZ(Math.sin(this.time * 0.8 - i * 0.45) * 0.4);
      part.fade(dt);
      (this.materials[i] as HullMaterial).flash = part.flash * 0.9;
    });
    this.opening = damp(this.opening, this.exposed ? 1 : 0, 2.2, dt);
    this.drill.rotation.z += dt * (this.exposed ? 1.2 : 3.4);
    for (const jaw of this.jaws) jaw.rotation.set(this.opening * 1.15, -this.opening * 1.15, 0);
  }

  /**
   * 壊れた核や、弾かれた弾の後始末をする。
   * @param world 戦場
   */
  private checkDamage(world: World): void {
    for (const i of CORE_SEGMENTS) {
      const part = this.parts[i] as BossPart;
      const material = this.materials[i] as HullMaterial;
      if (!part.destroyed || material.hull.uGlow.value === 0) continue;
      // 光が消えて、焼け焦げた色になる
      material.hull.uGlow.value = 0;
      material.color.setScalar(0.32);
      world.recordKill(part.position, 15, part.score, part.velocity);
      const left = this.cores.filter((core) => !core.destroyed).length;
      if (left === 3) this.message = '冷却核、残り 3 つ。動きが荒くなっています！';
    }
    for (const part of this.parts) {
      if (!part.ricochet) continue;
      part.ricochet = false;
      world.effects.sound('armor', part.position, 0.35);
    }
    if (this.exposed || this.cores.some((core) => !core.destroyed)) return;
    this.exposed = true;
    this.head.vulnerable = true;
    this.message = '頭部の装甲が開きました。炉心を狙ってください！';
    this.fan.interval = 2;
    this.charge.delay(6);
    world.effects.shake(0.6, this.head.position);
    // 護衛を呼ぶ
    for (let i = 0; i < 3; i++) {
      goal.set(this.random.range(-1, 1), 0.4, this.random.range(-1, 1)).normalize().multiplyScalar(this.context.radius * 0.8).add(this.context.center);
      world.spawnDogfighter('drone', goal, aim.copy(this.context.center).sub(goal), this.context.center, this.context.radius * 0.85);
    }
  }

  /**
   * 攻撃する。
   * @param dt 経過秒数
   * @param world 戦場
   */
  private attack(dt: number, world: World): void {
    const { player } = world;
    const rate = dt * world.tuning.fireRate;
    const distance = this.head.position.distanceTo(player.position);
    if (this.fan.update(rate) && distance > 40 && distance < 420) this.fireFan(world);
    if (this.salvo.update(rate)) {
      const alive = this.cores.filter((core) => !core.destroyed);
      const from = alive.length > 0 ? alive : [this.head];
      for (let i = 0; i < 2; i++) {
        const part = this.random.pick(from);
        aim.copy(part.position).sub(this.context.center).normalize().add(UP).normalize();
        world.launchEnemyMissile(part.position, aim);
      }
    }
    if (this.exposed && this.laser.state === 'idle' && this.charging <= 0 && this.sweep.update(rate)) this.laser.start(world);
    this.laser.origin.copy(this.heading).multiplyScalar(18).add(this.head.position);
    this.laser.direction.copy(this.heading);
  }

  /**
   * 自機に向けて、扇状または輪の形に弾を撃つ。
   * @param world 戦場
   */
  private fireFan(world: World): void {
    const speed = 96 * world.tuning.shotSpeed;
    aim.copy(world.player.position).addScaledVector(world.player.velocity, 0.6).sub(this.head.position).normalize();
    const side = new Vector3().crossVectors(aim, UP).normalize();
    const up = new Vector3().crossVectors(side, aim);
    const count = this.exposed ? 12 : 7;
    for (let i = 0; i < count; i++) {
      const shot = aim.clone();
      if (this.exposed) {
        const angle = (i / count) * Math.PI * 2;
        shot.addScaledVector(side, Math.cos(angle) * 0.2).addScaledVector(up, Math.sin(angle) * 0.2);
      } else {
        shot.addScaledVector(side, (i - (count - 1) / 2) * 0.09);
      }
      world.enemyShot(this.head.position, shot.normalize().multiplyScalar(speed), 10, 6);
    }
    world.effects.sound('enemyShot', this.head.position, 1.4, 0.7);
  }

  /** @inheritdoc */
  collapse(dt: number, world: World): boolean {
    this.laser.cancel();
    this.collapseTime += dt;
    this.speed = damp(this.speed, 12, 1.5, dt);
    this.head.position.addScaledVector(this.heading, this.speed * dt);
    this.track.record(this.head.position);
    this.placeBody(dt);
    this.focus.copy((this.parts[Math.round(clamp(5 - this.collapseTime * 1.4, 0, 5))] as BossPart).position);
    // 尾から頭へ向かって、順番に爆発していく
    const due = Math.min(SEGMENTS - 1, Math.floor(this.collapseTime / 0.2));
    while (this.collapsed < due) {
      const index = SEGMENTS - 1 - this.collapsed;
      const part = this.parts[index] as BossPart;
      world.effects.explosion(part.position, 13 + this.random.range(0, 5), part.velocity);
      (this.meshes[index] as Group).visible = false;
      this.collapsed++;
    }
    if (this.collapseTime < SEGMENTS * 0.2 + 0.7) return false;
    if ((this.meshes[0] as Group).visible) {
      (this.meshes[0] as Group).visible = false;
      world.effects.explosion(this.head.position, 42, this.head.velocity);
      world.effects.shake(1);
    }
    return this.collapseTime > SEGMENTS * 0.2 + 2.4;
  }

  /** @inheritdoc */
  takeMessage(): string | null {
    const { message } = this;
    this.message = null;
    return message;
  }

  /** @inheritdoc */
  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of new Set(this.materials)) material.dispose();
  }
}
