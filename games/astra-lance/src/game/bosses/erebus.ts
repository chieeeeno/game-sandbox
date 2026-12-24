/** ステージ 2 のボス「旗艦エレボス」。発生器を壊すと防御膜が消え、艦橋を狙えるようになる。 */
import { Color, Euler, Group, Matrix4, Mesh, Quaternion, SphereGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { clamp, damp, easeOutCubic, Random, wrapAngle } from '../../core/math';
import { buildHeavyTurret, buildShieldGenerator } from '../../gfx/bossModels';
import { splitGeometry } from '../../gfx/builder';
import { HullMaterial, ShieldMaterial } from '../../gfx/materials';
import { buildWarship } from '../../gfx/ships';
import { boxObstacle } from '../collision';
import type { Obstacle } from '../collision';
import type { World } from '../world';
import { AttackTimer, BossPart, MountedPart, partsRatio } from './boss';
import type { Boss, BossContext } from './boss';
import { LaserCannon } from './laser';

/** 船体の大きさ。 */
const HULL = { length: 460, width: 132, height: 92 } as const;
/** 主砲の色。 */
const CANNON_COLOR = new Color(3, 0.55, 0.4);

/** 砲台 1 基。 */
interface Turret {
  /** 撃てる部品と取り付け位置。 */
  readonly mount: MountedPart;
  /** 旋回部分。 */
  readonly head: Group;
  /** 質感。 */
  readonly material: HullMaterial;
  /** 撃つ間隔。 */
  readonly timer: AttackTimer;
  /** 続けて撃つ残りの数。 */
  burst: number;
  /** 次の 1 発までの時間（秒）。 */
  gap: number;
}

/** 船体の当たり判定。 */
interface HullBox {
  /** 判定。 */
  readonly obstacle: Obstacle;
  /** 船体を基準にした中心。 */
  readonly local: Vector3;
}

/** 計算用の一時領域。 */
const vector = new Vector3();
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

/** 旗艦エレボス。 */
export class ErebusBoss implements Boss {
  /** @inheritdoc */
  readonly object = new Group();
  /** @inheritdoc */
  readonly targets: BossPart[];
  /** @inheritdoc */
  readonly focus: Vector3;
  /** @inheritdoc */
  readonly size = 330;
  /** @inheritdoc */
  readonly obstacles: Obstacle[];
  /** 艦橋。 */
  readonly bridge = new BossPart('艦橋', 2500, 21, 8, 4000);
  /** 防御膜の発生器。 */
  readonly generators: BossPart[] = [];
  /** 砲台。 */
  private readonly turrets: Turret[] = [];
  /** 発生器と艦橋の取り付け位置。 */
  private readonly mounts: MountedPart[] = [];
  /** 発生器の質感。 */
  private readonly generatorMaterials: HullMaterial[] = [];
  /** 船体。 */
  private readonly hull: Mesh;
  /** 船体の質感。 */
  private readonly hullMaterial: HullMaterial;
  /** 折れた船体の前後。 */
  private readonly halves: Mesh[];
  /** 船体の当たり判定。 */
  private readonly boxes: HullBox[] = [];
  /** 艦橋を守る防御膜。 */
  private readonly shield: Mesh<SphereGeometry, ShieldMaterial>;
  /** 主砲。 */
  private readonly cannon = new LaserCannon({ charge: 2.5, fire: 2.8, width: 12, length: 1000, damage: 28, color: CANNON_COLOR });
  /** 主砲を撃つ間隔。 */
  private readonly cannonTimer = new AttackTimer(9.5, 6);
  /** ミサイルを撃つ間隔。 */
  private readonly salvo = new AttackTimer(6.4, 5);
  /** 艦載機を出す間隔。 */
  private readonly launch = new AttackTimer(15, 8);
  /** 艦橋からの弾幕の間隔。 */
  private readonly flak = new AttackTimer(2.1, 1.5);
  /** ばらつきを作る乱数。 */
  private readonly random = new Random(1812);
  /** 船首の向き（ラジアン）。 */
  private yaw = 0.6;
  /** 船首を回す速さ。 */
  private yawRate = 0;
  /** 防御膜の強さ。 */
  private shieldPower = 1;
  /** 伝えたい無線。 */
  private message: string | null = null;
  /** 艦橋が無防備になった段階に入ったか。 */
  private exposed = false;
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
    const { textures, bump, density, center } = context;
    this.focus = center.clone();
    this.object.position.copy(center);
    const ship = buildWarship({ faction: 'enemy', ...HULL, seed: 7, detail: Math.round(950 * density), splitBow: true });
    this.hullMaterial = this.keep(
      new HullMaterial(textures, { tile: 28, windows: 2.6, windowColor: 0xffa060, rim: 0xff7a5c, rimPower: 0.22, bump }),
    );
    this.hull = new Mesh(this.keep(ship.geometry), this.hullMaterial);
    this.hull.castShadow = this.hull.receiveShadow = true;
    this.halves = splitGeometry(ship.geometry, 0.08 * HULL.length).map((half) => {
      const mesh = new Mesh(this.keep(half), this.hullMaterial);
      mesh.visible = false;
      return mesh;
    });
    this.object.add(this.hull, ...this.halves);

    this.addTurrets(ship.deck);
    this.addGenerators();
    const bridgeAt = new Vector3(...ship.bridge);
    this.mounts.push(new MountedPart(this.bridge, bridgeAt));
    this.bridge.vulnerable = false;

    this.shield = new Mesh(this.keep(new SphereGeometry(1, 40, 24)), this.keep(new ShieldMaterial(0xff7a4a, 10)));
    this.shield.position.copy(bridgeAt).add(new Vector3(0, -14, 0));
    this.shield.scale.set(52, 40, 62);
    this.object.add(this.shield);

    const { length: L, width: W, height: H } = HULL;
    this.addBox([0, -2, 0.2 * L], [0.42 * W, 0.24 * H, 0.27 * L]);
    this.addBox([0.2 * W, -4, -0.25 * L], [0.11 * W, 0.17 * H, 0.24 * L]);
    this.addBox([-0.2 * W, -4, -0.25 * L], [0.11 * W, 0.17 * H, 0.24 * L]);
    this.addBox([0, 0.46 * H, 0.27 * L], [0.17 * W, 0.22 * H, 0.09 * L]);
    this.obstacles = this.boxes.map((box) => box.obstacle);
    this.targets = [...this.turrets.map((turret) => turret.mount.part), ...this.generators, this.bridge];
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

  /**
   * 船体の当たり判定を足す。
   * @param local 船体を基準にした中心
   * @param half 半分の大きさ
   */
  private addBox(local: readonly [number, number, number], half: readonly [number, number, number]): void {
    this.boxes.push({
      obstacle: boxObstacle(new Vector3(...local), new Vector3(...half), new Quaternion(), 14),
      local: new Vector3(...local),
    });
  }

  /**
   * 甲板に砲台を並べる。
   * @param deck 砲台を置ける場所
   */
  private addTurrets(deck: readonly (readonly [number, number, number])[]): void {
    const { textures, bump } = this.context;
    const model = buildHeavyTurret();
    const base: BufferGeometry = this.keep(model.base);
    const head: BufferGeometry = this.keep(model.head);
    // 前・中・後ろに 2 基ずつ
    [0, 1, 4, 5, 6, 7].forEach((slot, i) => {
      const [x, y, z] = deck[slot] as readonly [number, number, number];
      const material = this.keep(new HullMaterial(textures, { tile: 14, panel: 0.8, bump, rim: 0xff7a5c, rimPower: 0.7 }));
      const group = new Group();
      group.position.set(x, y + 1.5, z);
      const rotating = new Group();
      rotating.position.y = 5;
      rotating.add(new Mesh(head, material));
      group.add(new Mesh(base, material), rotating);
      group.traverse((node) => (node.castShadow = true));
      this.object.add(group);
      this.turrets.push({
        mount: new MountedPart(new BossPart('砲台', 240, 10, 4, 800), new Vector3(x, y + 7, z)),
        head: rotating,
        material,
        timer: new AttackTimer(3.1, 1.6 + i * 0.45),
        burst: 0,
        gap: 0,
      });
    });
  }

  /** 左右に防御膜の発生器を置く。 */
  private addGenerators(): void {
    const { textures, bump } = this.context;
    const geometry = this.keep(buildShieldGenerator());
    for (const side of [1, -1]) {
      const material = this.keep(new HullMaterial(textures, { tile: 14, panel: 0.8, bump, rim: 0xffa070, rimPower: 0.7 }));
      const mesh = new Mesh(geometry, material);
      const at = new Vector3(side * 0.35 * HULL.width, 0.28 * HULL.height, 0.2 * HULL.length);
      mesh.position.copy(at);
      mesh.scale.setScalar(1.25);
      mesh.castShadow = true;
      this.object.add(mesh);
      const part = new BossPart('防御膜発生器', 620, 12, 6, 1500);
      this.generators.push(part);
      this.generatorMaterials.push(material);
      this.mounts.push(new MountedPart(part, at.clone().add(new Vector3(0, 14, 0))));
    }
  }

  /** @inheritdoc */
  get ratio(): number {
    return partsRatio([...this.generators, this.bridge]);
  }

  /** @inheritdoc */
  get defeated(): boolean {
    return this.bridge.destroyed;
  }

  /** @inheritdoc */
  update(dt: number, world: World, active: boolean): void {
    this.turnHull(dt, world);
    this.pose(dt);
    this.updateShield(dt, world);
    this.checkDamage(dt, world);
    this.updateTurrets(dt, world, active);
    if (active) this.attack(dt, world);
    this.cannon.origin.set(0, -0.03 * HULL.height, -0.5 * HULL.length).applyMatrix4(this.object.matrixWorld);
    this.cannon.direction.set(0, 0, -1).applyQuaternion(this.object.quaternion);
    this.cannon.update(dt, world, this.context.beams);
  }

  /**
   * 船首をゆっくり自機の方へ向ける。
   * @param dt 経過秒数
   * @param world 戦場
   */
  private turnHull(dt: number, world: World): void {
    vector.copy(world.player.position).sub(this.object.position);
    const wanted = Math.atan2(-vector.x, -vector.z);
    const limit = this.cannon.state === 'charge' ? 0.2 : this.cannon.state === 'fire' ? 0.075 : 0.11;
    const rate = clamp(wrapAngle(wanted - this.yaw) * 0.6, -limit, limit);
    this.yawRate = damp(this.yawRate, rate, 1.4, dt);
    this.yaw = wrapAngle(this.yaw + this.yawRate * dt);
  }

  /**
   * 船体の向きに合わせて、部品と当たり判定の位置を更新する。
   * @param dt 経過秒数
   */
  private pose(dt: number): void {
    const { object } = this;
    object.quaternion.setFromEuler(new Euler(0, this.yaw, this.yawRate * 0.35, 'YXZ'));
    object.updateMatrixWorld(true);
    for (const mount of this.mounts) mount.follow(object, dt);
    for (const turret of this.turrets) turret.mount.follow(object, dt);
    for (const box of this.boxes) {
      box.obstacle.center.copy(box.local).applyMatrix4(object.matrixWorld);
      box.obstacle.quaternion.copy(object.quaternion);
    }
  }

  /**
   * 防御膜の見た目と、攻撃を弾いたときの波紋を更新する。
   * @param dt 経過秒数
   * @param world 戦場
   */
  private updateShield(dt: number, world: World): void {
    this.shieldPower = damp(this.shieldPower, this.exposed ? 0 : 1, 2.4, dt);
    const { material } = this.shield;
    material.advance(dt);
    material.strength = this.shieldPower * 0.85;
    this.shield.visible = this.shieldPower > 0.02;
    if (!this.bridge.ricochet) return;
    this.bridge.ricochet = false;
    vector.copy(world.player.position).applyMatrix4(matrix.copy(this.shield.matrixWorld).invert());
    material.hit(vector);
    world.effects.sound('deflect', this.bridge.position, 0.8, 0.7);
  }

  /**
   * 壊れた部品の後始末をする。
   * @param dt 経過秒数
   * @param world 戦場
   */
  private checkDamage(dt: number, world: World): void {
    const scorch = (material: HullMaterial, part: BossPart, size: number): void => {
      if (!part.destroyed || material.hull.uGlow.value === 0) return;
      material.hull.uGlow.value = 0;
      material.color.setScalar(0.28);
      world.recordBreak(part.position, size, part.score, part.velocity);
    };
    for (const turret of this.turrets) {
      const { part } = turret.mount;
      part.fade(dt);
      turret.material.flash = part.flash;
      scorch(turret.material, part, 16);
    }
    this.generators.forEach((part, i) => {
      const material = this.generatorMaterials[i] as HullMaterial;
      part.fade(dt);
      material.flash = part.flash;
      const fresh = part.destroyed && material.hull.uGlow.value !== 0;
      scorch(material, part, 24);
      if (fresh && !this.generators.every((g) => g.destroyed)) this.message = '発生器を 1 基破壊！反対側にもう 1 基あります。';
    });
    this.bridge.fade(dt);
    this.hullMaterial.flash = this.bridge.flash * 0.16;

    if (!this.exposed && this.generators.every((part) => part.destroyed)) {
      this.exposed = true;
      this.bridge.vulnerable = true;
      this.message = '防御膜が消失！艦橋に攻撃を集中してください！';
      this.cannonTimer.interval = 7.5;
      world.effects.sound('gate', this.bridge.position, 2);
      world.effects.shake(0.6, this.bridge.position);
    }
    // 壊れた場所から、ときどき火が噴き出す
    this.blastWait -= dt;
    if (this.blastWait > 0) return;
    this.blastWait = this.random.range(0.5, 1.1);
    const burning = this.targets.filter((part) => part.destroyed);
    if (burning.length > 0 && !this.defeated) {
      const { position } = this.random.pick(burning);
      world.effects.explosion(vector.copy(position).add(aim.set(this.random.range(-5, 5), 2, this.random.range(-5, 5))), 3.4);
    }
  }

  /**
   * 砲台を自機へ向けて撃つ。
   * @param dt 経過秒数
   * @param world 戦場
   * @param active 攻撃してよいか
   */
  private updateTurrets(dt: number, world: World, active: boolean): void {
    turn.copy(this.object.quaternion).invert();
    for (const turret of this.turrets) {
      const { part } = turret.mount;
      if (part.destroyed) {
        turret.head.rotation.x = damp(turret.head.rotation.x, 0.4, 2, dt);
        continue;
      }
      aim.copy(world.player.position).sub(part.position);
      const distance = aim.length();
      aim.normalize().applyQuaternion(turn);
      // 甲板より下は撃てない
      const reachable = aim.y > -0.12;
      aim.y = Math.max(aim.y, 0);
      matrix.lookAt(ORIGIN, aim, UP);
      turret.head.quaternion.slerp(new Quaternion().setFromRotationMatrix(matrix), 1 - Math.exp(-2.6 * dt));
      if (!active) continue;
      if (turret.burst > 0) {
        turret.gap -= dt;
        if (turret.gap <= 0) {
          turret.burst--;
          turret.gap = 0.16;
          world.enemyFire(part.position, 'aimed', aim);
        }
      } else if (turret.timer.update(dt * world.tuning.fireRate) && reachable && distance < 430) {
        turret.burst = 3;
        turret.gap = 0;
      }
    }
  }

  /**
   * 主砲・ミサイル・艦載機・弾幕を繰り出す。
   * @param dt 経過秒数
   * @param world 戦場
   */
  private attack(dt: number, world: World): void {
    const rate = dt * world.tuning.fireRate;
    const { center, radius } = this.context;
    if (this.cannonTimer.update(rate)) {
      vector.copy(world.player.position).sub(this.object.position).normalize();
      if (vector.dot(this.cannon.direction) > 0.72) this.cannon.start(world);
      else this.cannonTimer.delay(1);
    }
    if (this.salvo.update(rate)) {
      for (let i = 0; i < 4; i++) {
        vector.set(this.random.range(-0.3, 0.3) * HULL.width, 0.36 * HULL.height, this.random.range(0, 0.4) * HULL.length);
        vector.applyMatrix4(this.object.matrixWorld);
        world.launchEnemyMissile(vector, aim.set(this.random.range(-0.5, 0.5), 1, this.random.range(-0.5, 0.5)));
      }
    }
    const escorts = world.enemies.length;
    if (this.launch.update(dt) && escorts < 4) {
      for (const side of [1, -1]) {
        vector.set(side * 0.6 * HULL.width, 0, 0.3 * HULL.length).applyMatrix4(this.object.matrixWorld);
        aim.set(side, 0.4, 0.3).applyQuaternion(this.object.quaternion);
        world.spawnDogfighter(this.exposed ? 'lancer' : 'fighter', vector, aim, center, radius * 0.85);
      }
    }
    if (this.exposed && this.flak.update(rate)) this.fireFlak(world);
  }

  /**
   * 艦橋から、自機を囲むように弾を撒く。
   * @param world 戦場
   */
  private fireFlak(world: World): void {
    const from = this.bridge.position;
    aim.copy(world.player.position).addScaledVector(world.player.velocity, 0.7).sub(from).normalize();
    const side = new Vector3().crossVectors(aim, UP).normalize();
    const up = new Vector3().crossVectors(side, aim);
    const count = 10;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + this.yaw * 7;
      const shot = aim.clone().addScaledVector(side, Math.cos(angle) * 0.17).addScaledVector(up, Math.sin(angle) * 0.17);
      world.enemyShot(from, shot.normalize().multiplyScalar(98 * world.tuning.shotSpeed), 10, 7);
    }
    world.effects.sound('enemyShot', from, 1.4, 0.65);
  }

  /** @inheritdoc */
  collapse(dt: number, world: World): boolean {
    this.cannon.cancel();
    this.collapseTime += dt;
    const t = this.collapseTime;
    this.yawRate *= Math.exp(-dt);
    this.yaw += this.yawRate * dt;
    this.pose(dt);
    this.shield.visible = false;
    this.blastWait -= dt;
    if (this.blastWait <= 0) {
      this.blastWait = t < 2.6 ? 0.13 : 0.22;
      vector.set(
        this.random.range(-0.4, 0.4) * HULL.width,
        this.random.range(-0.2, 0.4) * HULL.height,
        this.random.range(-0.45, 0.45) * HULL.length,
      );
      world.effects.explosion(vector.applyMatrix4(this.object.matrixWorld), this.random.range(14, 32));
    }
    if (t > 2.6) {
      if (this.hull.visible) {
        // 船体の中央で大爆発が起き、前後に折れる
        this.hull.visible = false;
        for (const half of this.halves) half.visible = true;
        world.effects.explosion(this.focus, 85);
        world.effects.shake(1);
      }
      const gap = easeOutCubic(clamp((t - 2.6) / 5, 0, 1));
      this.halves.forEach((half, i) => {
        const side = i === 0 ? -1 : 1;
        half.position.set(0, -gap * 34, side * gap * 60);
        half.rotation.set(side * gap * 0.32, 0, side * gap * 0.2);
      });
    }
    return t > 6.6;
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
