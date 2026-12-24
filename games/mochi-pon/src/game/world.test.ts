import { describe, expect, it } from 'vitest';
import type { GameEvent } from './events';
import { ABILITY } from './mochi';
import type { MochiKind } from './mochi';
import { pullFrom } from './sling';
import { buildStage } from './stages/builder';
import type { StageBuilder } from './stages/builder';
import { GameWorld } from './world';

/** 配置から世界を作り、起きたことを記録する。 */
function setup(assemble: (b: StageBuilder) => void): { world: GameWorld; events: GameEvent[]; run: (seconds: number) => void; types: () => string[] } {
  const events: GameEvent[] = [];
  const world = new GameWorld(buildStage(assemble), (event) => events.push(event));
  return {
    world,
    events,
    run: (seconds) => {
      for (let i = 0; i < Math.round(seconds * 60); i++) world.step();
    },
    types: () => events.map((e) => e.type),
  };
}

/** まっすぐ正面へ、いっぱいまで引いて飛ばす。 */
const flat = pullFrom(0.12, 1);

describe('積み木', () => {
  it('触れなければ、いつまでもそのまま動かない', () => {
    const { world, events, run } = setup((b) => {
      b.gate('wood', 10, 3, 2);
      b.gate('stone', 10, 3, 2);
    });
    const before = world.blocks.map((b) => ({ ...b.pose }));
    run(5);
    expect(world.blocks.map((b) => b.pose)).toEqual(before);
    expect(events).toEqual([]);
  });

  it('起こしても、重さだけでは崩れも壊れもしない', () => {
    const { world, events, run } = setup((b) => {
      for (let i = 0; i < 4; i++) b.gate(i < 2 ? 'stone' : 'wood', 10, 3, 1.5);
    });
    const before = world.blocks.map((b) => b.pose.x);
    world.wakeAll();
    run(8);
    world.blocks.forEach((b, i) => expect(Math.abs(b.pose.x - before[i]!)).toBeLessThan(0.05));
    expect(events.filter((e) => e.type === 'crack' || e.type === 'broken')).toEqual([]);
  });

  it('氷は突き破られ、もちうさは勢いを残して進む', () => {
    const { world, run, types } = setup((b) => b.post('ice', 8, 4));
    const mochi = world.launch('sakura', flat);
    run(0.8);
    expect(types()).toContain('broken');
    expect(mochi.body.getLinearVelocity().x).toBeGreaterThan(8);
  });

  it('石は 1 回ぶつかっただけでは壊れない', () => {
    const { world, run, types } = setup((b) => b.box('stone', 8, 1.5, 4));
    world.launch('shiro', flat);
    run(2);
    expect(types()).toContain('impact');
    expect(types()).not.toContain('broken');
  });

  it.each<[MochiKind, 'wood' | 'stone']>([['yomogi', 'wood'], ['anko', 'stone']])('%s は %s が得意', (kind, material) => {
    const damage = (k: MochiKind): number => {
      const { world, run } = setup((b) => b.box(material, 8, 3, 5));
      const block = world.blocks[0]!;
      world.launch(k, flat);
      run(1.5);
      return block.maxHp - block.hp;
    };
    expect(damage(kind)).toBeGreaterThan(damage('sakura') * 1.5);
  });
});

describe('たぬき', () => {
  it('まともに当たると葉っぱに戻り、得点になる', () => {
    const { world, events, run } = setup((b) => {
      b.wall(9, 2, 2);
      b.tanuki('mame', 9);
    });
    world.launch('shiro', flat);
    run(1.5);
    expect(world.tanukis).toHaveLength(0);
    expect(events.find((e) => e.type === 'gone')).toMatchObject({ points: 5000 });
  });

  it('かぶとをかぶったたぬきは、1 回なら耐える', () => {
    const { world, run, types } = setup((b) => {
      b.wall(9, 2, 2);
      b.tanuki('kabuto', 9);
    });
    world.launch('shiro', flat);
    run(1.2);
    expect(types()).toContain('hurt');
    expect(world.tanukis).toHaveLength(1);
  });

  it('画面のはるか外へ転がり出たら、いなくなったことにする', () => {
    const { world, run, types } = setup((b) => b.tanuki('kabuto', 12));
    world.tanukis[0]!.body.setTransform({ x: 40, y: 1 }, 0);
    run(0.1);
    expect(world.tanukis).toHaveLength(0);
    expect(types()).toContain('gone');
  });
});

