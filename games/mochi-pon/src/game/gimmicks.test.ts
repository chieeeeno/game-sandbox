import { describe, expect, it } from 'vitest';
import { JET } from './damage';
import type { Geyser, Thread, Thunder } from './entities';
import type { GameEvent } from './events';
import type { MaterialId } from './materials';
import { ABILITY, MOCHI } from './mochi';
import type { MochiKind } from './mochi';
import { Session } from './session';
import { pullFrom } from './sling';
import { buildStage } from './stages/builder';
import type { StageBuilder } from './stages/builder';
import type { StageRule } from './stages/types';
import { GameWorld } from './world';

function setup(assemble: (b: StageBuilder) => void, rule: StageRule = {}): { world: GameWorld; events: GameEvent[]; run: (seconds: number, until?: () => boolean) => void; count: (type: GameEvent['type']) => number } {
  const events: GameEvent[] = [];
  const world = new GameWorld(buildStage(assemble), (event) => events.push(event), rule);
  return {
    world,
    events,
    run: (seconds, until = () => false) => {
      for (let i = 0; i < Math.round(seconds * 60) && !until(); i++) world.step();
    },
    count: (type) => events.filter((e) => e.type === type).length,
  };
}

/** まっすぐ正面へ、いっぱいまで引いて飛ばす。 */
const flat = pullFrom(0.12, 1);

const find = <T>(world: GameWorld, kind: string): T => {
  const entity = world.entities.find((e) => e.kind === kind);
  if (!entity) throw new Error(`${kind} がない`);
  return entity as T;
};

describe('新しい素材', () => {
  /** 高い板に当てて、当たる前と後の横の速さを比べる。 */
  const speedAfter = (material: MaterialId): number => {
    const { world, run } = setup((b) => b.box(material, 8, 0.5, 4.5));
    const mochi = world.launch('shiro', flat);
    run(1.5, () => mochi.sinceHit !== null);
    run(0.05);
    return mochi.body.getLinearVelocity().x;
  };

  it('障子と雲とわらは、ほとんど勢いを落とさずに突き抜ける', () => {
    for (const material of ['paper', 'cloud', 'straw'] as const) expect(speedAfter(material), material).toBeGreaterThan(11);
  });

  it('竹は、木より強くはね返す', () => {
    expect(speedAfter('bamboo')).toBeLessThan(speedAfter('wood') - 0.5);
  });

  it('どの素材も、積んだ重さだけでは壊れない', () => {
    for (const material of ['straw', 'bamboo', 'paper', 'coral', 'cloud', 'crystal'] as const) {
      const { world, run, count } = setup((b) => {
        for (let i = 0; i < 3; i++) b.gate(material, 10, 3, 1.5);
        b.tanuki('kabuto', 10);
      });
      world.wakeAll();
      run(6);
      expect(count('broken') + count('crack') + count('hurt'), material).toBe(0);
    }
  });
});

describe('宙に浮くたぬき', () => {
  it('触れるまで浮いていて、当たると落ちる', () => {
    const { world, run } = setup((b) => b.hover('uchu', 9, 4));
    const tanuki = world.tanukis[0]!;
    world.wakeAll();
    run(4);
    expect(tanuki.pose.y).toBeCloseTo(4, 2);
    expect(tanuki.floating).toBe(true);
    const mochi = world.launch('shiro', pullFrom(0.2, 0.7));
    mochi.body.setTransform({ x: 9, y: 5.6 }, 0);
    mochi.body.setLinearVelocity({ x: 0, y: -3 });
    run(2);
    expect(tanuki.floating).toBe(false);
    expect(tanuki.pose.y).toBeLessThan(1);
  });

  it('浮けない種類は、宙に置けない', () => {
    expect(() => buildStage((b) => b.hover('mame', 9, 4))).toThrow('浮けません');
  });
});

describe('みのむしの糸', () => {
  const tree = (b: StageBuilder): void => {
    b.branch(10, 3, 6);
    b.hang('mino', 10, 4, 5.5);
  };

  it('ぶら下がったまま動かず、押されるとゆれて戻ってくる', () => {
    const { world, run } = setup(tree);
    const tanuki = world.tanukis[0]!;
    world.wakeAll();
    run(4);
    expect([tanuki.pose.x, tanuki.pose.y]).toEqual([expect.closeTo(10, 1), expect.closeTo(4, 1)]);
    tanuki.body.setLinearVelocity({ x: 3, y: 0 });
    let far = 0;
    for (let i = 0; i < 90; i++) {
      world.step();
      far = Math.max(far, tanuki.pose.x);
    }
    expect(far).toBeGreaterThan(10.6);
    // ゆれていても、次のもちうさは飛ばせる
    expect(world.isCalm()).toBe(true);
    run(12);
    expect(tanuki.pose.x).toBeCloseTo(10, 0);
    expect(tanuki.pose.y).toBeGreaterThan(3.5);
  });

  it('たぬきがいなくなると、糸もなくなる', () => {
    const { world, run } = setup(tree);
    expect(find<Thread>(world, 'thread').load).toBe(world.tanukis[0]);
    const mochi = world.launch('shiro', flat);
    mochi.body.setTransform({ x: 8, y: 4 }, 0);
    run(1);
    expect(world.entities.filter((e) => e.kind !== 'mochi')).toEqual([]);
  });
});

