import { describe, expect, it } from 'vitest';
import { PLAIN_AIR } from '../game/air';
import { GRAVITY, STEP } from '../game/balance';
import { MOCHI } from '../game/mochi';
import { replay } from '../game/replay';
import type { Shot } from '../game/replay';
import { Session } from '../game/session';
import { predictPath, pullFrom } from '../game/sling';
import { CHALLENGES, challengeOf, challengeStage, TWISTS } from './daily';
import solutions from './dailySolutions.json';

const records = solutions as Record<string, Shot[][]>;

describe('きょうの おだい', () => {
  it('毎日変わり、同じステージは続かない。一巡したら最初に戻る', () => {
    const day = (n: number): string => new Date(Date.UTC(2026, 11, 1 + n)).toISOString().slice(0, 10);
    for (let n = 0; n < CHALLENGES.length; n++) expect(challengeOf(day(n)).stage).not.toBe(challengeOf(day(n + 1)).stage);
    expect(new Set(Array.from({ length: CHALLENGES.length }, (_, n) => challengeOf(day(n)))).size).toBe(CHALLENGES.length);
    expect(challengeOf(day(CHALLENGES.length))).toBe(challengeOf(day(0)));
  });

  it('同じステージと決まりの組み合わせは、2 回出てこない', () => {
    expect(new Set(CHALLENGES.map((c) => `${c.stage}/${c.twist}`)).size).toBe(CHALLENGES.length);
  });
});

describe.each(CHALLENGES.map((c, i) => [`${i + 1}（${c.stage} ${TWISTS[c.twist].name}）`, `d${i + 1}`, c] as const))('おだい %s', (_label, id, challenge) => {
  it('クリアできる', () => {
    const stage = challengeStage(challenge);
    const results = (records[id] ?? []).map((shots) => replay(stage, shots).result);
    expect(results.some((r) => r?.cleared)).toBe(true);
  });
});

describe('特別な決まり', () => {
  const session = (twist: keyof typeof TWISTS): Session => new Session(challengeStage({ stage: '1-1', twist, mochi: ['shiro', 'sakura'] }));

  it('大きなもちうさは、見た目どおりに大きい', () => {
    const { size } = TWISTS.big.rule;
    const big = session('big');
    big.aim(pullFrom(1.2, 0.6));
    big.launch();
    expect(big.world.mochis[0]?.radius).toBeCloseTo(MOCHI.shiro.radius * size!);
  });

  it('軽い重力でも、狙いの点線は実際の飛び方と一致する', () => {
    const { gravity } = TWISTS.moon.rule;
    const pull = pullFrom(0.7, 1);
    const moon = session('moon');
    moon.aim(pull);
    moon.launch();
    const path = predictPath(pull, 60, { ...PLAIN_AIR, gravity: gravity! });
    for (let i = 1; i <= 60; i++) {
      moon.step();
      const { pose } = moon.world.mochis[0]!;
      expect(Math.hypot(pose.x - path[i]!.x, pose.y - path[i]!.y)).toBeLessThan(0.02);
    }
    const fall = moon.world.mochis[0]!.body.getLinearVelocity().y;
    moon.step();
    expect((fall - moon.world.mochis[0]!.body.getLinearVelocity().y) / STEP).toBeCloseTo(GRAVITY * gravity!, 1);
  });

  it('はずむ決まりでは、いつもより高くはねる', () => {
    const bounce = (twist: 'bouncy' | 'team'): number => {
      const s = session(twist);
      s.aim(pullFrom(1.35, 0.5));
      s.launch();
      let top = 0;
      for (let i = 0; i < 400 && s.phase === 'flying'; i++) {
        s.step();
        const mochi = s.world.mochis[0];
        if (mochi && mochi.sinceHit !== null && mochi.sinceHit > 0.1) top = Math.max(top, mochi.pose.y);
      }
      return top;
    };
    expect(bounce('bouncy')).toBeGreaterThan(bounce('team') * 1.6);
  });
});
