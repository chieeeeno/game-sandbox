import { describe, expect, it } from 'vitest';
import { distance } from '../core/math';
import { createRandom } from '../core/random';
import { PIECES } from './balance';
import { at, Board, outline, SHAPES } from './board';
import type { ShapeId } from './board';

const IDS = Object.keys(SHAPES) as ShapeId[];

/** パンを落として、落ち着くまで待つ。 */
function filled(shape: ShapeId, seed = 3): Board {
  const board = new Board(shape, createRandom(seed));
  for (let i = 0; i < PIECES; i++) board.drop((['tsuna', 'moka', 'piyo'] as const)[i % 3]!);
  for (let i = 0; i < 300; i++) board.step();
  return board;
}

const expectInside = (board: Board): void => {
  for (const piece of board.pieces) {
    const p = at(piece);
    expect(Math.abs(p.x) + piece.r).toBeLessThan(board.shape.width / 2 + 0.06);
    expect(p.y - piece.r).toBeGreaterThan(-0.06);
  }
};

describe.each(IDS)('%s のかご', (shape) => {
  it('落としたパンは、重ならずに中で落ち着く', () => {
    const board = filled(shape);
    expect(board.pieces).toHaveLength(PIECES);
    expect(board.isCalm).toBe(true);
    expectInside(board);
    for (const [i, a] of board.pieces.entries()) {
      for (const b of board.pieces.slice(i + 1)) expect(distance(at(a), at(b))).toBeGreaterThan((a.r + b.r) * 0.96);
    }
  });

  it('積もったら、すぐに止まる。いつまでも沈み続けない', () => {
    const board = new Board(shape, createRandom(8));
    for (let i = 0; i < PIECES; i++) board.drop((['tsuna', 'moka', 'piyo'] as const)[i % 3]!);
    for (let i = 0; i < 210; i++) board.step();
    const before = board.pieces.map(at);
    for (let i = 0; i < 90; i++) board.step();
    const moved = board.pieces.filter((p, i) => distance(at(p), before[i]!) > 0.1).length;
    expect(moved).toBeLessThanOrEqual(2);
  });

  it('山の高さは、かごの高さとだいたい同じになる', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const heights = filled(shape, seed).pieces.map((p) => at(p).y);
      expect(Math.max(...heights)).toBeGreaterThan(SHAPES[shape].height * 0.8);
      // 屋根に隠れてしまうパンは、あっても 1 つか 2 つ
      expect(heights.filter((y) => y > SHAPES[shape].height).length).toBeLessThanOrEqual(2);
    }
  });

  it('ゆすると並びが変わり、外へは飛び出さない', () => {
    const board = filled(shape);
    const before = board.pieces.map(at);
    board.shake();
    for (let i = 0; i < 300; i++) board.step();
    expectInside(board);
    const moved = board.pieces.filter((p, i) => distance(at(p), before[i]!) > 1).length;
    expect(moved).toBeGreaterThan(PIECES * 0.4);
  });

  it('画面の向きが変わって形が変わっても、中に収まったまま落ち着く', () => {
    const board = filled(shape);
    const other = IDS.find((id) => id !== shape)!;
    board.reshape(other);
    expect(board.shape).toBe(SHAPES[other]);
    for (let i = 0; i < 300; i++) board.step();
    expectInside(board);
    expect(board.isCalm).toBe(true);
  });
});

describe('かご', () => {
  it('大きなパンやボムも、ほかと重ならない所から落ちてくる', () => {
    const board = filled('tall');
    const big = board.drop('tsuna', { big: true, x: 99 });
    const bomb = board.drop(null, { bomb: 'corn', x: at(big).x });
    expect(big.r).toBeGreaterThan(1);
    expect(distance(at(big), at(bomb))).toBeGreaterThan(big.r + bomb.r);
    expect(at(big).x + big.r).toBeLessThan(SHAPES.tall.width / 2);
  });

  it('着地は、1 つにつき 1 回だけ知らせる', () => {
    const board = new Board('tall', createRandom(1));
    board.drop('piyo');
    let landings = 0;
    for (let i = 0; i < 200; i++) landings += board.step().length;
    expect(landings).toBe(1);
  });

  it('取り除いたパンは、もういない。2 回取り除いても困らない', () => {
    const board = filled('tall');
    const piece = board.pieces[0]!;
    board.remove(piece);
    board.remove(piece);
    expect(board.pieces).toHaveLength(PIECES - 1);
  });

  it('同じ種なら、毎回同じ並びになる', () => {
    expect(filled('wide', 9).pieces.map(at)).toEqual(filled('wide', 9).pieces.map(at));
  });

  it('かごの線は、左右対称で、底がいちばん低い', () => {
    const line = outline(SHAPES.tall, 10);
    expect(line[0]!.x).toBeCloseTo(-line.at(-1)!.x);
    expect(Math.min(...line.map((p) => p.y))).toBeCloseTo(0, 5);
  });
});
