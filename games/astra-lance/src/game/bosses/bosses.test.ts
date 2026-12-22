/** ボス「旗艦エレボス」と「ニュクス・コア」のテスト。 */
import { Color, Vector3 } from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { SharedTextures } from '../../gfx/textures';
import { createSharedTextures } from '../../gfx/textures';
import { DIFFICULTY_TUNING } from '../balance';
import { NO_EFFECTS } from '../effects';
import { Player } from '../player';
import { ScoreKeeper } from '../scoring';
import { EMPTY_VIEWS } from '../views';
import { World } from '../world';
import type { Boss, BossContext, BossPart } from './boss';
import { AttackTimer } from './boss';
import { ErebusBoss } from './erebus';
import { LaserCannon } from './laser';
import { NyxBoss } from './nyx';

/** 使い回す模様。 */
let textures: SharedTextures;

beforeAll(() => {
  textures = createSharedTextures(64);
});

/**
 * 戦場を用意する。
 * @param boss 戦うボスの作り方
 * @returns 戦場とボス
 */
function setup<T extends Boss>(boss: (context: BossContext) => T): { world: World; boss: T } {
  const world = new World(new Player(), new ScoreKeeper(), NO_EFFECTS, EMPTY_VIEWS, DIFFICULTY_TUNING.normal);
  world.player.position.set(0, 60, 320);
  world.player.invulnerable = 1e9;
  const created = boss({ textures, beams: { add: vi.fn() }, bump: false, density: 0.3, center: new Vector3(), radius: 500 });
  world.extraTargets = created.targets;
  return { world, boss: created };
}

/**
 * 時間を進める。
 * @param world 戦場
 * @param boss ボス
 * @param seconds 秒数
 */
function run(world: World, boss: Boss, seconds: number): void {
  for (let i = 0; i < seconds * 60; i++) {
    boss.update(1 / 60, world, true);
    world.update(1 / 60);
  }
}

/**
 * 部品を壊す。
 * @param part 部品
 */
function destroy(part: BossPart): void {
  part.hit(1e6, part.position, 'missile');
}

describe('旗艦エレボス', () => {
  it('発生器を 2 基とも壊すまで、艦橋には攻撃が通らない', () => {
    const { world, boss } = setup((context) => new ErebusBoss(context));
    boss.bridge.hit(100, boss.bridge.position, 'gun');
    expect(boss.bridge.ratio).toBe(1);
    destroy(boss.generators[0]!);
    run(world, boss, 0.1);
    expect(boss.takeMessage()).toContain('もう 1 基');
    expect(boss.bridge.vulnerable).toBe(false);
    destroy(boss.generators[1]!);
    run(world, boss, 0.1);
    expect(boss.bridge.vulnerable).toBe(true);
    destroy(boss.bridge);
    expect(boss.defeated).toBe(true);
  });

  it('船首を自機へ向け、攻撃してくる', () => {
    const { world, boss } = setup((context) => new ErebusBoss(context));
    run(world, boss, 24);
    const bow = new Vector3(0, 0, -1).applyQuaternion(boss.object.quaternion);
    const player = world.player.position.clone().setY(0).normalize();
    expect(bow.dot(player)).toBeGreaterThan(0.9);
    expect(world.shots.count + world.missiles.length + world.enemies.length).toBeGreaterThan(0);
  });

  it('船体の当たり判定が、船体と一緒に回る', () => {
    const { world, boss } = setup((context) => new ErebusBoss(context));
    const before = boss.obstacles[1]!.center.clone();
    run(world, boss, 8);
    expect(boss.obstacles[1]!.center.distanceTo(before)).toBeGreaterThan(5);
    expect(boss.obstacles[1]!.center.length()).toBeCloseTo(before.length(), 0);
  });
});

describe('ニュクス・コア', () => {
  it('ノード、装甲、炉心の順に進む', () => {
    const { world, boss } = setup((context) => new NyxBoss(context));
    expect(boss.nodes).toHaveLength(6);
    expect(boss.heart.vulnerable).toBe(false);
    boss.nodes.forEach(destroy);
    run(world, boss, 0.5);
    expect(boss.takeMessage()).toContain('装甲');
    expect(boss.heart.vulnerable).toBe(true);
    run(world, boss, 8);
    expect(boss.heart.vulnerable).toBe(false);
    run(world, boss, 3.5);
    boss.heart.hit(boss.heart.maxHp * 0.65, boss.heart.position, 'gun');
    run(world, boss, 0.2);
    expect(boss.takeMessage()).toContain('あと少し');
    run(world, boss, 12);
    expect(boss.heart.vulnerable).toBe(true);
    destroy(boss.heart);
    expect(boss.defeated).toBe(true);
  });
});

describe('ボスに共通のこと', () => {
  /** 名前と作り方の組。 */
  const bosses: [string, (context: BossContext) => Boss][] = [
    ['エレボス', (context) => new ErebusBoss(context)],
    ['ニュクス', (context) => new NyxBoss(context)],
  ];

  it.each(bosses)('%s は倒した後、数秒で崩れ終わる', (_name, create) => {
    const { world, boss } = setup(create);
    let seconds = 0;
    while (!boss.collapse(1 / 60, world) && seconds < 20) seconds += 1 / 60;
    expect(seconds).toBeGreaterThan(3);
    expect(seconds).toBeLessThan(10);
  });

  it('攻撃の時計は、決めた間隔で 1 回ずつ知らせる', () => {
    const timer = new AttackTimer(1, 0.5);
    let count = 0;
    for (let i = 0; i < 60 * 5; i++) if (timer.update(1 / 60)) count++;
    expect(count).toBe(5);
  });
});

describe('LaserCannon', () => {
  it('溜めている間は傷つかず、撃つと射線上の自機が傷つく', () => {
    const { world } = setup((context) => new NyxBoss(context));
    world.player.invulnerable = 0;
    world.player.position.set(0, 0, -100);
    const beams = { add: vi.fn() };
    const laser = new LaserCannon({
      charge: 1,
      fire: 1,
      width: 4,
      length: 300,
      damage: 20,
      color: new Color(1, 0, 0),
    });
    laser.start(world);
    for (let i = 0; i < 50; i++) laser.update(1 / 60, world, beams);
    expect(world.player.hp).toBe(100);
    for (let i = 0; i < 40; i++) laser.update(1 / 60, world, beams);
    expect(world.player.hp).toBe(80);
    for (let i = 0; i < 60; i++) laser.update(1 / 60, world, beams);
    expect(laser.state).toBe('idle');
    expect(beams.add).toHaveBeenCalled();
  });
});
