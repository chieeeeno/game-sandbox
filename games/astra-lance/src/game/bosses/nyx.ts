/** 最後のボス「ニュクス・コア」。輪の制御ノード、装甲、炉心の順に壊していく。 */
import { Color, Euler, Group, Mesh, Quaternion, Vector3 } from 'three';
import { damp, Random } from '../../core/math';
import { buildCoreNode, buildCorePlates, buildCoreRing } from '../../gfx/bossModels';
import { MeshBuilder } from '../../gfx/builder';
import { HullMaterial } from '../../gfx/materials';
import { sphereObstacle } from '../collision';
import type { Obstacle } from '../collision';
import type { World } from '../world';
import { AttackTimer, BossPart, MountedPart, partsRatio } from './boss';
import type { Boss, BossContext } from './boss';
import { LaserCannon } from './laser';

/** 輪の半径・回る速さ・傾き。 */
const RINGS = [
  { radius: 54, spin: 0.52, tilt: [0.5, 0, 0.2] },
  { radius: 80, spin: -0.38, tilt: [-0.7, 0.8, 0] },
  { radius: 106, spin: 0.29, tilt: [1.3, 0.3, 0.5] },
] as const;
/** 装甲が閉じているときの半径。 */
const PLATE_RADIUS = 27;
/** レーザーの色。 */
const LASER_COLOR = new Color(1.9, 0.7, 3.2);

/** 中枢を囲む輪。 */
interface Ring {
  /** 傾きを持たせる親。 */
  readonly tilt: Group;
  /** 回る部分。 */
  readonly spin: Group;
  /** 付いているノード。 */
  readonly nodes: { readonly mount: MountedPart; readonly mesh: Mesh; readonly material: HullMaterial }[];
  /** 半径。 */
  readonly radius: number;
  /** 回る速さ。 */
  readonly speed: number;
  /** 壊れたか。 */
  broken: boolean;
}

/** 装甲板。 */
interface Plate {
  /** 表示物。 */
  readonly mesh: Mesh;
  /** 外側の向き。 */
  readonly outward: Vector3;
}

/** 計算用の一時領域。 */
const vector = new Vector3();
/** 計算用の一時領域。 */
const aim = new Vector3();
/** 真上の向き。 */
const UP = new Vector3(0, 1, 0);

/** 最後のボス。 */
export class NyxBoss implements Boss {
  /** @inheritdoc */
  readonly object = new Group();
  /** @inheritdoc */
  readonly targets: BossPart[];
  /** @inheritdoc */
  readonly focus: Vector3;
  /** @inheritdoc */
  readonly size = 150;
  /** @inheritdoc */
  readonly obstacles: Obstacle[];
  /** 炉心。 */
  readonly heart = new BossPart('炉心', 3300, 19, 8, 6000);
  /** 制御ノード。 */
  readonly nodes: BossPart[] = [];
  /** 輪。 */
  private readonly rings: Ring[] = [];
  /** 装甲板。 */
  private readonly plates: Plate[] = [];
  /** 装甲板をまとめて回す部分。 */
  private readonly shell = new Group();
  /** 炉心の表示。 */
  private readonly heartMesh: Mesh;
  /** 炉心の質感。 */
  private readonly heartMaterial: HullMaterial;
  /** 装甲の質感。 */
  private readonly plateMaterial: HullMaterial;
  /** 回りながら撃つレーザー。 */
  private readonly lasers: LaserCannon[];
  /** レーザーを撃つ間隔。 */
  private readonly laserTimer = new AttackTimer(11, 7);
  /** 渦を巻く弾幕の間隔。 */
  private readonly spiral = new AttackTimer(0.24, 1.2);
  /** ノードから撃つ間隔。 */
  private readonly nodeTimer = new AttackTimer(1.5, 2);
  /** 輪の形の弾幕の間隔。 */
  private readonly burst = new AttackTimer(1.9, 1);
  /** ミサイルの間隔。 */
  private readonly salvo = new AttackTimer(5.6, 3);
  /** 護衛を呼ぶ間隔。 */
  private readonly escort = new AttackTimer(15, 5);
  /** ばらつきを作る乱数。 */
  private readonly random = new Random(2001);
  /** 経過時間（秒）。 */
  private time = 0;
  /** 段階。1 はノード、2 は開閉する装甲、3 は無防備な炉心。 */
  private phase: 1 | 2 | 3 = 1;
  /** 装甲の開閉の時間（秒）。 */
  private cycle = 0;
  /** 装甲の開き具合（0〜1）。 */
  private opening = 0;
  /** 伝えたい無線。 */
  private message: string | null = null;
  /** 崩れていく演出の時間（秒）。 */
  private collapseTime = 0;
  /** 次の爆発までの時間（秒）。 */
  private blastWait = 0;
  /** 使い終わったら解放するもの。 */
  private readonly disposables: { dispose(): void }[] = [];

