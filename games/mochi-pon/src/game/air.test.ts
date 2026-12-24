import { describe, expect, it } from 'vitest';
import { airOf, drift, passTorii, PLAIN_AIR, TORII_REACH } from './air';
import { predictPath, pullFrom } from './sling';
import { buildStage } from './stages/builder';
import type { StageBuilder } from './stages/builder';
import type { StageRule } from './stages/types';
import { GameWorld } from './world';

const still = { x: 0, y: 0 };

describe('風と泡の流れ', () => {
  const air = airOf(buildStage((b) => b.wind(10, 4, 6, 4, 0, 20)));

  it('流れの中にいる間だけ、流れる向きへ押される', () => {
    expect(drift(air, { x: 10, y: 4 }, still).x).toBeGreaterThan(5);
    expect(drift(air, { x: 10, y: 4 }, still).y).toBeCloseTo(0);
    expect(drift(air, { x: 10, y: 7 }, still)).toEqual(still);
    expect(drift(air, { x: 14, y: 4 }, still)).toEqual(still);
  });

  it('流れより速く飛んでいれば押されない。葉っぱを広げると、強く受ける', () => {
    expect(drift(air, { x: 10, y: 4 }, { x: 25, y: 0 }).x).toBe(0);
    expect(drift(air, { x: 10, y: 4 }, still, 1.7).x).toBeCloseTo(drift(air, { x: 10, y: 4 }, still).x * 1.7);
  });
});

describe('小さな星', () => {
  const air = airOf(buildStage((b) => b.planet(10, 5, 1, 4)));

  it('近いほど強く引きよせ、届かない所では何もしない', () => {
    const near = drift(air, { x: 8.5, y: 5 }, still);
    const far = drift(air, { x: 7, y: 5 }, still);
    expect(near.x).toBeGreaterThan(far.x);
    expect(far.x).toBeGreaterThan(0);
    expect(drift(air, { x: 5.9, y: 5 }, still)).toEqual(still);
    expect(drift(air, { x: 10, y: 5 }, still)).toEqual(still);
  });
});

describe('ワープの鳥居', () => {
  const air = airOf(buildStage((b) => {
    b.torii(1, 6, 3);
    b.torii(1, 15, 7, -Math.PI / 2);
    b.torii(2, 20, 3);
  }));

  it('前から入ると、もう片方の前へ出る。向きが違えば、飛ぶ向きも回る', () => {
    const passage = passTorii(air, { x: 5.9, y: 3.5 }, { x: 6.1, y: 3.5 }, { x: 12, y: 0 });
    expect(passage?.to).toMatchObject({ x: 15, y: 7 });
    // 真下を向いた鳥居なので、右向きの速さが下向きになる
    expect(passage?.velocity.x).toBeCloseTo(0);
    expect(passage?.velocity.y).toBeCloseTo(-12);
    expect(passage?.position.x).toBeCloseTo(15.5);
    expect(passage?.position.y).toBeLessThan(7);
  });

  it('後ろから入ると、後ろへ出る', () => {
    const passage = passTorii(air, { x: 6.1, y: 3 }, { x: 5.9, y: 3 }, { x: -12, y: 0 });
    expect(passage?.velocity.y).toBeCloseTo(12);
    expect(passage?.position.y).toBeGreaterThan(7);
  });

  it('柱の外を通ったときと、つながる相手がいないときは、何も起きない', () => {
    const cross = (y: number, x = 6): unknown => passTorii(air, { x: x - 0.1, y }, { x: x + 0.1, y }, { x: 12, y: 0 });
    expect(cross(3 + TORII_REACH + 0.1)).toBeNull();
    expect(cross(3 + TORII_REACH - 0.1)).not.toBeNull();
    expect(cross(3, 20)).toBeNull();
    expect(passTorii(air, { x: 5, y: 3 }, { x: 5.5, y: 3 }, { x: 12, y: 0 })).toBeNull();
  });

  it('出てきた次のコマで、すぐに戻されたりしない', () => {
    const passage = passTorii(air, { x: 5.9, y: 3 }, { x: 6.1, y: 3 }, { x: 12, y: 0 })!;
    const next = { x: passage.position.x + passage.velocity.x / 60, y: passage.position.y + passage.velocity.y / 60 };
    expect(passTorii(air, passage.position, next, passage.velocity)).toBeNull();
  });
});

describe('狙いの点線', () => {
  it.each<[string, (b: StageBuilder) => void, StageRule]>([
    ['風', (b) => b.wind(8, 5, 6, 6, 0.6, 26), {}],
    ['泡の柱', (b) => b.bubbles(7, 2, 9), { gravity: 0.8 }],
    ['小さな星', (b) => b.planet(9, 6.5, 0.9, 4.5), { gravity: 0.55 }],
    ['鳥居', (b) => { b.torii(1, 6, 4); b.torii(1, 11, 7, 0.5); }, {}],
  ])('%s があっても、実際の飛び方と一致する', (_name, assemble, rule) => {
    const layout = buildStage(assemble);
    const pull = pullFrom(0.32, 0.95);
    const path = predictPath(pull, 70, airOf(layout, rule));
    const plain = predictPath(pull, 70, { ...PLAIN_AIR, gravity: rule.gravity ?? 1 });
    const world = new GameWorld(layout, () => {}, rule);
    const mochi = world.launch('shiro', pull);
    for (const expected of path.slice(1)) {
      world.step();
      expect(mochi.sinceHit).toBeNull();
      expect(mochi.pose.x).toBeCloseTo(expected.x, 4);
      expect(mochi.pose.y).toBeCloseTo(expected.y, 4);
    }
    // 何もない空とは、違う所へ飛んでいる
    expect(Math.hypot(path.at(-1)!.x - plain.at(-1)!.x, path.at(-1)!.y - plain.at(-1)!.y)).toBeGreaterThan(1);
  });
});
