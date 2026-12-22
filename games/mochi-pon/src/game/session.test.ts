import { describe, expect, it } from 'vitest';
import { PACE, SPARE_BONUS, STEP } from './balance';
import type { MochiKind } from './mochi';
import { chainBonus } from './scoring';
import { Session } from './session';
import { pullFrom } from './sling';
import { buildStage } from './stages/builder';
import type { StageBuilder } from './stages/builder';
import type { StageDef } from './stages/types';

function stage(mochi: MochiKind[], assemble: (b: StageBuilder) => void): StageDef {
  return { id: '1-1', name: 'テスト', mochi, stars: [10000, 20000], layout: buildStage(assemble) };
}

/** 石垣の上に 1 匹だけ。正面へ飛ばせば当たる。 */
const target = (b: StageBuilder): void => {
  b.wall(9, 2, 2);
  b.tanuki('mame', 9);
};

/** 条件を満たすまで進める。進みすぎたら失敗にする。 */
function runUntil(session: Session, done: () => boolean, maxSeconds = 25): number {
  let steps = 0;
  while (!done()) {
    session.step();
    if (++steps * STEP > maxSeconds) throw new Error(`${maxSeconds} 秒たっても終わらない（今は ${session.phase}）`);
  }
  return steps * STEP;
}

function shoot(session: Session, angle: number, power = 1): void {
  session.aim(pullFrom(angle, power));
  expect(session.launch()).toBe(true);
}

describe('クリア', () => {
  it('たぬきが全員いなくなると、残りのもちうさのボーナスつきでクリアになる', () => {
    const session = new Session(stage(['shiro', 'shiro', 'shiro'], target));
    shoot(session, 0.12);
    runUntil(session, () => session.phase === 'cleared');
    expect(session.result).toEqual({ cleared: true, score: 5000 + 2 * SPARE_BONUS, bonus: 2 * SPARE_BONUS, stars: 3 });
    expect(session.drainEvents().map((e) => e.type)).toEqual(expect.arrayContaining(['launch', 'gone', 'victory', 'cleared']));
  });

  it('倒した瞬間ではなく、少し余韻を置いてからクリアになる', () => {
    const session = new Session(stage(['shiro'], target));
    shoot(session, 0.12);
    runUntil(session, () => session.world.tanukis.length === 0);
    expect(session.phase).not.toBe('cleared');
    expect(runUntil(session, () => session.phase === 'cleared')).toBeGreaterThan(PACE.clearDelay - 2 * STEP);
  });

  it('勝ちが決まったあとは、もう飛ばせない（ボーナスを減らしてしまわない）', () => {
    const session = new Session(stage(['shiro', 'shiro'], target));
    session.world.tanukis[0]!.body.setTransform({ x: 50, y: 1 }, 0);
    session.step();
    session.aim(pullFrom(0.2, 1));
    expect(session.launch()).toBe(false);
    runUntil(session, () => session.phase === 'cleared');
    expect(session.result?.bonus).toBe(2 * SPARE_BONUS);
  });

  it('クリアが決まったあとに崩れたぶんは、得点に数えない', () => {
    const session = new Session(stage(['shiro'], (b) => {
      target(b);
      b.firework(16);
    }));
    shoot(session, 0.12);
    runUntil(session, () => session.phase === 'cleared');
    const { score } = session;
    const firework = session.world.entities.find((e) => e.kind === 'firework');
    if (firework?.kind === 'firework') firework.fuse = 0;
    for (let i = 0; i < 60; i++) session.step();
    expect(session.drainEvents().some((e) => e.type === 'blast')).toBe(true);
    expect(session.score).toBe(score);
  });
});

describe('れんさ', () => {
  /** i 匹目のたぬきを、画面の外へ追い出して倒したことにする。 */
  const banish = (session: Session): void => {
    session.world.tanukis[0]!.body.setTransform({ x: 60, y: 1 }, 0);
    session.step();
  };
  const crowd = (b: StageBuilder): void => [9, 11, 13, 15].forEach((x) => void b.tanuki('chibi', x));
  const chains = (session: Session): number[] => session.drainEvents().flatMap((e) => (e.type === 'chain' ? [e.count] : []));

  it('1 匹のもちうさで続けて倒すと数が増え、ボーナスが得点に入る', () => {
    const session = new Session(stage(['shiro', 'shiro'], crowd));
    shoot(session, 1.4, 0.4);
    banish(session);
    expect(chains(session)).toEqual([]);
    banish(session);
    banish(session);
    expect(chains(session)).toEqual([2, 3]);
    expect(session.score).toBe(3 * 3000 + chainBonus(2) + chainBonus(3));
    expect(session.bestChain).toBe(3);
  });

  it('次のもちうさを飛ばすと、数え直しになる', () => {
    const session = new Session(stage(['shiro', 'shiro'], crowd));
    shoot(session, 1.4, 0.4);
    banish(session);
    runUntil(session, () => session.phase === 'ready');
    shoot(session, 1.4, 0.4);
    banish(session);
    expect(chains(session)).toEqual([]);
    expect(session.bestChain).toBe(1);
  });
});

describe('失敗', () => {
  it('使い切ってもたぬきが残っていたら失敗', () => {
    const session = new Session(stage(['shiro'], target));
    shoot(session, 1.3, 0.5);
    runUntil(session, () => session.phase === 'failed');
    expect(session.result).toMatchObject({ cleared: false, stars: 0 });
  });

  it('外しても、残りがいれば次の番になる', () => {
    const session = new Session(stage(['shiro', 'yomogi'], target));
    shoot(session, 1.3, 0.5);
    expect(session.waiting).toEqual(['yomogi']);
    runUntil(session, () => session.phase === 'ready');
    expect(session.drainEvents().map((e) => e.type)).toContain('next');
  });
});

describe('待ち時間', () => {
  it('どんな飛ばし方をしても、次の番まで長く待たされない', () => {
    for (const angle of [-0.3, 0.1, 0.6, 1.1, 1.5]) {
      const session = new Session(stage(['shiro', 'shiro'], (b) => {
        target(b);
        b.ball('snow', 14, 0.8);
      }));
      shoot(session, angle);
      const waited = runUntil(session, () => session.phase === 'ready' || session.phase === 'cleared');
      expect(waited).toBeLessThan(PACE.maxFlight + PACE.maxSettle + 1);
    }
  });
});

describe('操作', () => {
  it('弱い引きは取り消しになり、もちうさは減らない', () => {
    const session = new Session(stage(['shiro'], target));
    session.aim(pullFrom(0.3, 0.1));
    expect(session.launch()).toBe(false);
    expect(session.pull).toEqual({ x: 0, y: 0 });
    expect(session.waiting).toEqual(['shiro']);
  });

  it('飛んでいる間は狙えない', () => {
    const session = new Session(stage(['shiro', 'shiro'], target));
    shoot(session, 0.8);
    session.aim(pullFrom(0.3, 1));
    expect(session.pull).toEqual({ x: 0, y: 0 });
    expect(session.launch()).toBe(false);
  });

  it('技は飛んでいる間だけ使える', () => {
    const session = new Session(stage(['yomogi'], target));
    expect(session.useAbility()).toBe(false);
    shoot(session, 0.8);
    for (let i = 0; i < 20; i++) session.step();
    expect(session.useAbility()).toBe(true);
    expect(session.useAbility()).toBe(false);
  });

  it('出来事は 1 回だけ受け取れる', () => {
    const session = new Session(stage(['shiro'], target));
    shoot(session, 0.8);
    expect(session.drainEvents()).toHaveLength(1);
    expect(session.drainEvents()).toHaveLength(0);
  });
});
