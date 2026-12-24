/** 戦場の状態。自機・敵・弾・品物・障害物を動かし、当たりを判定する。 */
import { Quaternion, Vector3 } from 'three';
import { Random } from '../core/math';
import { RailFrame } from '../core/rail';
import type { Rail } from '../core/rail';
import type { DifficultyTuning } from './balance';
import { PLAYER } from './balance';
import { penetrate, segmentObstacle, segmentSphere } from './collision';
import type { Obstacle } from './collision';
import type { PickupKind, WaveSpec } from './director';
import { DogfightBrain } from './dogfight';
import type { Effects } from './effects';
import { Enemy } from './enemy';
import type { EnemyKind, EnemyShotKind } from './enemySpecs';
import { leadPosition } from './homing';
import { ENEMY_MISSILE, Missile, PLAYER_MISSILE } from './missile';
import { createFormation, createPath } from './patterns';
import type { Player } from './player';
import type { ScoreKeeper } from './scoring';
import { ShotPool } from './shots';
import type { Target } from './target';
import type { View, ViewFactory } from './views';

/** 画面に知らせたい出来事。 */
export type Notice =
  /** 敵を倒した。 */
  | { readonly type: 'kill'; readonly points: number; readonly position: Vector3 }
  /** 品物を拾った。 */
  | { readonly type: 'pickup'; readonly kind: PickupKind }
  /** 自機が傷ついた。 */
  | { readonly type: 'hurt'; readonly amount: number }
  /** 弾が敵に当たった。 */
  | { readonly type: 'hit' };

/** 落ちている品物。 */
export interface Pickup {
  /** 種類。 */
  readonly kind: PickupKind;
  /** 位置。 */
  readonly position: Vector3;
  /** 表示物。 */
  readonly view: View;
  /** 現れてからの時間（秒）。 */
  age: number;
}

/** 計算用の一時領域。 */
const vector = new Vector3();
/** 計算用の一時領域。 */
const aimAt = new Vector3();
/** 計算用の一時領域。 */
const push = new Vector3();
/** 計算用の一時領域。 */
const turn = new Quaternion();
/** 止まっている物の速度。 */
const ZERO = new Vector3();

/** 敵の弾 1 発の威力。 */
const ENEMY_SHOT_DAMAGE = 8;
/** 敵の弾の、自機の前進を基準にした速さ。 */
const ENEMY_SHOT_SPEED = 92;

/** 戦場の状態。 */
export class World {
  /** 現在のレール。ボス戦のときは null。 */
  rail: Rail | null = null;
  /** レール上で自機がいる距離。 */
  railDistance = 0;
  /** 自機の前進の速度。敵や弾もこの速度に乗って動く。ボス戦では 0。 */
  readonly carrier = new Vector3();
  /** 自機が進んでいる向き。 */
  readonly forward = new Vector3(0, 0, -1);
  /** 現在の敵。 */
  readonly enemies: Enemy[] = [];
  /** 飛んでいるミサイル。 */
  readonly missiles: Missile[] = [];
  /** 飛んでいる弾。 */
  readonly shots = new ShotPool(420);
  /** 落ちている品物。 */
  readonly pickups: Pickup[] = [];
  /** すべての障害物。 */
  obstacles: readonly Obstacle[] = [];
  /** ボスの部品など、敵の一覧とは別に管理される相手。 */
  extraTargets: readonly Target[] = [];
  /** 画面に知らせたい出来事。読み取った側が空にする。 */
  readonly notices: Notice[] = [];
  /** 障害物に当たって押し戻される量。操縦の側が読み取る。 */
  readonly nudge = new Vector3();
  /** 乱数。 */
  readonly random = new Random(20770401);
  /** 自機の近くにある障害物。 */
  readonly nearby: Obstacle[] = [];
  /** 近くの障害物を調べ直すまでの時間（秒）。 */
  private scanWait = 0;
  /** 今フレームで撃てる相手の一覧。 */
  private readonly targetList: Target[] = [];
  /** 障害物の近くを通り過ぎた音を鳴らすまでの時間（秒）。 */
  private flybyWait = 0;

  /**
   * @param player 自機
   * @param score 得点
   * @param effects 演出の出口
   * @param views 表示物の用意
   * @param tuning 難易度の倍率
   */
  constructor(
    readonly player: Player,
    readonly score: ScoreKeeper,
    readonly effects: Effects,
    readonly views: ViewFactory,
    readonly tuning: DifficultyTuning,
  ) {}