  /**
   * @param context ボスを作るのに必要なもの
   */
  constructor(private readonly context: BossContext) {
    const { textures, bump, center } = context;
    this.focus = center.clone();
    this.object.position.copy(center);
    this.heart.position.copy(center);
    this.heart.vulnerable = false;
    this.obstacles = [sphereObstacle(center, 26, 14)];

    const core = new MeshBuilder().sphere(17, 4, { color: 0xb070ff, glow: 2.6 });
    for (const tilt of [0, 1.05, 2.1]) core.ring(18.6, 0.7, 40, { rotate: [tilt, tilt * 0.7, 0], color: 0xf0dcff, glow: 3 });
    this.heartMaterial = this.keep(new HullMaterial(textures, { panel: 0, bump: false }));
    this.heartMesh = new Mesh(this.keep(core.build()), this.heartMaterial);
    this.plateMaterial = this.keep(new HullMaterial(textures, { tile: 22, panel: 0.9, bump, rim: 0xc49bff, rimPower: 0.8 }));
    for (const plate of buildCorePlates(PLATE_RADIUS)) {
      const mesh = new Mesh(this.keep(plate.geometry), this.plateMaterial);
      this.plates.push({ mesh, outward: new Vector3(...plate.outward) });
      this.shell.add(mesh);
    }
    this.object.add(this.heartMesh, this.shell);
    this.addRings();
    this.lasers = [0, 1, 2].map(
      () => new LaserCannon({ charge: 1.9, fire: 4.6, width: 4.2, length: 420, damage: 16, color: LASER_COLOR }),
    );
    this.targets = [...this.nodes, this.heart];
    this.pose(0);
  }