describe('シーソー', () => {
  it('つり合っていれば傾かない。片方に重い物が落ちると、もう片方がはね上がる', () => {
    const { world, run } = setup((b) => {
      b.seesaw(11, 5, 1);
      b.box('wood', 9, 0.8, 0.8);
      b.box('wood', 13, 0.8, 0.8);
    });
    const [board, , right] = world.blocks;
    world.wakeAll();
    run(5);
    expect(Math.abs(board!.pose.angle)).toBeLessThan(0.02);
    const mochi = world.launch('anko', flat);
    mochi.body.setTransform({ x: 9, y: 7 }, 0);
    mochi.body.setLinearVelocity({ x: 0, y: -14 });
    let top = 0;
    for (let i = 0; i < 60; i++) {
      world.step();
      top = Math.max(top, right!.pose.y);
    }
    expect(top).toBeGreaterThan(right!.prev.y > 0 ? 2.6 : 0);
    expect(board!.pose.angle).toBeGreaterThan(0.1);
  });
});

describe('はね返す物', () => {
  it('きのこの上に落ちると、上へはね返る。まだ飛んでいる途中なので、技も使える', () => {
    const { world, run, count } = setup((b) => b.kinoko(9, 1.4));
    const mochi = world.launch('sakura', flat);
    mochi.body.setTransform({ x: 9, y: 5 }, 0);
    mochi.body.setLinearVelocity({ x: 0, y: -8 });
    run(1, () => count('drum') > 0);
    run(0.05);
    expect(mochi.body.getLinearVelocity().y).toBeGreaterThan(6);
    expect(world.useAbility(mochi)).toBe(true);
  });
});

describe('丸い笠', () => {
  it('正面からまっすぐ当たると、太鼓は後ろへ、きのこは上へはね返す', () => {
    const bounce = (place: (b: StageBuilder) => void): { x: number; y: number } => {
      const { world, run, count } = setup(place);
      const mochi = world.launch('shiro', flat);
      mochi.body.setTransform({ x: 5, y: 1.65 }, 0);
      mochi.body.setLinearVelocity({ x: 15, y: 0 });
      run(1, () => count('drum') > 0);
      return mochi.body.getLinearVelocity().clone();
    };
    const back = bounce((b) => b.drum(8, 1.2, 0));
    const up = bounce((b) => b.kinoko(8, 1.2));
    expect(back.x).toBeLessThan(-12);
    expect(Math.abs(back.y)).toBeLessThan(3);
    expect(up.y).toBeGreaterThan(10);
    expect(up.x).toBeGreaterThan(back.x + 5);
  });
});

describe('温泉', () => {
  const inn = (b: StageBuilder): void => {
    b.geyser(10);
    b.box('wood', 10, 1.4, 0.5);
    b.tanuki('mame', 10);
  };
  /** 噴き出し口の横に、もちうさをぶつける。 */
  const hit = (world: GameWorld): void => {
    const mochi = world.launch('shiro', flat);
    mochi.body.setTransform({ x: 8, y: 0.5 }, 0);
    mochi.body.setLinearVelocity({ x: 12, y: 0 });
  };

  it('上に積んだ重さでは噴き出さない', () => {
    const { world, run, count } = setup((b) => {
      b.geyser(10);
      for (let i = 0; i < 3; i++) b.box('stone', 10, 1.6, 1.2);
    });
    world.wakeAll();
    run(6);
    expect(count('erupt')).toBe(0);
  });

  it('当たると噴き出し、上の物をまとめて吹き上げる。しばらくすると止まる', () => {
    const { world, run, count } = setup(inn);
    hit(world);
    let top = 0;
    const board = world.blocks[0]!;
    for (let i = 0; i < 90; i++) {
      world.step();
      if (board.alive) top = Math.max(top, board.pose.y);
    }
    expect(count('erupt')).toBe(1);
    expect(top).toBeGreaterThan(4);
    run(JET.time);
    expect(find<Geyser>(world, 'geyser').erupting).toBeNull();
    run(4);
    expect(world.tanukis).toHaveLength(0);
  });

  it('噴き出すのは、もちうさ 1 匹につき 1 回まで', () => {
    const { world, run, count } = setup((b) => b.geyser(10));
    hit(world);
    run(JET.time + 0.5);
    find<Geyser>(world, 'geyser').erupting = null;
    const second = world.mochis[0]!;
    second.body.setTransform({ x: 8, y: 0.5 }, 0);
    second.body.setLinearVelocity({ x: 12, y: 0 });
    run(1);
    expect(count('erupt')).toBe(1);
    hit(world);
    run(1);
    expect(count('erupt')).toBe(2);
  });

  it('噴き出している間は、落ち着いたとみなさない', () => {
    const { world, run, count } = setup((b) => b.geyser(10));
    hit(world);
    run(1, () => count('erupt') > 0);
    expect(world.isCalm()).toBe(false);
  });
});

