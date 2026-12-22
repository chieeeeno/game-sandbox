/** ミサイルのテスト。 */
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ENEMY_MISSILE, Missile, PLAYER_MISSILE } from './missile';

/** 自機が止まっているときの前進の速度。 */
const STILL = new Vector3();

/**
 * 相手に最も近づいた距離を測る。
 * @param missile ミサイル
 * @param goal 相手
 * @param move 毎フレーム相手を動かす処理
 * @returns 最も近づいた距離
 */
function closest(missile: Missile, goal: { position: Vector3 }, move: (dt: number) => void = () => undefined): number {
  let best = Number.POSITIVE_INFINITY;
  while (missile.alive) {
    move(1 / 60);
    missile.update(1 / 60, STILL);
    best = Math.min(best, missile.position.distanceTo(goal.position));
  }
  return best;
}

describe('Missile', () => {
  it('横へ撃ち出しても、曲がって相手に届く', () => {
    const goal = { position: new Vector3(0, 0, -200), alive: true };
    const missile = new Missile('player', PLAYER_MISSILE, new Vector3(), new Vector3(1, 0.4, -0.6), goal);
    expect(closest(missile, goal)).toBeLessThan(6);
  });

  it('動く相手も追いかける', () => {
    const goal = { position: new Vector3(40, 0, -150), alive: true };
    const missile = new Missile('player', PLAYER_MISSILE, new Vector3(), new Vector3(0, 0, -1), goal);
    expect(closest(missile, goal, (dt) => goal.position.x += 45 * dt)).toBeLessThan(6);
  });

  it('相手がいなくなったら、まっすぐ飛んで寿命で消える', () => {
    const goal = { position: new Vector3(100, 0, 0), alive: false };
    const missile = new Missile('player', PLAYER_MISSILE, new Vector3(), new Vector3(0, 0, -1), goal);
    closest(missile, goal);
    expect(missile.goal).toBeNull();
    expect(missile.position.x).toBeCloseTo(0);
    expect(missile.shotDown).toBe(false);
  });

  it('敵のミサイルは曲がりが緩く、撃ち落とせる', () => {
    expect(ENEMY_MISSILE.turn).toBeLessThan(PLAYER_MISSILE.turn);
    const missile = new Missile('enemy', ENEMY_MISSILE, new Vector3(), new Vector3(0, 0, 1), null);
    expect(missile.lockable).toBe(true);
    missile.hit(1, missile.position, 'gun');
    expect(missile.alive).toBe(false);
    expect(missile.shotDown).toBe(true);
  });
});
