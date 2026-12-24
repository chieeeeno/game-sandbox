/** 自機の状態。耐久力・加速の残量・ミサイル・回避行動を管理する。 */
import { Quaternion, Vector3 } from 'three';
import { approach, clamp, damp, easeInOutCubic } from '../core/math';
import { PLAYER } from './balance';

/** 自機。位置と向きは操縦の計算（flight.ts）が書き込む。 */
export class Player {
  /** 位置。 */
  readonly position = new Vector3();
  /** 速度。 */
  readonly velocity = new Vector3();
  /** 向き。 */
  readonly quaternion = new Quaternion();
  /** 機首の向き。 */
  readonly forward = new Vector3(0, 0, -1);
  /** 照準の向き。 */
  readonly aim = new Vector3(0, 0, -1);
  /** 耐久力。 */
  hp: number = PLAYER.maxHp;
  /** 加速と減速に使う残量（0〜1）。 */
  energy = 1;
  /** 残量を使い切り、回復を待っている状態か。 */
  overheated = false;
  /** 持っているミサイル（補充の途中は小数になる）。 */
  missiles: number = PLAYER.missiles;
  /** 持てるミサイルの最大数。 */
  missileCapacity: number = PLAYER.missiles;
  /** 機銃の段階（1〜3）。 */
  gunLevel = 1;
  /** 無敵の残り時間（秒）。 */
  invulnerable = 0;
  /** 加速しているか。 */
  boosting = false;
  /** 減速しているか。 */
  braking = false;
  /** 加速の度合い（0〜1、なめらかに変わる）。演出に使う。 */
  thrust = 0;
  /** 機体の傾き（ラジアン）。 */
  bank = 0;
  /** 回避行動の向き。左が -1、右が 1。 */
  rollDirection: -1 | 1 = 1;
  /** 回避行動の残り時間（秒）。 */
  private rollLeft = 0;
  /** 次に回避できるまでの時間（秒）。 */
  private rollWait = 0;
  /** 残量の回復が始まるまでの時間（秒）。 */
  private recoverWait = 0;

  /** 生きているか。 */
  get alive(): boolean {
    return this.hp > 0;
  }

  /** 回避行動の最中か。この間は敵の弾を弾く。 */
  get rolling(): boolean {
    return this.rollLeft > 0;
  }

  /** 回避行動による回転の角度（ラジアン）。 */
  get rollAngle(): number {
    if (this.rollLeft <= 0) return 0;
    return -this.rollDirection * easeInOutCubic(1 - this.rollLeft / PLAYER.rollTime) * Math.PI * 2;
  }

  /**
   * 回避行動を始める。
   * @param direction 向き
   * @returns 始められたか
   */
  startRoll(direction: -1 | 1): boolean {
    if (this.rollLeft > 0 || this.rollWait > 0) return false;
    this.rollLeft = PLAYER.rollTime;
    this.rollDirection = direction;
    return true;
  }

  /**
   * 時間とともに変わる状態を進める。
   * @param dt 経過秒数
   * @param wantsBoost 加速したいか
   * @param wantsBrake 減速したいか
   */
  updateStatus(dt: number, wantsBoost: boolean, wantsBrake: boolean): void {
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    if (this.rollLeft > 0) {
      this.rollLeft -= dt;
      if (this.rollLeft <= 0) this.rollWait = PLAYER.rollCooldown;
    } else {
      this.rollWait = Math.max(0, this.rollWait - dt);
    }

    const usable = !this.overheated && this.energy > 0;
    this.boosting = wantsBoost && usable;
    this.braking = wantsBrake && !wantsBoost && usable;
    if (this.boosting || this.braking) {
      this.energy = Math.max(0, this.energy - dt * (this.boosting ? 0.34 : 0.24));
      this.recoverWait = 0.45;
      if (this.energy === 0) this.overheated = true;
    } else {
      this.recoverWait -= dt;
      if (this.recoverWait <= 0) this.energy = Math.min(1, this.energy + dt * 0.36);
      if (this.overheated && this.energy >= 0.35) this.overheated = false;
    }
    this.thrust = damp(this.thrust, this.boosting ? 1 : this.braking ? -0.5 : 0, 6, dt);
    this.missiles = approach(this.missiles, this.missileCapacity, dt / PLAYER.missileReload);
  }

  /**
   * ダメージを受ける。
   * @param amount 量
   * @returns 実際に受けた量（無敵のときは 0）
   */
  takeDamage(amount: number): number {
    if (!this.alive || this.invulnerable > 0 || amount <= 0) return 0;
    const taken = Math.min(this.hp, amount);
    this.hp -= taken;
    this.invulnerable = PLAYER.invulnerableTime;
    return taken;
  }

  /**
   * 耐久力を回復する。
   * @param amount 量
   */
  heal(amount: number): void {
    if (this.alive) this.hp = clamp(this.hp + amount, 0, PLAYER.maxHp);
  }

  /** 機銃を 1 段階強くする。 */
  upgradeGun(): void {
    this.gunLevel = Math.min(PLAYER.maxGunLevel, this.gunLevel + 1);
  }

  /** ミサイルをすべて補充し、持てる数を増やす。 */
  addMissiles(): void {
    this.missileCapacity = Math.min(PLAYER.missilesLimit, this.missileCapacity + 1);
    this.missiles = this.missileCapacity;
  }

  /** 撃てるミサイルの数。 */
  get readyMissiles(): number {
    return Math.floor(this.missiles + 1e-6);
  }

  /** やり直しのために状態を戻す。強化した装備は残す。 */
  revive(): void {
    this.hp = PLAYER.maxHp;
    this.energy = 1;
    this.overheated = false;
    this.missiles = this.missileCapacity;
    this.invulnerable = 2;
    this.boosting = false;
    this.braking = false;
    this.thrust = 0;
    this.bank = 0;
    this.rollLeft = 0;
    this.rollWait = 0;
  }
}