describe('かみなり雲', () => {
  const touch = (world: GameWorld): void => {
    const cloud = find<Thunder>(world, 'thunder');
    const mochi = world.launch('yomogi', flat);
    mochi.body.setTransform({ x: cloud.pose.x - 2, y: cloud.pose.y }, 0);
  };

  it('触れると真下へ雷を落として、消える。もちうさは、そのまま飛び続ける', () => {
    const { world, run, count } = setup((b) => {
      b.tanuki('kasa', 10);
      b.tanuki('kasa', 13);
      b.thunder(10, 6);
    });
    touch(world);
    run(0.3);
    expect(count('zap')).toBe(1);
    expect(world.tanukis.map((t) => t.pose.x)).toEqual([expect.closeTo(13, 1)]);
    expect(world.entities.some((e) => e.kind === 'thunder')).toBe(false);
    expect(world.mochis[0]!.sinceHit).toBeNull();
    expect(world.mochis[0]!.body.getLinearVelocity().x).toBeGreaterThan(10);
  });

  it('動かない足場で止まり、その下には届かない', () => {
    const { world, run, events } = setup((b) => {
      b.tanuki('kasa', 10);
      b.shelf(10, 3, 3);
      b.tanuki('mame', 10);
      b.thunder(10, 6);
    });
    touch(world);
    run(0.3);
    expect(world.tanukis.map((t) => t.type)).toEqual(['kasa']);
    expect(events.find((e) => e.type === 'zap')).toMatchObject({ top: 6, bottom: 3 });
  });

  it('花火に落ちれば爆発し、温泉に落ちれば噴き出す', () => {
    const { world, run, count } = setup((b) => {
      b.firework(10);
      b.thunder(10, 6);
    });
    touch(world);
    run(0.6);
    expect(count('blast')).toBe(1);
    const spa = setup((b) => {
      b.geyser(10);
      b.thunder(10, 6);
    });
    touch(spa.world);
    spa.run(0.3);
    expect(spa.count('erupt')).toBe(1);
  });
});

describe('鳥居と小さな星', () => {
  it('もちうさは鳥居をくぐり、間を飛んだようには描かれない', () => {
    const { world, run, events } = setup((b) => {
      b.torii(1, 6, 3.2);
      b.torii(1, 14, 6);
    });
    const mochi = world.launch('yomogi', flat);
    run(1, () => events.some((e) => e.type === 'warp'));
    expect(events.find((e) => e.type === 'warp')).toMatchObject({ from: { x: 6 }, to: { x: 14 } });
    expect(mochi.pose.x).toBeGreaterThan(14);
    expect(mochi.prev).toEqual(mochi.pose);
    // くぐっただけでは、当たったことにならない
    expect(world.useAbility(mochi)).toBe(true);
  });

  it('小さな星には、ぶつかれる', () => {
    const { world, run } = setup((b) => b.planet(8, 3.4, 1, 3));
    const mochi = world.launch('shiro', flat);
    run(1.5);
    expect(mochi.sinceHit).not.toBeNull();
  });
});