  /** 今撃てる相手の一覧。 */
  get targets(): readonly Target[] {
    return this.targetList;
  }

  /** 撃てる相手の一覧を作り直す。 */
  refreshTargets(): void {
    this.targetList.length = 0;
    for (const enemy of this.enemies) if (enemy.alive && enemy.lockable) this.targetList.push(enemy);
    for (const missile of this.missiles) if (missile.alive && missile.side === 'enemy') this.targetList.push(missile);
    for (const target of this.extraTargets) if (target.alive) this.targetList.push(target);
  }

  /**
   * 敵の一団を出す。
   * @param wave 一団の指定
   */
  spawnWave(wave: WaveSpec): void {
    const path = createPath(wave.pattern, {
      x: wave.x ?? 0,
      y: wave.y ?? 2,
      z: wave.z ?? 85,
      hold: wave.hold ?? 2.5,
      side: wave.side ?? 1,
    });
    const slots = createFormation(wave.formation, wave.count, wave.spacing ?? 11);
    slots.forEach((slot, i) => {
      this.addEnemy(new Enemy(wave.kind, { kind: 'path', path, slot }, this.views.enemy(wave.kind), this.tuning.health, this.tuning.fireRate, i * 0.31));
    });
  }

  /**
   * その場に固定された敵を置く。
   * @param kind 種類
   * @param distance レール上の距離
   * @param x 左右の位置
   * @param y 上下の位置
   * @param roll 取り付ける面の向き（ラジアン、0 で上向き）
   */
  placeOnRail(kind: EnemyKind, distance: number, x: number, y: number, roll = 0): void {
    if (!this.rail) return;
    const frame = this.rail.sample(distance, new RailFrame());
    const base = frame.quaternion.clone().multiply(turn.setFromAxisAngle(vector.set(0, 0, 1), roll));
    const position = this.rail.toWorld(distance, x, y, new Vector3());
    this.placeAt(kind, position, base, distance);
  }

  /**
   * 指定した場所と向きに、固定された敵を置く。
   * @param kind 種類
   * @param position 位置
   * @param base 土台の向き
   * @param distance 通り過ぎたとみなすレール上の距離
   * @returns 置いた敵
   */
  placeAt(kind: EnemyKind, position: Vector3, base: Quaternion, distance = Number.POSITIVE_INFINITY): Enemy {
    const enemy = new Enemy(
      kind,
      { kind: 'anchor', distance, base: base.clone() },
      this.views.enemy(kind),
      this.tuning.health,
      this.tuning.fireRate,
      this.random.range(0, 0.8),
    );
    enemy.position.copy(position);
    this.addEnemy(enemy);
    return enemy;
  }

  /**
   * 自由に飛び回る敵を出す。
   * @param kind 種類
   * @param position 位置
   * @param heading 向き
   * @param center 戦域の中心
   * @param radius 戦域の半径
   */
  spawnDogfighter(kind: EnemyKind, position: Vector3, heading: Vector3, center: Vector3, radius: number): void {
    const brain = new DogfightBrain(center, radius, this.random);
    const enemy = new Enemy(kind, { kind: 'dogfight', brain }, this.views.enemy(kind), this.tuning.health, this.tuning.fireRate);
    enemy.position.copy(position);
    enemy.heading.copy(heading).normalize();
    enemy.velocity.copy(enemy.heading).multiplyScalar(60);
    this.addEnemy(enemy);
  }

  /**
   * 敵を加える。
   * @param enemy 加える敵
   */
  private addEnemy(enemy: Enemy): void {
    this.enemies.push(enemy);
    this.score.spawned++;
  }

  /**
   * 品物を置く。
   * @param kind 種類
   * @param position 位置
   */
  dropPickup(kind: PickupKind, position: Vector3): void {
    const view = this.views.pickup(kind);
    view.object.position.copy(position);
    this.pickups.push({ kind, position: position.clone(), view, age: 0 });
  }

