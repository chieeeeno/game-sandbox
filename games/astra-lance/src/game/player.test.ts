/** 自機の状態のテスト。 */
import { describe, expect, it } from 'vitest';
import { PLAYER } from './balance';
import { Player } from './player';

/**
 * 時間を進める。
 * @param player 対象
 * @param seconds 秒数
 * @param boost 加速するか
 * @param brake 減速するか
 */
function run(player: Player, seconds: number, boost = false, brake = false): void {
  for (let i = 0; i < Math.round(seconds * 60); i++) player.updateStatus(1 / 60, boost, brake);
}

describe('ダメージと回復', () => {
  it('被弾の直後は無敵になる', () => {
    const player = new Player();
    expect(player.takeDamage(10)).toBe(10);
    expect(player.takeDamage(10)).toBe(0);
    run(player, PLAYER.invulnerableTime + 0.1);
    expect(player.takeDamage(10)).toBe(10);
    expect(player.hp).toBe(80);
  });

  it('耐久力は 0 より下がらず、最大値を超えない', () => {
    const player = new Player();
    player.heal(50);
    expect(player.hp).toBe(100);
    expect(player.takeDamage(500)).toBe(100);
    expect(player.alive).toBe(false);
    player.heal(50);
    expect(player.hp).toBe(0);
    player.revive();
    expect(player.alive).toBe(true);
  });
});

describe('加速の残量', () => {
  it('使い切ると、しばらく回復するまで加速できない', () => {
    const player = new Player();
    run(player, 4, true);
    expect(player.overheated).toBe(true);
    expect(player.boosting).toBe(false);
    run(player, 2);
    expect(player.overheated).toBe(false);
    run(player, 0.1, true);
    expect(player.boosting).toBe(true);
  });

  it('加速と減速を同時に押したら加速を優先する', () => {
    const player = new Player();
    run(player, 0.1, true, true);
    expect(player.boosting).toBe(true);
    expect(player.braking).toBe(false);
  });
});

describe('回避行動', () => {
  it('連続では使えず、1 回転して終わる', () => {
    const player = new Player();
    expect(player.startRoll(1)).toBe(true);
    expect(player.startRoll(-1)).toBe(false);
    run(player, PLAYER.rollTime / 2);
    expect(player.rolling).toBe(true);
    expect(Math.abs(player.rollAngle)).toBeCloseTo(Math.PI, 0);
    run(player, PLAYER.rollTime / 2 + 0.05);
    expect(player.rolling).toBe(false);
    expect(player.startRoll(1)).toBe(false);
    run(player, PLAYER.rollCooldown + 0.05);
    expect(player.startRoll(1)).toBe(true);
  });
});

describe('装備', () => {
  it('ミサイルは時間とともに補充される', () => {
    const player = new Player();
    player.missiles = 0;
    run(player, PLAYER.missileReload * 2 + 0.05);
    expect(player.readyMissiles).toBe(2);
    run(player, 60);
    expect(player.readyMissiles).toBe(PLAYER.missiles);
  });

  it('強化には上限があり、やり直しても失わない', () => {
    const player = new Player();
    for (let i = 0; i < 10; i++) {
      player.upgradeGun();
      player.addMissiles();
    }
    expect(player.gunLevel).toBe(PLAYER.maxGunLevel);
    expect(player.missileCapacity).toBe(PLAYER.missilesLimit);
    player.revive();
    expect(player.gunLevel).toBe(PLAYER.maxGunLevel);
  });
});