describe('新しい技', () => {
  const inFlight = (kind: MochiKind, seconds = 0.4): ReturnType<typeof setup> & { mochi: ReturnType<GameWorld['launch']> } => {
    const stage = setup(() => {});
    const mochi = stage.world.launch(kind, pullFrom(0.6, 0.6));
    stage.run(seconds);
    return { ...stage, mochi };
  };

  it('カボは、勢いを保ったまま大きく重くなる', () => {
    const { world, mochi } = inFlight('kabo');
    const [mass, speed] = [mochi.body.getMass(), mochi.body.getLinearVelocity().length()];
    expect(world.useAbility(mochi)).toBe(true);
    expect(mochi.radius).toBeCloseTo(MOCHI.kabo.radius * ABILITY.grow.scale);
    expect(mochi.body.getMass() / mass).toBeCloseTo(ABILITY.grow.scale ** 2);
    expect(mochi.body.getLinearVelocity().length()).toBeCloseTo(speed);
    expect(world.useAbility(mochi)).toBe(false);
  });

  it('カボは、低い所で大きくなっても地面にめりこまない', () => {
    const { world, run } = setup(() => {});
    const mochi = world.launch('kabo', pullFrom(-0.1, 0.8));
    run(0.4);
    mochi.body.setTransform({ x: 6, y: 0.55 }, 0);
    world.useAbility(mochi);
    expect(mochi.body.getPosition().y).toBeCloseTo(mochi.radius);
  });

  it('ワラビは、飛んでいるときも落ちたあとも、1 回だけはね上がれる', () => {
    const { world, mochi, run } = inFlight('warabi', 0.4);
    run(4, () => mochi.sinceHit !== null && mochi.sinceHit > 1);
    expect(world.useAbility(mochi)).toBe(true);
    expect(mochi.sinceHit).toBeNull();
    const { x, y } = mochi.pose;
    run(0.5);
    expect(mochi.pose.y).toBeGreaterThan(y + 2);
    expect(mochi.pose.x).toBeGreaterThan(x + 2);
    expect(world.useAbility(mochi)).toBe(false);
  });

  it('ワラビは、はね返ってきたときは左へはねる', () => {
    const { world, mochi } = inFlight('warabi');
    mochi.body.setLinearVelocity({ x: -6, y: 0 });
    world.useAbility(mochi);
    expect(mochi.body.getLinearVelocity().x).toBeLessThan(-6);
  });

  it('ミタラシは、まわりの物を引きよせて、最後にぎゅっと締めつける', () => {
    const { world, run, events } = setup((b) => {
      b.box('wood', 8.4, 0.6, 0.6);
      b.tanuki('chibi', 12);
    });
    const mochi = world.launch('mitarashi', flat);
    mochi.body.setTransform({ x: 10, y: 1.2 }, 0);
    mochi.released = true;
    mochi.body.setLinearVelocity({ x: 0, y: 0 });
    world.useAbility(mochi);
    const [box, tanuki] = [world.blocks[0]!, world.tanukis[0]!];
    run(ABILITY.pull.time - 0.1);
    expect(box.pose.x).toBeGreaterThan(8.7);
    expect(tanuki.pose.x).toBeLessThan(11.7);
    run(0.2);
    expect(events.filter((e) => e.type === 'blast').map((e) => (e.type === 'blast' ? e.cause : ''))).toEqual(['squeeze']);
    run(3);
    expect(world.tanukis).toHaveLength(0);
  });

  it('カシワは、葉っぱを広げるとゆっくり落ちながら遠くへ進む', () => {
    const plain = inFlight('kashiwa', 0.5);
    const open = inFlight('kashiwa', 0.5);
    open.world.useAbility(open.mochi);
    for (const { run, mochi } of [plain, open]) run(6, () => mochi.sinceHit !== null);
    expect(open.mochi.pose.x).toBeGreaterThan(plain.mochi.pose.x + 6);
  });

  it('カシワは、風に乗ると速くなる', () => {
    const speed = (use: boolean): number => {
      const { world, run } = setup((b) => b.wind(9, 6, 12, 8, 0, 26));
      const mochi = world.launch('kashiwa', pullFrom(0.4, 0.7));
      run(0.35);
      if (use) world.useAbility(mochi);
      run(0.5);
      return mochi.body.getLinearVelocity().x;
    };
    expect(speed(true)).toBeGreaterThan(speed(false) + 1);
  });

  it('引きよせている途中で、もちうさが片づけられない', () => {
    const layout = buildStage((b) => b.tanuki('daio', 14));
    const session = new Session({ id: '1-1', name: '', mochi: ['mitarashi', 'shiro'], stars: [1, 2], layout });
    session.aim(pullFrom(0.3, 0.6));
    session.launch();
    for (let i = 0; i < 240 && session.world.mochis[0]?.sinceHit === null; i++) session.step();
    const mochi = session.world.mochis[0]!;
    mochi.sinceHit = 2.4;
    expect(session.useAbility()).toBe(true);
    for (let i = 0; i < 30; i++) session.step();
    expect(mochi.alive).toBe(true);
    for (let i = 0; i < 60; i++) session.step();
    expect(mochi.alive).toBe(false);
  });
});