  /**
   * 敵が自機を狙って撃つ。
   * @param from 撃つ位置
   * @param kind 弾の種類
   * @param heading 敵の向き
   */
  enemyFire(from: Vector3, kind: EnemyShotKind, heading: Vector3): void {
    if (kind === 'homing') {
      this.launchEnemyMissile(from, heading);
      return;
    }
    const speed = ENEMY_SHOT_SPEED * this.tuning.shotSpeed;
    vector.copy(this.player.velocity).sub(this.carrier);
    leadPosition(from, ZERO, this.player.position, vector, speed, aimAt);
    aimAt.sub(from).normalize();
    const spread = kind === 'spread' ? [-0.13, 0, 0.13] : [0];
    for (const angle of spread) {
      vector.copy(aimAt).applyAxisAngle(UP, angle);
      vector.x += this.random.range(-0.012, 0.012);
      vector.y += this.random.range(-0.012, 0.012);
      this.enemyShot(from, vector.normalize().multiplyScalar(speed));
    }
    this.effects.sound('enemyShot', from, 0.7);
  }

  /**
   * 敵の弾を 1 発飛ばす。
   * @param from 位置
   * @param velocity 自機の前進を基準にした速度
   * @param damage 威力
   * @param life 寿命（秒）
   */
  enemyShot(from: Vector3, velocity: Vector3, damage = ENEMY_SHOT_DAMAGE, life = 6): void {
    this.shots.spawn('enemy', from, velocity, damage, life, 1.05);
  }

  /**
   * 敵のミサイルを撃つ。
   * @param from 位置
   * @param direction 向き
   */
  launchEnemyMissile(from: Vector3, direction: Vector3): void {
    this.missiles.push(new Missile('enemy', ENEMY_MISSILE, from, direction, this.player));
    this.effects.sound('missile', from, 0.6, 0.8);
  }

  /**
   * 自機のミサイルを撃つ。
   * @param from 位置
   * @param direction 向き
   * @param target 追いかける相手
   */
  launchPlayerMissile(from: Vector3, direction: Vector3, target: Target): void {
    this.missiles.push(new Missile('player', PLAYER_MISSILE, from, direction, target));
    this.effects.sound('missile', null, 0.75);
  }

  /**
   * 自機にダメージを与える。
   * @param amount 難易度の倍率を掛ける前の量
   * @param at 当たった位置
   * @returns 実際に傷ついたか
   */
  damagePlayer(amount: number, at: Vector3): boolean {
    const taken = this.player.takeDamage(amount * this.tuning.damage);
    if (taken <= 0) return false;
    this.score.damageTaken += taken;
    this.notices.push({ type: 'hurt', amount: taken });
    this.effects.impact(at, 2);
    this.effects.sound('playerHit');
    this.effects.shake(Math.min(0.75, 0.3 + taken * 0.018));
    return true;
  }

  /**
   * 敵を倒したときの後始末をする。
   * @param position 位置
   * @param size 爆発の大きさ
   * @param score 基本点
   * @param velocity 倒した物の速度
   * @param counted 撃墜数に含めるか
   */
  recordKill(position: Vector3, size: number, score: number, velocity: Vector3, counted = false): void {
    const points = this.score.addKill(score, counted);
    this.notices.push({ type: 'kill', points, position: position.clone() });
    this.effects.explosion(position, size, velocity);
  }

  /**
   * ボスの部品が壊れたことを記録する。自機が傷ついていれば、修理品を落とす。
   * @param position 位置
   * @param size 爆発の大きさ
   * @param score 基本点
   * @param velocity 部品の速度
   */
  recordBreak(position: Vector3, size: number, score: number, velocity: Vector3): void {
    this.recordKill(position, size, score, velocity);
    if (this.player.hp < 60) this.dropPickup('repair', position);
  }

  /**
   * 1 フレーム分進める。
   * @param dt 経過秒数
   */
  update(dt: number): void {
    this.score.update(dt);
    for (const enemy of this.enemies) if (enemy.alive) enemy.update(dt, this);
    this.shots.update(dt, this.carrier);
    for (const missile of this.missiles) missile.update(dt, this.carrier);
    this.refreshTargets();
    this.scanObstacles(dt);
    this.resolveShots();
    this.resolveMissiles();
    this.resolvePlayer(dt);
    this.updatePickups(dt);
    this.sweep();
  }

