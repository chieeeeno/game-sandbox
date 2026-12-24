import { describe, expect, it } from 'vitest';
import { createRandom } from '../core/random';
import { at, Board } from './board';
import type { Piece } from './board';
import type { BreadKind } from './breads';
import { canLink, clusters, isNear, longestPath, weigh } from './links';

/** 決めた場所に置いたパン。 */
function place(...spots: readonly (readonly [BreadKind | null, number, number, boolean?])[]): Piece[] {
  const board = new Board('wide', createRandom(1));
  return spots.map(([kind, x, y, big = false]) => {
    const piece = board.drop(kind, { bomb: kind ? null : 'corn', big });
    piece.body.setPosition({ x, y });
    return piece;
  });
}

describe('つなぐ決まり', () => {
  it('同じパンどうしで、近ければつながる', () => {
    const [a, b, far, other, bomb] = place(['tsuna', 0, 1], ['tsuna', 1.5, 1], ['tsuna', 5, 1], ['moka', 0, 2.3], [null, 0, 0]) as [Piece, Piece, Piece, Piece, Piece];
    expect([canLink(a, b), canLink(a, far), canLink(a, other), canLink(a, bomb), canLink(a, a)]).toEqual([true, false, false, false, false]);
    expect(isNear(a, other)).toBe(true);
    expect(canLink(a, other, true)).toBe(true);
    expect(canLink(a, bomb, true)).toBe(false);
  });

  it('大きなパンは、何こぶんにも数える', () => {
    expect(weigh(place(['kon', 0, 1], ['kon', 3, 1, true]))).toBe(4);
  });
});

describe('つながる所を探す', () => {
  it('かたまりを、大きい順に返す。つながれているパンは数えない', () => {
    const pieces = place(['tsuna', 0, 1], ['tsuna', 1.4, 1], ['tsuna', 2.8, 1], ['moka', -4, 1], ['moka', -4, 2.4], ['piyo', 5, 1]);
    expect(clusters(pieces).map((group) => group.length)).toEqual([3, 2, 1]);
    pieces[1]!.state = 'linked';
    expect(clusters(pieces)[0]).toHaveLength(2);
  });

  it('一筆書きの道は、となりどうしが必ずつながっていて、同じパンを 2 回通らない', () => {
    const board = new Board('tall', createRandom(5));
    for (let i = 0; i < 45; i++) board.drop((['tsuna', 'moka', 'piyo'] as const)[i % 3]!);
    for (let i = 0; i < 240; i++) board.step();
    for (const group of clusters(board.pieces)) {
      const path = longestPath(group);
      expect(new Set(path).size).toBe(path.length);
      for (const [i, piece] of path.slice(1).entries()) expect(canLink(path[i]!, piece)).toBe(true);
      if (group.length >= 3) expect(path.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('まっすぐ並んでいれば、端から端までつながる', () => {
    const pieces = place(['miru', -4, 1], ['miru', -2.6, 1], ['miru', -1.2, 1], ['miru', 0.2, 1], ['miru', 1.6, 1]);
    const path = longestPath([pieces[2]!, pieces[4]!, pieces[0]!, pieces[3]!, pieces[1]!]);
    expect(path).toHaveLength(5);
    expect(Math.abs(at(path[0]!).x - at(path[4]!).x)).toBeCloseTo(5.6);
  });
});