describe('花火玉', () => {
  it('当たると爆発し、近くの花火にも次々と火がつく', () => {
    const { world, run, types } = setup((b) => {
      b.wall(9, 2, 2);
      b.firework(9);
      b.firework(12);
      b.firework(15);
      b.tanuki('kasa', 17);
    });
    world.launch('shiro', flat);
    run(3);
    expect(types().filter((t) => t === 'blast')).toHaveLength(3);
    expect(world.tanukis).toHaveLength(0);
  });

  it('隣の花火は、少し遅れて爆発する', () => {
    const { world, events } = setup((b) => {
      b.firework(9);
      b.firework(11);
    });
    const first = world.entities.find((e) => e.kind === 'firework');
    if (first?.kind !== 'firework') throw new Error('花火がない');
    first.fuse = 0;
    const times: number[] = [];
    for (let i = 0; i < 60; i++) {
      const before = events.length;
      world.step();
      if (events.slice(before).some((e) => e.type === 'blast')) times.push(world.time);
    }
    expect(times).toHaveLength(2);
    expect(times[1]! - times[0]!).toBeGreaterThan(0.1);
  });
});

describe('鐘', () => {
  const bellTower = (b: StageBuilder): void => {
    b.tanuki('kabuto', 12);
    b.bell(b.gate('wood', 12, 4, 5), 0.5);
  };

  it('ぶら下がったまま落ちない', () => {
    const { world, run } = setup(bellTower);
    const bell = world.entities.find((e) => e.kind === 'bell')!;
    const before = bell.pose.y;
    world.wakeAll();
    run(6);
    expect(bell.pose.y).toBeCloseTo(before, 1);
    expect(world.tanukis).toHaveLength(1);
  });

  it('梁が壊れると落ちて、下のたぬきを倒す', () => {
    const { world, run } = setup(bellTower);
    const beam = world.blocks[2]!;
    beam.hp = 0.01;
    world.launch('shiro', pullFrom(0.43, 1));
    run(1);
    expect(beam.alive).toBe(false);
    run(3);
    expect(world.tanukis).toHaveLength(0);
  });
});

describe('風船', () => {
  it('つるした物は、触れるまでその場に浮いている', () => {
    const { world, run, events } = setup((b) => {
      b.raft('wood', 10, 3, 3);
      b.tanuki('mame', 10);
      b.dangle('chibi', 14, 5);
      b.hangBall('melon', 17, 4, 0.7);
    });
    const before = world.entities.map((e) => ({ ...e.pose }));
    world.wakeAll();
    run(6);
    world.entities.forEach((e, i) => expect(Math.hypot(e.pose.x - before[i]!.x, e.pose.y - before[i]!.y), e.kind).toBeLessThan(0.05));
    expect(events.filter((e) => e.type !== 'impact')).toEqual([]);
  });

  it('当たると割れて、つるしていたたぬきが落ちる。もちうさは勢いも技も失わない', () => {
    const { world, run, types } = setup((b) => b.dangle('chibi', 9, 1));
    const balloon = world.balloons[0]!;
    const mochi = world.launch('yomogi', flat);
    for (let i = 0; i < 120 && balloon.alive; i++) world.step();
    expect(types()).toContain('pop');
    expect(mochi.body.getLinearVelocity().x).toBeGreaterThan(15);
    expect(world.useAbility(mochi)).toBe(true);
    const tanuki = world.tanukis[0]!;
    const { y } = tanuki.pose;
    run(0.4);
    expect(tanuki.pose.y).toBeLessThan(y - 0.3);
  });

  it('2 つの風船でつるした板は、片方が割れると傾き、両方割れると落ちる', () => {
    const { world, run } = setup((b) => b.raft('wood', 10, 3, 5));
    const [left, right] = world.balloons;
    const board = world.blocks[0]!;
    const fuse = (target: typeof left): void => {
      const mochi = world.launch('shiro', flat);
      mochi.body.setTransform({ x: target!.pose.x, y: target!.pose.y }, 0);
      run(0.05);
      world.dismiss(mochi);
    };
    fuse(left);
    run(1.5);
    expect(right!.alive).toBe(true);
    expect(Math.abs(board.pose.angle)).toBeGreaterThan(0.5);
    expect(board.pose.y).toBeGreaterThan(2);
    fuse(right);
    run(2);
    expect(world.balloons).toHaveLength(0);
    expect(board.pose.y).toBeLessThan(1);
  });

  it('つるしていたたぬきが先に倒れたら、風船は割れずに飛んでいく', () => {
    const { world, run, types } = setup((b) => b.dangle('chibi', 9, 3.4));
    const mochi = world.launch('shiro', flat);
    mochi.body.setTransform({ x: 7, y: 3.4 }, 0);
    run(1);
    expect(types()).toContain('gone');
    expect(types()).toContain('drift');
    expect(types()).not.toContain('pop');
    expect(world.balloons).toHaveLength(0);
  });

  it('花火の爆発でも割れる', () => {
    const { world, run, types } = setup((b) => {
      b.firework(9);
      b.dangle('chibi', 9, 3);
    });
    world.launch('shiro', pullFrom(-0.24, 1));
    run(2);
    expect(types()).toContain('blast');
    expect(world.balloons).toHaveLength(0);
  });
});

