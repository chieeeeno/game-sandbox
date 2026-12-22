/** 戦場の状態のテスト。 */
import { Quaternion, Vector3 } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rail } from '../core/rail';
import { DIFFICULTY_TUNING } from './balance';
import { sphereObstacle } from './collision';
import type { Effects } from './effects';
import { NO_EFFECTS } from './effects';
import { Player } from './player';
import { ScoreKeeper } from './scoring';
import { EMPTY_VIEWS } from './views';
import { PlayerWeapons } from './weapons';
import type { WeaponControl } from './weapons';
import { World } from './world';

/** 何も撃っていない状態。 */
const HOLD_FIRE: WeaponControl = { fire: false, autoFire: false, missile: false, assistCone: 0.08 };

describe('World', () => {
  let world: World;
  let effects: Effects;

  beforeEach(() => {
    effects = { ...NO_EFFECTS, explosion: vi.fn(), sound: vi.fn() };
    world = new World(new Player(), new ScoreKeeper(), effects, EMPTY_VIEWS, DIFFICULTY_TUNING.normal);
    world.rail = new Rail([new Vector3(0, 0, 0), new Vector3(0, 0, -3000)]);
  });

  /**
   * 時間を進める。
   * @param seconds 秒数
   * @param each 毎フレームの追加処理
   */
  const run = (seconds: number, each: (dt: number) => void = () => undefined): void => {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      each(1 / 60);
      world.update(1 / 60);
    }
  };

  it('機銃で敵を倒すと得点が入り、爆発する', () => {
    world.placeAt('mine', new Vector3(0, 0, -100), new Quaternion());
    const weapons = new PlayerWeapons();
    run(1.5, (dt) => weapons.update(dt, { ...HOLD_FIRE, fire: true }, world));
    expect(world.enemies).toHaveLength(0);
    expect(world.score.kills).toBe(1);
    expect(world.score.score).toBeGreaterThan(0);
    expect(effects.explosion).toHaveBeenCalled();
  });

  it('ミサイルを一斉に撃って、複数の敵を倒す', () => {
    for (const x of [-20, 0, 20]) world.placeAt('mine', new Vector3(x, 0, -150), new Quaternion());
    const weapons = new PlayerWeapons();
    run(0.6, (dt) => weapons.update(dt, { ...HOLD_FIRE, missile: true }, world));
    expect(weapons.lockOn.locks).toHaveLength(3);
    run(3, (dt) => weapons.update(dt, HOLD_FIRE, world));
    expect(world.score.kills).toBe(3);
    expect(world.score.maxChain).toBe(3);
  });

  it('自動射撃は、敵が前にいるときだけ撃つ', () => {
    const weapons = new PlayerWeapons();
    run(0.2, (dt) => weapons.update(dt, { ...HOLD_FIRE, autoFire: true }, world));
    expect(weapons.firing).toBe(false);
    world.placeAt('mine', new Vector3(0, 0, -100), new Quaternion());
    run(0.1, (dt) => weapons.update(dt, { ...HOLD_FIRE, autoFire: true }, world));
    expect(weapons.firing).toBe(true);
  });

  it('編隊は撃ち、しばらくすると立ち去る', () => {
    world.spawnWave({ kind: 'fighter', count: 3, pattern: 'hover', formation: 'line' });
    expect(world.score.spawned).toBe(3);
    let shots = 0;
    run(5, () => (shots = Math.max(shots, world.shots.count)));
    expect(shots).toBeGreaterThan(2);
    run(8);
    expect(world.enemies).toHaveLength(0);
    expect(world.score.kills).toBe(0);
  });

  it('敵の弾が当たると傷つき、回避中は弾く', () => {
    const shoot = (): void => world.enemyShot(new Vector3(0, 0, -30), new Vector3(0, 0, 90));
    shoot();
    run(0.6);
    expect(world.player.hp).toBeLessThan(100);
    const hp = world.player.hp;
    world.player.invulnerable = 0;
    shoot();
    run(0.2);
    world.player.startRoll(1);
    run(0.3);
    expect(world.player.hp).toBe(hp);
    expect(world.shots.count).toBe(0);
    expect(world.score.score).toBeGreaterThan(0);
  });

  it('難易度によって受けるダメージが変わる', () => {
    const easy = new World(new Player(), new ScoreKeeper(), NO_EFFECTS, EMPTY_VIEWS, DIFFICULTY_TUNING.easy);
    easy.damagePlayer(20, new Vector3());
    world.damagePlayer(20, new Vector3());
    expect(easy.player.hp).toBeGreaterThan(world.player.hp);
  });

  it('岩にぶつかると傷つき、外へ押し戻される', () => {
    world.obstacles = [sphereObstacle(new Vector3(5, 0, 0), 5)];
    world.update(1 / 60);
    expect(world.player.hp).toBeLessThan(100);
    expect(world.nudge.x).toBeLessThan(0);
  });

  it('岩は敵の弾を止める', () => {
    world.obstacles = [sphereObstacle(new Vector3(0, 0, -20), 6)];
    world.enemyShot(new Vector3(0, 0, -60), new Vector3(0, 0, 90));
    run(1.5);
    expect(world.player.hp).toBe(100);
  });

  it('品物を拾うと効果が出る', () => {
    world.player.hp = 40;
    world.dropPickup('repair', new Vector3(0, 0, -10));
    world.dropPickup('power', new Vector3(0, 0, -10));
    run(1);
    expect(world.player.hp).toBe(75);
    expect(world.player.gunLevel).toBe(2);
    expect(world.pickups).toHaveLength(0);
    expect(world.notices.filter((n) => n.type === 'pickup')).toHaveLength(2);
  });

  it('ボスの部品を壊すと、傷ついているときだけ修理品が出る', () => {
    world.recordBreak(new Vector3(0, 0, -200), 10, 100, new Vector3());
    expect(world.pickups).toHaveLength(0);
    world.player.hp = 30;
    world.recordBreak(new Vector3(0, 0, -200), 10, 100, new Vector3());
    expect(world.pickups.map((item) => item.kind)).toEqual(['repair']);
  });

  it('敵のミサイルは撃ち落とせる', () => {
    world.launchEnemyMissile(new Vector3(0, 0, -120), new Vector3(0, 0, 1));
    const weapons = new PlayerWeapons();
    run(1.5, (dt) => weapons.update(dt, { ...HOLD_FIRE, fire: true }, world));
    expect(world.missiles).toHaveLength(0);
    expect(world.score.kills).toBe(0);
    expect(world.score.maxChain).toBe(1);
    expect(world.player.hp).toBe(100);
  });

  it('飛び回る敵は戦域から大きく外れない', () => {
    world.rail = null;
    const center = new Vector3();
    for (let i = 0; i < 4; i++) world.spawnDogfighter('fighter', new Vector3(i * 40, 50, -200), new Vector3(0, 0, 1), center, 400);
    world.player.invulnerable = 1e9;
    run(30, () => {
      for (const enemy of world.enemies) expect(enemy.position.length()).toBeLessThan(700);
    });
    expect(world.enemies.length).toBeGreaterThan(0);
  });

  it('片付けると何も残らない', () => {
    world.spawnWave({ kind: 'drone', count: 5, pattern: 'dive', formation: 'vee' });
    world.enemyShot(new Vector3(), new Vector3(0, 0, 1));
    world.dropPickup('missile', new Vector3(0, 0, -50));
    world.clear();
    expect(world.enemies).toHaveLength(0);
    expect(world.pickups).toHaveLength(0);
    expect(world.shots.count).toBe(0);
    expect(world.targets).toHaveLength(0);
  });
});
