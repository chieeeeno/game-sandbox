/** 自機の武器。機銃の連射と、ミサイルのロックオンから発射までを受け持つ。 */
import { Vector3 } from 'three';
import { GUN_LEVELS, GUN_SHOT_SPEED, LOCK_ON } from './balance';
import { assistAim } from './homing';
import { LockOnSystem } from './lockon';
import type { Target } from './target';
import type { World } from './world';

/** 武器の操作内容。 */
export interface WeaponControl {
  /** 機銃を撃っているか。 */
  readonly fire: boolean;
  /** 敵が照準に入ったら自動で撃つか。 */
  readonly autoFire: boolean;
  /** ミサイルのボタンを押しているか。 */
  readonly missile: boolean;
  /** 照準の補助が働く角度（ラジアン）。 */
  readonly assistCone: number;
}

/** 自動で撃ち始める角度（ラジアン）。 */
const AUTO_FIRE_CONE = 0.24;
/** 機銃の弾が届く距離。 */
const GUN_RANGE = 430;

/** 銃口の位置（機体を基準にした座標）。 */
const MUZZLES: readonly (readonly [number, number, number])[] = [
  [1.05, -0.36, -3.2],
  [-1.05, -0.36, -3.2],
  [4.6, -0.2, -3.4],
  [-4.6, -0.2, -3.4],
];

/** 計算用の一時領域。 */
const origin = new Vector3();
/** 計算用の一時領域。 */
const direction = new Vector3();
/** 計算用の一時領域。 */
const velocity = new Vector3();

/** 自機の武器。 */
export class PlayerWeapons {
  /** ロックオンの状態。 */
  readonly lockOn = new LockOnSystem<Target>();
  /** このフレームで機銃を撃っているか。 */
  firing = false;
  /** 銃口の光の強さ（撃った瞬間が 1）。 */
  muzzleFlash = 0;
  /** 次に撃てるまでの時間（秒）。 */
  private wait = 0;
  /** 発射を待っているミサイルの相手。 */
  private readonly queue: Target[] = [];
  /** 次のミサイルを出すまでの時間（秒）。 */
  private launchWait = 0;
  /** これまでに出したミサイルの数。左右交互に出すために使う。 */
  private launched = 0;

  /**
   * 1 フレーム分進める。
   * @param dt 経過秒数
   * @param control 操作内容
   * @param world 戦場
   */
  update(dt: number, control: WeaponControl, world: World): void {
    const { player } = world;
    this.muzzleFlash = Math.max(0, this.muzzleFlash - dt * 14);
    this.wait -= dt;
    if (!player.alive) {
      this.firing = false;
      this.reset();
      return;
    }
    this.firing = control.fire || (control.autoFire && this.hasTargetAhead(world));
    while (this.firing && this.wait <= 0) {
      this.shoot(world, control.assistCone);
      this.wait += (GUN_LEVELS[player.gunLevel - 1] ?? GUN_LEVELS[0]).interval;
    }
    if (this.wait < 0) this.wait = 0;

    const capacity = Math.max(0, player.readyMissiles - this.queue.length);
    const result = this.lockOn.update(
      dt,
      control.missile,
      player.position,
      player.aim,
      world.targets,
      capacity,
      LOCK_ON.cone + control.assistCone * 0.5,
    );
    if (result.added) world.effects.sound('lock', null, 0.55, 1 + this.lockOn.locks.length * 0.07);
    if (result.empty) world.effects.sound('lockEmpty', null, 0.5);
    if (result.launch) this.queue.push(...result.launch);

    this.launchWait -= dt;
    while (this.queue.length > 0 && this.launchWait <= 0) {
      const target = this.queue.shift() as Target;
      this.launchWait = Math.max(this.launchWait, 0) + 0.05;
      if (player.readyMissiles < 1) {
        this.queue.length = 0;
        break;
      }
      player.missiles -= 1;
      this.launch(world, target);
    }
  }

  /** ロックオンと発射待ちを取り消す。 */
  reset(): void {
    this.lockOn.clear();
    this.queue.length = 0;
  }

  /**
   * 照準の近くに敵がいるかを調べる。
   * @param world 戦場
   * @returns いるか
   */
  private hasTargetAhead(world: World): boolean {
    const { player } = world;
    return world.targets.some((target) => {
      direction.copy(target.position).sub(player.position);
      const distance = direction.length();
      if (distance > GUN_RANGE * 0.85) return false;
      const angle = Math.acos(Math.min(1, direction.dot(player.aim) / Math.max(distance, 0.01)));
      return angle - Math.atan(target.radius / Math.max(distance, 1)) < AUTO_FIRE_CONE;
    });
  }

  /**
   * 機銃を 1 回撃つ。
   * @param world 戦場
   * @param cone 照準の補助が働く角度
   */
  private shoot(world: World, cone: number): void {
    const { player } = world;
    const gun = GUN_LEVELS[player.gunLevel - 1] ?? GUN_LEVELS[0];
    assistAim(player.position, world.carrier, player.aim, world.targets, cone, GUN_SHOT_SPEED, GUN_RANGE, direction);
    // 左右の銃口から出た弾が、狙った先で交わるようにする
    const focus = velocity.copy(player.position).addScaledVector(direction, 190).clone();
    for (let i = 0; i < gun.barrels; i++) {
      const muzzle = MUZZLES[i] as readonly [number, number, number];
      origin.set(...muzzle).applyQuaternion(player.quaternion).add(player.position);
      velocity.copy(focus).sub(origin).normalize().multiplyScalar(GUN_SHOT_SPEED);
      world.shots.spawn('player', origin, velocity, gun.damage, GUN_RANGE / GUN_SHOT_SPEED, 0.75);
    }
    this.muzzleFlash = 1;
    world.effects.sound('laser', null, 0.42, world.random.range(0.96, 1.05));
  }

  /**
   * ミサイルを 1 発出す。
   * @param world 戦場
   * @param target 追いかける相手
   */
  private launch(world: World, target: Target): void {
    const { player } = world;
    const side = this.launched % 2 === 0 ? 1 : -1;
    const spread = Math.floor(this.launched / 2) % 4;
    this.launched++;
    origin.set(side * 2.2, -0.6, 0.4).applyQuaternion(player.quaternion).add(player.position);
    // 扇のように広げて出し、弧を描いて集まるようにする
    direction
      .set(side * (0.75 + spread * 0.12), 0.75 - spread * 0.42, -0.85)
      .normalize()
      .applyQuaternion(player.quaternion);
    world.launchPlayerMissile(origin, direction, target);
  }
}
