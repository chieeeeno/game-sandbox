import { describe, expect, it } from 'vitest';
import { TANUKI } from '../tanuki';
import { BELL, buildStage, SITTING_FLAT, StageBuilder } from './builder';

describe('StageBuilder', () => {
  it('何もない所では地面の上に置く', () => {
    const [piece] = buildStage((b) => b.box('wood', 10, 1, 2)).pieces;
    expect(piece).toMatchObject({ x: 10, y: 1, w: 1, h: 2 });
  });

  it('下にある物の、いちばん高い上面に乗せる', () => {
    const { pieces } = buildStage((b) => {
      b.post('wood', 9, 2);
      b.post('wood', 11, 2);
      b.beam('stone', 10, 3);
      b.box('ice', 10, 1, 1);
    });
    expect(pieces[2]).toMatchObject({ y: 2.25 });
    expect(pieces[3]).toMatchObject({ y: 3 });
  });

  it('隣にぴったり並べた物の上には乗らない', () => {
    const { pieces } = buildStage((b) => {
      b.box('wood', 10, 1, 3);
      b.box('wood', 11, 1, 1);
    });
    expect(pieces[1]).toMatchObject({ y: 0.5 });
  });

  it('石垣や棚の上にも置ける', () => {
    const layout = buildStage((b) => {
      b.wall(12, 4, 2);
      b.box('wood', 12, 1, 1);
      b.shelf(18, 3, 5);
      b.box('wood', 18, 1, 1);
    });
    expect(layout.pieces[0]).toMatchObject({ y: 2.5 });
    expect(layout.pieces[1]).toMatchObject({ y: 5.5 });
    expect(layout.terrain).toHaveLength(2);
  });

  it('たぬきは、平らなおしりで座る', () => {
    const [piece] = buildStage((b) => b.tanuki('mame', 10)).pieces;
    expect(piece).toMatchObject({ y: TANUKI.mame.radius * SITTING_FLAT });
  });

  it('屋根や坂の上には置けないので、間違いに気づける', () => {
    expect(() => buildStage((b) => {
      b.roof('wood', 10, 3, 1);
      b.tanuki('mame', 10);
    })).toThrow('平らではない');
    expect(() => buildStage((b) => {
      b.slope(8, 12, 0, 3);
      b.box('wood', 10, 1, 1);
    })).toThrow('平らではない');
  });

  it('鐘は、梁の下にひもの長さだけ離れてぶら下がる', () => {
    const { pieces } = buildStage((b) => {
      const beam = b.gate('wood', 12, 4, 4);
      b.bell(beam, 0.6);
    });
    expect(pieces[3]).toMatchObject({ type: 'bell', beam: 2, x: 12, y: 4 - 0.6 - BELL.h / 2 });
  });

  it('画面に映す範囲は、いちばん右の物より少し広い', () => {
    const builder = new StageBuilder();
    builder.box('wood', 17, 2, 1);
    const layout = builder.build();
    expect(layout.right).toBeGreaterThan(18);
    expect(layout.top).toBe(1);
  });
});