  /**
   * 使い終わったら解放するものとして覚えておく。
   * @param item 対象
   * @returns 渡した対象
   */
  private keep<T extends { dispose(): void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  /** 3 重の輪と、それぞれに 2 つずつの制御ノードを作る。 */
  private addRings(): void {
    const { textures, bump } = this.context;
    const nodeGeometry = this.keep(buildCoreNode());
    const ringMaterial = this.keep(new HullMaterial(textures, { tile: 16, panel: 0.9, bump, rim: 0xc49bff, rimPower: 0.8 }));
    RINGS.forEach((spec, index) => {
      const tilt = new Group();
      tilt.quaternion.setFromEuler(new Euler(...spec.tilt));
      const spin = new Group();
      spin.add(new Mesh(this.keep(buildCoreRing(spec.radius, index + 5)), ringMaterial));
      tilt.add(spin);
      this.object.add(tilt);
      const nodes: Ring['nodes'] = [0, Math.PI].map((angle) => {
        const material = this.keep(new HullMaterial(textures, { tile: 9, panel: 0.6, bump: false, rim: 0xe0c0ff, rimPower: 1 }));
        const mesh = new Mesh(nodeGeometry, material);
        const local = new Vector3(Math.cos(angle) * spec.radius, Math.sin(angle) * spec.radius, 0);
        mesh.position.copy(local);
        mesh.rotation.z = angle;
        mesh.scale.setScalar(1.15);
        spin.add(mesh);
        const part = new BossPart('制御ノード', 330, 11, 5, 1200);
        this.nodes.push(part);
        return { mount: new MountedPart(part, local), mesh, material };
      });
      this.rings.push({ tilt, spin, nodes, radius: spec.radius, speed: spec.spin, broken: false });
    });
    this.object.traverse((node) => (node.castShadow = true));
  }

  /** @inheritdoc */
  get ratio(): number {
    return partsRatio(this.targets);
  }

  /** @inheritdoc */
  get defeated(): boolean {
    return this.heart.destroyed;
  }

  /** @inheritdoc */
  update(dt: number, world: World, active: boolean): void {
    this.time += dt;
    this.pose(dt);
    this.checkNodes(dt, world);
    this.updateHeart(dt, world, active);
    if (active) this.attack(dt, world);
    this.updateLasers(dt, world);
  }

  /**
   * 輪・装甲・炉心を動かす。
   * @param dt 経過秒数
   */
  private pose(dt: number): void {
    const haste = this.phase === 1 ? 1 : 1.5;
    for (const ring of this.rings) {
      ring.spin.rotation.z += ring.speed * haste * dt;
      ring.tilt.rotateY(ring.speed * 0.22 * dt);
    }
    this.shell.rotation.y += dt * 0.32;
    this.shell.rotation.x = Math.sin(this.time * 0.4) * 0.3;
    for (const plate of this.plates) {
      plate.mesh.position.copy(plate.outward).multiplyScalar(this.opening * 19);
      plate.mesh.quaternion.setFromAxisAngle(plate.outward, this.opening * 1.2);
    }
    const beat = 1 + Math.sin(this.time * (this.phase === 3 ? 11 : 4)) * 0.035;
    this.heartMesh.scale.setScalar(beat);
    this.heartMesh.rotation.y -= dt * 0.7;
    this.object.updateMatrixWorld(true);
    for (const ring of this.rings) {
      for (const node of ring.nodes) node.mount.follow(ring.spin, dt);
    }
  }

  /**
   * 壊れたノードと輪の後始末をする。
   * @param dt 経過秒数
   * @param world 戦場
   */
  private checkNodes(dt: number, world: World): void {
    for (const ring of this.rings) {
      for (const { mount, mesh, material } of ring.nodes) {
        const { part } = mount;
        part.fade(dt);
        material.flash = part.flash;
        if (!part.destroyed || !mesh.visible) continue;
        mesh.visible = false;
        world.recordBreak(part.position, 17, part.score, part.velocity);
        const left = this.nodes.filter((node) => !node.destroyed).length;
        if (left === 3) this.message = '制御ノード、残り 3 つです！';
      }
      if (ring.broken || !ring.nodes.every(({ mount }) => mount.part.destroyed)) continue;
      // 両方のノードを失った輪は、砕けて消える
      ring.broken = true;
      ring.spin.visible = false;
      for (let i = 0; i < 9; i++) {
        const angle = (i / 9) * Math.PI * 2;
        vector.set(Math.cos(angle) * ring.radius, Math.sin(angle) * ring.radius, 0).applyMatrix4(ring.spin.matrixWorld);
        world.effects.explosion(vector, 11);
      }
      world.effects.shake(0.5, this.focus);
    }
    if (this.phase !== 1 || !this.nodes.every((node) => node.destroyed)) return;
    this.phase = 2;
    this.cycle = 0;
    this.message = 'すべてのノードを破壊！装甲が開いた瞬間に、炉心を撃ってください！';
  }

  /**
   * 装甲の開閉と、炉心の状態を更新する。
   * @param dt 経過秒数
   * @param world 戦場
   * @param active 攻撃してよいか
   */
  private updateHeart(dt: number, world: World, active: boolean): void {
    const { heart } = this;
    heart.fade(dt);
    this.heartMaterial.flash = heart.flash * 0.7;
    if (heart.ricochet) {
      heart.ricochet = false;
      world.effects.sound('armor', heart.position, 0.6, 0.8);
    }
    if (this.phase === 2) {
      if (active) this.cycle += dt;
      // 8 秒開いて、3.5 秒閉じるのを繰り返す
      const open = this.cycle % 11.5 < 8;
      if (open !== heart.vulnerable) world.effects.sound('gate', heart.position, 1.4, open ? 1 : 0.8);
      heart.vulnerable = open;
      this.opening = damp(this.opening, open ? 1 : 0, 4, dt);
      if (heart.ratio < 0.4) {
        this.phase = 3;
        heart.vulnerable = true;
        this.shell.visible = false;
        this.heartMaterial.color.setRGB(1.6, 0.55, 0.5);
        this.message = '装甲がすべて吹き飛びました！あと少しです！';
        for (const plate of this.plates) {
          world.effects.explosion(vector.copy(plate.outward).multiplyScalar(PLATE_RADIUS + 12).add(this.focus), 8);
        }
        world.effects.shake(0.8, this.focus);
      }
    }
  }

  /**
   * 段階に応じた攻撃を繰り出す。
   * @param dt 経過秒数
   * @param world 戦場
   */
  private attack(dt: number, world: World): void {
    const haste = this.phase === 3 ? 1.35 : 1;
    const rate = dt * world.tuning.fireRate * haste;
    const { center, radius } = this.context;
    if (this.laserTimer.update(rate)) {
      const count = this.phase === 1 ? 2 : 3;
      this.lasers.slice(0, count).forEach((laser) => laser.start(world));
    }
    if (this.phase === 1) {
      // 3 秒撃って 3 秒休む
      if (this.time % 6 < 3 && this.spiral.update(rate)) this.fireSpiral(world);
      if (this.nodeTimer.update(rate)) {
        const alive = this.nodes.filter((node) => !node.destroyed);
        if (alive.length > 0) world.enemyFire(this.random.pick(alive).position, 'spread', UP);
      }
      return;
    }
    if (this.burst.update(rate)) this.fireBurst(world);
    if (this.salvo.update(rate)) {
      for (let i = 0; i < 3; i++) {
        aim.set(this.random.range(-1, 1), this.random.range(-1, 1), this.random.range(-1, 1)).normalize();
        world.launchEnemyMissile(vector.copy(aim).multiplyScalar(34).add(this.focus), aim);
      }
    }
    if (this.escort.update(dt) && world.enemies.length < 3) {
      for (const side of [1, -1]) {
        vector.set(side * 0.7, 0.3, 0.2).multiplyScalar(radius).add(center);
        world.spawnDogfighter('lancer', vector, aim.set(-side, 0, 0.5), center, radius * 0.8);
      }
    }
  }

  /**
   * 自機の方へ、渦を巻く弾を撃つ。
   * @param world 戦場
   */
  private fireSpiral(world: World): void {
    aim.copy(world.player.position).sub(this.focus).normalize();
    const side = new Vector3().crossVectors(aim, UP).normalize();
    const up = new Vector3().crossVectors(side, aim);
    for (let arm = 0; arm < 3; arm++) {
      const angle = this.time * 2.3 + (arm / 3) * Math.PI * 2;
      const shot = aim.clone().addScaledVector(side, Math.cos(angle) * 0.3).addScaledVector(up, Math.sin(angle) * 0.3).normalize();
      vector.copy(shot).multiplyScalar(32).add(this.focus);
      world.enemyShot(vector, shot.multiplyScalar(74 * world.tuning.shotSpeed), 9, 7);
    }
    world.effects.sound('enemyShot', this.focus, 0.8, 1.3);
  }

  /**
   * 自機の方へ、二重の輪の形に弾を撃つ。
   * @param world 戦場
   */
  private fireBurst(world: World): void {
    aim.copy(world.player.position).addScaledVector(world.player.velocity, 0.6).sub(this.focus).normalize();
    const side = new Vector3().crossVectors(aim, UP).normalize();
    const up = new Vector3().crossVectors(side, aim);
    for (const [count, spread, speed] of [
      [7, 0.12, 96],
      [11, 0.3, 82],
    ] as const) {
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + this.time;
        const shot = aim.clone().addScaledVector(side, Math.cos(angle) * spread).addScaledVector(up, Math.sin(angle) * spread).normalize();
        vector.copy(shot).multiplyScalar(26).add(this.focus);
        world.enemyShot(vector, shot.multiplyScalar(speed * world.tuning.shotSpeed), 10, 7);
      }
    }
    world.effects.sound('enemyShot', this.focus, 1.3, 0.7);
  }

