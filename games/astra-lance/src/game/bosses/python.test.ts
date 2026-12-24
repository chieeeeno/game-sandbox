/** ボス「機械蛇ピュトン」のテスト。 */
import { Vector3 } from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { SharedTextures } from '../../gfx/textures';
import { createSharedTextures } from '../../gfx/textures';
import { DIFFICULTY_TUNING } from '../balance';
import { NO_EFFECTS } from '../effects';
import { Player } from '../player';
import { ScoreKeeper } from '../scoring';
import { EMPTY_VIEWS } from '../views';
import { World } from '../world';
import type { BossPart } from './boss';
import { PythonBoss, TrackRecorder } from './python';

/** 使い回す模様。 */
let textures: SharedTextures;

beforeAll(() => {
  textures = createSharedTextures(64);
});

/**
 * 戦場とボスを用意する。
 * @returns 戦場とボス
 */
function setup(): { world: World; boss: PythonBoss } {
  const world = new World(new Player(), new ScoreKeeper(), NO_EFFECTS, EMPTY_VIEWS, DIFFICULTY_TUNING.normal);
  world.player.position.set(0, 0, 300);
  world.player.invulnerable = 1e9;
  const boss = new PythonBoss({ textures, beams: { add: vi.fn() }, bump: false, density: 1, center: new Vector3(), radius: 430 });
  world.extraTargets = boss.targets;
  return { world, boss };
}

/**
 * 部品を壊す。
 * @param part 部品
 */
function destroy(part: BossPart): void {
  part.hit(1e6, part.position, 'missile');
}

describe('TrackRecorder', () => {
  it('曲がりながら進んでも、跡に沿って等間隔に並ぶ', () => {
    const head = new Vector3();
    const track = new TrackRecorder(head, new Vector3(0, 0, -1), 200, 2.5);
    for (let i = 0; i < 900; i++) {
      head.set(Math.sin(i * 0.01) * 200, 0, -i * 1.3);
      track.record(head);
    }
    const a = new Vector3();
    const b = new Vector3();
    for (let i = 0; i < 12; i++) {
      const gap = track.sample(i * 15, a).distanceTo(track.sample((i + 1) * 15, b));
      expect(gap).toBeGreaterThan(13.5);
      expect(gap).toBeLessThan(15.2);
    }
  });
});

describe('PythonBoss', () => {
  it('はじめは核だけに攻撃が通り、頭は弾く', () => {
    const { boss } = setup();
    boss.head.hit(500, boss.head.position, 'gun');
    expect(boss.head.ratio).toBe(1);
    expect(boss.head.ricochet).toBe(true);
    boss.cores[0]!.hit(50, boss.cores[0]!.position, 'gun');
    expect(boss.cores[0]!.ratio).toBeLessThan(1);
  });

  it('核をすべて壊すと頭が開き、頭を壊すと倒せる', () => {
    const { world, boss } = setup();
    boss.update(1 / 60, world, true);
    for (const core of boss.cores) destroy(core);
    boss.update(1 / 60, world, true);
    expect(boss.takeMessage()).toContain('頭部');
    expect(boss.head.vulnerable).toBe(true);
    expect(boss.defeated).toBe(false);
    destroy(boss.head);
    expect(boss.defeated).toBe(true);
    expect(world.score.maxChain).toBe(6);
    expect(world.score.kills).toBe(0);
    expect(boss.ratio).toBe(0);
  });

  it('戦域から外れず、胴体がちぎれない', () => {
    const { world, boss } = setup();
    for (let i = 0; i < 60 * 40; i++) {
      boss.update(1 / 60, world, true);
      world.update(1 / 60);
      if (i % 30) continue;
      expect(boss.head.position.length()).toBeLessThan(620);
      const parts = boss.targets;
      for (let k = 1; k < parts.length; k++) {
        expect(parts[k]!.position.distanceTo(parts[k - 1]!.position)).toBeLessThan(17);
      }
    }
    expect(world.shots.count).toBeGreaterThan(0);
  });

  it('倒した後、数秒で崩れ終わる', () => {
    const { world, boss } = setup();
    let seconds = 0;
    while (!boss.collapse(1 / 60, world) && seconds < 20) seconds += 1 / 60;
    expect(seconds).toBeGreaterThan(3);
    expect(seconds).toBeLessThan(9);
  });
});