describe('太鼓', () => {
  it('はね返っても「当たった」とは数えないので、そのあとも技を使える', () => {
    const { world, run, types } = setup((b) => b.drum(8, 2.2, Math.PI / 2));
    const mochi = world.launch('yomogi', pullFrom(0.18, 0.9));
    for (let i = 0; i < 60 && !types().includes('drum'); i++) world.step();
    run(0.05);
    expect(types()).toContain('drum');
    expect(mochi.body.getLinearVelocity().x).toBeLessThan(-5);
    expect(mochi.sinceHit).toBeNull();
    expect(world.useAbility(mochi)).toBe(true);
  });
});

describe('技', () => {
  const inFlight = (kind: MochiKind, seconds = 0.4): ReturnType<typeof setup> & { mochi: ReturnType<GameWorld['launch']> } => {
    const stage = setup(() => {});
    const mochi = stage.world.launch(kind, pullFrom(0.7, 1));
    stage.run(seconds);
    return { ...stage, mochi };
  };

  it('シロには技がない', () => {
    const { world, mochi } = inFlight('shiro');
    expect(world.useAbility(mochi)).toBe(false);
  });

  it('サクラは 3 つに分かれ、分かれたあとはもう使えない', () => {
    const { world, mochi, types } = inFlight('sakura');
    expect(world.useAbility(mochi)).toBe(true);
    expect(world.mochis).toHaveLength(3);
    expect(mochi.alive).toBe(false);
    expect(world.mochis.every((m) => m.radius === ABILITY.split.radius)).toBe(true);
    expect(world.useAbility(world.mochis[0]!)).toBe(false);
    // 元の 1 匹は消えたのではなく分かれたので、消えた演出は出さない
    expect(types()).not.toContain('vanish');
  });

  it('ヨモギは今の向きのまま速くなり、しばらくほとんど落ちない', () => {
    const { world, mochi, run } = inFlight('yomogi');
    const before = mochi.body.getLinearVelocity().clone();
    world.useAbility(mochi);
    const after = mochi.body.getLinearVelocity();
    expect(after.length()).toBeCloseTo(ABILITY.dash.speed);
    expect(Math.atan2(after.y, after.x)).toBeCloseTo(Math.atan2(before.y, before.x));
    const vy = after.y;
    run(0.3);
    expect(vy - mochi.body.getLinearVelocity().y).toBeLessThan(0.5);
  });

  it('ヤキは、ふくらんでからはじける', () => {
    const { world, mochi, run, types } = inFlight('yaki');
    world.useAbility(mochi);
    run(ABILITY.puff.swellTime * 0.5);
    expect(mochi.alive).toBe(true);
    run(ABILITY.puff.swellTime);
    expect(mochi.alive).toBe(false);
    expect(types()).toContain('blast');
  });

  it('ヤキは、押さなくても当たってからしばらくするとはじける', () => {
    const { world, run, types } = setup(() => {});
    world.launch('yaki', pullFrom(0.7, 0.6));
    run(5);
    expect(types().filter((t) => t === 'ability')).toHaveLength(1);
    expect(types().filter((t) => t === 'blast')).toHaveLength(1);
  });

  it('アンコは真下に落ち、着地したときに 1 回だけ衝撃を広げる', () => {
    const { world, mochi, run, events } = inFlight('anko');
    const { x } = mochi.pose;
    world.useAbility(mochi);
    run(2);
    expect(Math.abs(mochi.pose.x - x)).toBeLessThan(2);
    expect(events.filter((e) => e.type === 'blast')).toHaveLength(1);
  });

  it('クルミは輪を描いて下へ回りこみ、来た方へまっすぐ戻る', () => {
    const { world, run } = setup(() => undefined);
    const mochi = world.launch('kurumi', pullFrom(0.5, 1));
    run(1);
    const start = { ...mochi.pose };
    expect(world.useAbility(mochi)).toBe(true);
    let far = 0;
    for (let i = 0; i < 60 && mochi.turning > 0; i++) {
      world.step();
      far = Math.max(far, mochi.pose.x);
    }
    const v = mochi.body.getLinearVelocity();
    expect(far - start.x).toBeGreaterThan(ABILITY.turn.radius * 0.8);
    expect(start.y - mochi.pose.y).toBeCloseTo(ABILITY.turn.radius * 2, 0);
    expect(v.x).toBeCloseTo(-ABILITY.turn.speed, 0);
    expect(Math.abs(v.y)).toBeLessThan(0.5);
    run(0.4);
    expect(mochi.pose.x).toBeLessThan(start.x - 4);
  });

  it('クルミは、壁の裏にいるたぬきを倒せる', () => {
    const { world, run, types } = setup((b) => {
      b.wall(9, 1, 3);
      b.tanuki('mame', 10.4);
      b.shelf(10, 3, 3.5);
    });
    const mochi = world.launch('kurumi', pullFrom(0.4, 1));
    run(1.25);
    world.useAbility(mochi);
    run(2);
    expect(types()).toContain('gone');
  });

  it('当たったあとは使えない（ヤキだけは使える）', () => {
    for (const [kind, usable] of [['sakura', false], ['yomogi', false], ['anko', false], ['yaki', true]] as const) {
      const { world, mochi } = inFlight(kind);
      mochi.sinceHit = 0;
      expect(world.useAbility(mochi)).toBe(usable);
    }
  });

  it('ゴムを抜ける前と、2 回目は使えない', () => {
    const { world, mochi, run } = inFlight('yomogi', 0);
    expect(world.useAbility(mochi)).toBe(false);
    run(0.3);
    expect(world.useAbility(mochi)).toBe(true);
    expect(world.useAbility(mochi)).toBe(false);
  });
});

describe('落ち着き', () => {
  it('積み木が動いている間は落ち着いていない', () => {
    const { world, run } = setup((b) => b.gate('wood', 8, 3, 3));
    expect(world.isCalm()).toBe(true);
    world.launch('shiro', flat);
    run(0.75);
    expect(world.isCalm()).toBe(false);
    run(10);
    expect(world.isCalm()).toBe(true);
  });
});

describe('再現性', () => {
  it('同じ飛ばし方をすれば、必ず同じ結果になる', () => {
    const play = (): number[] => {
      const { world, run } = setup((b) => {
        b.gate('wood', 10, 3, 2);
        b.gate('ice', 10, 3, 2);
        b.tanuki('mame', 10);
      });
      world.launch('shiro', pullFrom(0.3, 0.95));
      run(4);
      return world.entities.flatMap((e) => [e.pose.x, e.pose.y, e.pose.angle]);
    };
    expect(play()).toEqual(play());
  });
});