  /**
   * 中心から伸びるレーザーを、ゆっくり回しながら撃つ。
   * @param dt 経過秒数
   * @param world 戦場
   */
  private updateLasers(dt: number, world: World): void {
    const count = this.phase === 1 ? 2 : 3;
    const turn = new Quaternion().setFromEuler(new Euler(Math.sin(this.time * 0.17) * 0.5, this.time * 0.42, 0, 'YXZ'));
    this.lasers.forEach((laser, i) => {
      const angle = (i / count) * Math.PI * 2;
      laser.direction.set(Math.cos(angle), 0, Math.sin(angle)).applyQuaternion(turn);
      laser.origin.copy(laser.direction).multiplyScalar(20).add(this.focus);
      laser.update(dt, world, this.context.beams);
    });
  }

  /** @inheritdoc */
  collapse(dt: number, world: World): boolean {
    for (const laser of this.lasers) laser.cancel();
    this.collapseTime += dt;
    this.time += dt * 2.5;
    this.pose(dt);
    const t = this.collapseTime;
    this.blastWait -= dt;
    if (this.blastWait <= 0 && t < 3.6) {
      this.blastWait = 0.14;
      aim.set(this.random.range(-1, 1), this.random.range(-1, 1), this.random.range(-1, 1)).normalize();
      world.effects.explosion(vector.copy(aim).multiplyScalar(this.random.range(14, 46)).add(this.focus), this.random.range(8, 18));
    }
    // 最後は 1 点に縮んでから、一気にはじける
    const shrink = t < 2.8 ? 1 + t * 0.12 : Math.max(0.02, 1.34 * (1 - (t - 2.8) / 0.8));
    this.heartMesh.scale.setScalar(shrink);
    if (t > 3.6 && this.heartMesh.visible) {
      this.heartMesh.visible = false;
      this.shell.visible = false;
      world.effects.explosion(this.focus, 80);
      world.effects.shake(1);
    }
    return t > 5;
  }

  /** @inheritdoc */
  takeMessage(): string | null {
    const { message } = this;
    this.message = null;
    return message;
  }

  /** @inheritdoc */
  dispose(): void {
    for (const item of this.disposables) item.dispose();
  }
}