  /**
   * 自機の近くの障害物を調べ直す。すべてと毎回比べると重いため、一定の間隔で絞り込む。
   * @param dt 経過秒数
   */
  private scanObstacles(dt: number): void {
    this.scanWait -= dt;
    if (this.scanWait > 0) return;
    this.scanWait = 0.2;
    this.nearby.length = 0;
    for (const obstacle of this.obstacles) {
      vector.copy(obstacle.center).sub(this.player.position);
      const along = vector.dot(this.forward);
      if (along < -40 - obstacle.radius || along > 320 + obstacle.radius) continue;
      if (vector.lengthSq() - along * along > (90 + obstacle.radius) ** 2) continue;
      this.nearby.push(obstacle);
    }
  }

  /** 弾の当たりを判定する。 */
  private resolveShots(): void {
    const { player } = this;
    for (const shot of this.shots.items) {
      if (!shot.active) continue;
      if (shot.side === 'enemy') {
        const reach = player.rolling ? PLAYER.deflectRadius : PLAYER.radius + shot.radius;
        if (player.alive && segmentSphere(shot.previous, shot.position, player.position, reach) >= 0) {
          shot.active = false;
          if (player.rolling) this.deflect(shot.position);
          else this.damagePlayer(shot.damage, shot.position);
          continue;
        }
      } else {
        let first = 2;
        let victim: Target | null = null;
        for (const target of this.targetList) {
          if (!target.alive) continue;
          const t = segmentSphere(shot.previous, shot.position, target.position, target.radius + shot.radius);
          if (t >= 0 && t < first) {
            first = t;
            victim = target;
          }
        }
        if (victim) {
          shot.active = false;
          vector.lerpVectors(shot.previous, shot.position, first);
          this.strike(victim, shot.damage, vector, 'gun');
          continue;
        }
      }
      for (const obstacle of this.nearby) {
        if (!obstacle.enabled) continue;
        const t = segmentObstacle(shot.previous, shot.position, obstacle);
        if (t < 0) continue;
        shot.active = false;
        if (shot.side === 'player') this.effects.impact(vector.lerpVectors(shot.previous, shot.position, t), 0.6);
        break;
      }
    }
  }

  /**
   * 回避行動で弾を弾く。
   * @param at 弾の位置
   */
  private deflect(at: Vector3): void {
    this.effects.impact(at, 1.2);
    this.effects.sound('deflect', null, 0.6);
    this.score.add(20);
  }

  /**
   * 相手に攻撃を当てる。
   * @param target 相手
   * @param damage 威力
   * @param at 当たった位置
   * @param kind 攻撃の種類
   */
  private strike(target: Target, damage: number, at: Vector3, kind: 'gun' | 'missile'): void {
    target.hit(damage, at, kind);
    this.notices.push({ type: 'hit' });
    if (kind === 'gun') {
      this.effects.impact(at, 1);
      this.effects.sound('hit', at, 0.5, this.random.range(0.92, 1.1));
    } else {
      this.effects.explosion(at, 2.6, target.velocity);
    }
  }

  /** ミサイルの当たりを判定する。 */
  private resolveMissiles(): void {
    const { player } = this;
    for (const missile of this.missiles) {
      if (!missile.alive) {
        if (missile.shotDown) this.recordKill(missile.position, 2.2, 50, missile.velocity);
        continue;
      }
      if (missile.side === 'enemy') {
        const reach = player.rolling ? PLAYER.deflectRadius : PLAYER.radius + missile.radius;
        if (player.alive && segmentSphere(missile.previous, missile.position, player.position, reach) >= 0) {
          missile.alive = false;
          this.effects.explosion(missile.position, 2.4, missile.velocity);
          if (player.rolling) this.deflect(missile.position);
          else this.damagePlayer(missile.spec.damage, missile.position);
          continue;
        }
      } else {
        const goal = this.targetList.find(
          (target) =>
            target.alive &&
            segmentSphere(missile.previous, missile.position, target.position, target.radius + missile.radius) >= 0,
        );
        if (goal) {
          missile.alive = false;
          this.strike(goal, missile.spec.damage, missile.position, 'missile');
          continue;
        }
      }
      for (const obstacle of this.nearby) {
        if (!obstacle.enabled || segmentObstacle(missile.previous, missile.position, obstacle) < 0) continue;
        missile.alive = false;
        this.effects.explosion(missile.position, 2.2);
        break;
      }
    }
  }

