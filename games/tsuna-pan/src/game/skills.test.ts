import { describe, expect, it } from 'vitest';
import { createRandom } from '../core/random';
import { PIECES } from './balance';
import { at, Board, SHAPES } from './board';
import type { ShapeId } from './board';
import { BREAD_KINDS, BREADS } from './breads';
import type { BreadKind, SkillId } from './breads';
import { describe as explain, MAX_LEVEL, planSkill, popCount } from './skills';
import type { SkillPlan } from './skills';

const KINDS: readonly BreadKind[] = ['tsuna', 'moka', 'piyo', 'miru', 'kame'];
const SKILLS = BREAD_KINDS.map((kind) => BREADS[kind].skill.id);

function board(shape: ShapeId, seed = 2): Board {
  const made = new Board(shape, createRandom(seed));
  for (let i = 0; i < PIECES; i++) made.drop(KINDS[i % KINDS.length]!);
  for (let i = 0; i < 240; i++) made.step();
  return made;
}

const plan = (id: SkillId, level = 1, target = board('tall')): SkillPlan => planSkill(id, level, target, 'tsuna', createRandom(4));

describe('必殺スキル', () => {
  it('12 種類のパンが、それぞれ違うスキルを持つ', () => {
    expect(new Set(SKILLS).size).toBe(BREAD_KINDS.length);
  });

  it.each(['punch', 'river', 'slide', 'zigzag', 'bite', 'hops'] as const)('%s は、かごの形が違っても同じ数だけ消す。レベルが上がると増える', (id) => {
    for (const shape of Object.keys(SHAPES) as ShapeId[]) {
      for (const level of [1, MAX_LEVEL]) {
        const { pops } = plan(id, level, board(shape));
        expect(pops).toHaveLength(popCount(id, level));
        expect(new Set(pops.map(({ piece }) => piece)).size).toBe(pops.length);
        for (const { delay } of pops) expect(delay).toBeLessThan(2);
      }
    }
  });

  it('punch はまんなか、bite は下の方を消す', () => {
    const target = board('tall');
    const height = (pops: SkillPlan['pops']): number => pops.reduce((sum, { piece }) => sum + at(piece).y, 0) / pops.length;
    expect(Math.abs(height(plan('punch', 1, target).pops) - target.shape.height * 0.46)).toBeLessThan(0.8);
    expect(height(plan('bite', 1, target).pops)).toBeLessThan(target.shape.height * 0.3);
  });

  it('roar は、自分以外でいちばん多いパンを全部消す', () => {
    const target = board('wide');
    target.pieces.filter((p) => p.kind === 'moka').slice(0, 5).forEach((p) => (p.kind = 'piyo'));
    const { pops } = plan('roar', 1, target);
    expect(pops.every(({ piece }) => piece.kind === 'piyo')).toBe(true);
    expect(pops).toHaveLength(target.pieces.filter((p) => p.kind === 'piyo').length);
  });

  it('convert は、ほかのパンだけを変える', () => {
    const { converts } = plan('convert', 5);
    expect(converts.length).toBeGreaterThan(5);
    expect(converts.every(({ piece }) => piece.kind !== 'tsuna')).toBe(true);
  });

  it('eggs のボムは、かたまらずに散らばる', () => {
    const { bombs } = plan('eggs', MAX_LEVEL);
    expect(bombs.length).toBeGreaterThanOrEqual(4);
    for (const [i, a] of bombs.entries()) for (const b of bombs.slice(i + 1)) expect(Math.hypot(at(a.piece).x - at(b.piece).x, at(a.piece).y - at(b.piece).y)).toBeGreaterThan(1.9);
  });

  it('freeze・mix・giant は、レベルが上がるほど強くなる', () => {
    expect(plan('freeze', 10).freeze).toBeGreaterThan(plan('freeze', 1).freeze);
    expect(plan('mix', 10).mix).toBeGreaterThan(plan('mix', 1).mix);
    expect(plan('giant', 10).grows.length).toBeGreaterThan(plan('giant', 1).grows.length);
  });

  it('もう消えかけているパンは選ばない。パンが少なくても止まらない', () => {
    const target = board('tall');
    target.pieces.forEach((p, i) => { if (i >= 4) p.state = 'leaving'; });
    for (const id of SKILLS) {
      const { pops, converts, bombs, grows } = plan(id, MAX_LEVEL, target);
      for (const { piece } of [...pops, ...converts, ...bombs, ...grows]) expect(piece.state).toBe('free');
    }
    target.pieces.forEach((p) => (p.state = 'leaving'));
    for (const id of SKILLS) expect(() => plan(id, 1, target)).not.toThrow();
  });

  it('強さの説明が、レベルに合わせて変わる', () => {
    for (const id of SKILLS) expect(explain(id, 1)).not.toBe(explain(id, MAX_LEVEL));
  });
});
