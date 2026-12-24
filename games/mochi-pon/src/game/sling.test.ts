import { describe, expect, it } from 'vitest';
import { length } from '../core/math';
import { MAX_PULL, MAX_SPEED, SLING } from './balance';
import { canLaunch, constrainPull, launchVelocity, predictPath, pullFrom, pullPower } from './sling';
import { MOCHI } from './mochi';
import type { MochiKind } from './mochi';
import { buildStage } from './stages/builder';
import { GameWorld } from './world';

describe('引っぱり', () => {
  it('引ける長さには上限がある', () => {
    expect(length(constrainPull({ x: -30, y: -40 }))).toBeCloseTo(MAX_PULL);
  });

  it('右へは引けない（後ろへ飛ばしてしまわない）', () => {
    expect(constrainPull({ x: 1.5, y: -1 })).toEqual({ x: 0, y: -1 });
  });

  it('弱すぎる引きでは飛ばない', () => {
    expect(canLaunch({ x: 0, y: 0 })).toBe(false);
    expect(canLaunch({ x: -MAX_PULL * 0.1, y: 0 })).toBe(false);
    expect(canLaunch({ x: -MAX_PULL * 0.5, y: 0 })).toBe(true);
  });

  it('引いた向きの反対へ、引いた長さに比例した速さで飛び出す', () => {
    expect(launchVelocity({ x: -MAX_PULL, y: 0 })).toEqual({ x: MAX_SPEED, y: -0 });
    expect(length(launchVelocity(pullFrom(0.7, 0.5)))).toBeCloseTo(MAX_SPEED / 2);
  });

  it('角度と強さから作った引きは、その角度と強さで飛び出す', () => {
    const v = launchVelocity(pullFrom(0.6, 0.8));
    expect(Math.atan2(v.y, v.x)).toBeCloseTo(0.6);
    expect(pullPower(pullFrom(0.6, 0.8))).toBeCloseTo(0.8);
  });

  it('いっぱいまで引いても、いちばん大きなもちうさが地面にめりこまない', () => {
    const biggest = Math.max(...Object.values(MOCHI).map((m) => m.radius));
    expect(SLING.y - MAX_PULL).toBeGreaterThanOrEqual(biggest);
  });
});

describe('軌道の予測', () => {
  const empty = buildStage(() => {});

  it.each<[MochiKind, number, number]>([
    ['shiro', 0.9, 1],
    ['sakura', 0.2, 0.7],
    ['anko', 1.3, 0.45],
  ])('%s を角度 %f・強さ %f で飛ばすと、予測どおりに飛ぶ', (kind, angle, power) => {
    const pull = pullFrom(angle, power);
    const path = predictPath(pull, 200);
    const world = new GameWorld(empty, () => {});
    const mochi = world.launch(kind, pull);
    for (const expected of path.slice(1)) {
      world.step();
      if (mochi.sinceHit !== null || !mochi.alive) break;
      expect(mochi.pose.x).toBeCloseTo(expected.x, 6);
      expect(mochi.pose.y).toBeCloseTo(expected.y, 6);
    }
    expect(mochi.age).toBeGreaterThan(0.5);
  });

  it('ゴムを抜けるまではまっすぐ進む', () => {
    const [a, b, c] = predictPath(pullFrom(0.5, 1), 2);
    expect(Math.atan2(b!.y - a!.y, b!.x - a!.x)).toBeCloseTo(0.5);
    expect(Math.atan2(c!.y - b!.y, c!.x - b!.x)).toBeCloseTo(0.5);
  });
});