  /**
   * 自機と、敵の機体や障害物との衝突を判定する。
   * @param dt 経過秒数
   */
  private resolvePlayer(dt: number): void {
    const { player } = this;
    this.nudge.set(0, 0, 0);
    this.flybyWait -= dt;
    if (!player.alive) return;
    for (const enemy of this.enemies) {
      if (!enemy.alive || !enemy.lockable) continue;
      const reach = enemy.radius * 0.72 + PLAYER.radius;
      const distanceSq = enemy.position.distanceToSquared(player.position);
      if (distanceSq < reach * reach) {
        if (this.damagePlayer(enemy.spec.ram, player.position)) enemy.hit(90, player.position, 'ram');
      } else if (distanceSq < 30 * 30 && this.flybyWait <= 0 && enemy.motion.kind !== 'anchor') {
        this.effects.sound('flyby', enemy.position, 0.7);
        this.flybyWait = 0.7;
      }
    }
    for (const obstacle of this.nearby) {
      if (!obstacle.enabled) continue;
      const depth = penetrate(player.position, PLAYER.radius, obstacle, push);
      if (depth <= 0) continue;
      this.nudge.addScaledVector(push, depth);
      if (this.damagePlayer(obstacle.damage, player.position)) this.effects.sound('armor');
    }
  }

  /**
   * 品物を動かし、拾ったかを判定する。
   * @param dt 経過秒数
   */
  private updatePickups(dt: number): void {
    const { player } = this;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i] as Pickup;
      item.age += dt;
      vector.copy(player.position).sub(item.position);
      const distance = vector.length();
      // 近くを通れば吸い寄せる
      if (player.alive && distance < 22 && distance > 0.1) item.position.addScaledVector(vector, Math.min(1, (dt * 90) / distance));
      item.view.object.position.copy(item.position);
      item.view.object.rotation.set(0, item.age * 1.8, 0);
      const behind = vector.dot(this.forward) > 40 && this.rail !== null;
      if (player.alive && distance < 6.5) {
        this.collect(item.kind);
      } else if (!behind && item.age < 40) {
        continue;
      }
      item.view.release();
      this.pickups.splice(i, 1);
    }
  }

  /**
   * 品物の効果を適用する。
   * @param kind 種類
   */
  private collect(kind: PickupKind): void {
    if (kind === 'repair') this.player.heal(35);
    else if (kind === 'power') this.player.upgradeGun();
    else this.player.addMissiles();
    this.score.add(300);
    this.notices.push({ type: 'pickup', kind });
    this.effects.sound('pickup');
  }

  /** 倒れた敵と消えたミサイルを片付ける。 */
  private sweep(): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i] as Enemy;
      if (enemy.alive) continue;
      if (!enemy.escaped) {
        this.recordKill(enemy.position, enemy.radius, enemy.spec.score, enemy.velocity, true);
        this.dropReward(enemy);
      }
      enemy.dispose();
      this.enemies.splice(i, 1);
    }
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      if (!(this.missiles[i] as Missile).alive) this.missiles.splice(i, 1);
    }
  }

  /**
   * 倒した敵に応じて品物を落とす。
   * @param enemy 倒した敵
   */
  private dropReward(enemy: Enemy): void {
    const hurt = this.player.hp < 60;
    if (enemy.kind === 'gunship') this.dropPickup(hurt ? 'repair' : 'power', enemy.position);
    // ボス戦では回復の機会が少ないので、傷ついているときに護衛を倒せば修理品が出るようにする
    else if (enemy.motion.kind === 'dogfight' && hurt) this.dropPickup('repair', enemy.position);
  }

  /** 敵の弾とミサイルをすべて消す。ボスを倒した直後などに使う。 */
  clearHostileFire(): void {
    this.shots.clear('enemy');
    for (const missile of this.missiles) {
      if (missile.side === 'enemy') {
        missile.alive = false;
        this.effects.explosion(missile.position, 1.6, missile.velocity);
      }
    }
  }

  /** 敵・弾・品物をすべて片付ける。 */
  clear(): void {
    for (const enemy of this.enemies) enemy.dispose();
    for (const item of this.pickups) item.view.release();
    this.enemies.length = 0;
    this.pickups.length = 0;
    this.missiles.length = 0;
    this.nearby.length = 0;
    this.notices.length = 0;
    this.scanWait = 0;
    this.shots.clear();
    this.nudge.set(0, 0, 0);
    this.refreshTargets();
  }
}

/** 真上の向き。 */
const UP = new Vector3(0, 1, 0);
