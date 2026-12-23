import { describe, expect, it } from 'vitest';
import { PIECES } from './balance';
import { BOTS, playThrough } from './bot';
import { BREAD_KINDS, BREADS, STARTERS } from './breads';
import type { BreadKind } from './breads';
import type { Session } from './session';

const others = (lead: BreadKind): readonly BreadKind[] => STARTERS.filter((kind) => kind !== lead).slice(0, 4);

describe('最後まで遊ぶ', () => {
  // 半分は縦、半分は横のかごで試す
  it.each(BREAD_KINDS.map((kind, i) => [BREADS[kind].name, kind, i % 2 === 0 ? 'tall' : 'wide'] as const))('慣れた人が %s と遊んでも、破綻せずに終わる', (_name, lead, shape) => {
    const session = playThrough({ lead, others: others(lead), seed: 11, shape, levelOf: () => 5 }, BOTS.skilled, (s) => {
      if (s.phase !== 'playing') return;
      // 盤面からパンがなくなったり、あふれたりしない
      expect(s.board.pieces.length).toBeGreaterThan(PIECES * 0.35);
      expect(s.board.pieces.length).toBeLessThanOrEqual(PIECES + 6);
    });
    expect(session.phase).toBe('over');
    expect(session.score).toBeGreaterThan(200_000);
    expect(session.stats.skills).toBeGreaterThan(1);
  });

  it('初めての人でも、フィーバーを楽しめて、コインがたまる', () => {
    const games = [1, 2, 3, 4].map((seed) => playThrough({ lead: 'tsuna', others: others('tsuna'), seed }, BOTS.beginner));
    const total = (read: (s: Session) => number): number => games.reduce((sum, s) => sum + read(s), 0);
    expect(total((s) => s.stats.fevers)).toBeGreaterThanOrEqual(3);
    expect(total((s) => s.coins) / games.length).toBeGreaterThan(50);
  });

  it('同じ種と同じ遊び方なら、毎回同じ結果になる', () => {
    const [a, b] = [0, 1].map(() => playThrough({ lead: 'miru', others: others('miru'), seed: 42 }, BOTS.beginner)) as [Session, Session];
    expect([a.score, a.coins, a.stats]).toEqual([b.score, b.coins, b.stats]);
  });
});
