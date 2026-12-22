import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../events';
import { MOCHI } from '../mochi';
import { replay } from '../replay';
import type { Shot } from '../replay';
import { TANUKI } from '../tanuki';
import { GameWorld } from '../world';
import { BALLOON_RADIUS, BELL, DRUM, FIREWORK_RADIUS, SITTING_FLAT } from './builder';
import { findStage, nextStage, STAGES, worldOf, WORLDS } from './index';
import solutions from './solutions.json';
import type { Piece, StageDef } from './types';

const records = solutions as Record<string, Shot[][]>;
const each = STAGES.map((stage) => [stage.id, stage] as const);

/** 物が占める範囲。 */
function extent(piece: Piece): { left: number; right: number; bottom: number; top: number } {
  const around = (w: number, down: number, up = down): ReturnType<typeof extent> => ({ left: piece.x - w / 2, right: piece.x + w / 2, bottom: piece.y - down, top: piece.y + up });
  switch (piece.type) {
    case 'box':
    case 'roof':
      return around(piece.w, piece.h / 2);
    case 'ball':
      return around(piece.r * 2, piece.r);
    case 'tanuki':
      return around(TANUKI[piece.kind].radius * 2, TANUKI[piece.kind].radius * SITTING_FLAT, TANUKI[piece.kind].radius);
    case 'firework':
      return around(FIREWORK_RADIUS * 2, FIREWORK_RADIUS * SITTING_FLAT, FIREWORK_RADIUS);
    case 'bell':
      return around(BELL.w, BELL.h / 2);
    case 'balloon':
      return around(BALLOON_RADIUS * 2, BALLOON_RADIUS);
    case 'drum':
      return around(DRUM.h, DRUM.w / 2);
  }
}

describe('ステージの一覧', () => {
  it('4 つの世界に 5 つずつあり、番号が順に並んでいる', () => {
    expect(WORLDS.map((w) => w.stages.length)).toEqual([5, 5, 5, 5]);
    expect(STAGES.map((s) => s.id)).toEqual([1, 2, 3, 4].flatMap((w) => [1, 2, 3, 4, 5].map((n) => `${w}-${n}`)));
    expect(new Set(STAGES.map((s) => s.name)).size).toBe(STAGES.length);
  });

  it('次のステージへ進め、最後のステージの次はない', () => {
    expect(nextStage('1-5')?.id).toBe('2-1');
    expect(nextStage('3-5')?.id).toBe('4-1');
    expect(nextStage('4-5')).toBeNull();
    expect(worldOf('2-3')).toBe(2);
    expect(findStage('3-1').name).toBe('こおりの おうち');
  });

  it('もちうさは、技の手引きが出るステージで初めて登場する', () => {
    const seen = new Set<string>();
    for (const stage of STAGES) {
      const newcomers = [...new Set(stage.mochi)].filter((kind) => !seen.has(kind));
      for (const kind of newcomers) {
        seen.add(kind);
        if (MOCHI[kind].ability !== 'none') expect(stage.hint, `${stage.id} の ${kind}`).toContain(MOCHI[kind].name);
      }
    }
    expect(seen.size).toBe(Object.keys(MOCHI).length);
  });
});

describe.each(each)('ステージ %s', (_id, stage: StageDef) => {
  it('物どうしが重なっていない', () => {
    const areas = stage.layout.pieces.map(extent);
    for (const [i, a] of areas.entries()) {
      for (const [j, b] of areas.entries()) {
        if (j <= i) continue;
        const overlap = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.02 && Math.min(a.top, b.top) - Math.max(a.bottom, b.bottom) > 0.02;
        expect(overlap, `${i} 番目の ${stage.layout.pieces[i]!.type} と ${j} 番目の ${stage.layout.pieces[j]!.type}`).toBe(false);
      }
    }
  });

  it('スマホでも小さくなりすぎない広さに収まっている', () => {
    expect(stage.layout.right).toBeLessThanOrEqual(21);
    expect(stage.layout.top).toBeLessThanOrEqual(10);
    expect(Math.min(...stage.layout.pieces.map((p) => extent(p).left))).toBeGreaterThan(6.5);
  });

  it('起こしたまま放っておいても、崩れたり傷ついたりしない', () => {
    const events: GameEvent[] = [];
    const world = new GameWorld(stage.layout, (event) => events.push(event));
    const start = world.entities.map((e) => ({ entity: e, x: e.pose.x, y: e.pose.y }));
    world.wakeAll();
    for (let i = 0; i < 8 * 60; i++) world.step();
    expect(events.filter((e) => e.type !== 'impact')).toEqual([]);
    for (const { entity, x, y } of start) {
      expect(entity.alive).toBe(true);
      expect(Math.hypot(entity.pose.x - x, entity.pose.y - y), `${entity.kind} のずれ`).toBeLessThan(0.1);
    }
  });

  it('クリアできて、星 3 つも取れる', () => {
    const results = (records[stage.id] ?? []).map((shots) => replay(stage, shots).result);
    expect(results.some((r) => r?.cleared)).toBe(true);
    expect(Math.max(...results.map((r) => r?.stars ?? 0))).toBe(3);
  });

  it('星の基準は、クリアしただけでは満たせない', () => {
    const least = stage.layout.pieces.reduce((sum, p) => sum + (p.type === 'tanuki' ? TANUKI[p.kind].points : 0), 0);
    expect(stage.stars[0]).toBeGreaterThan(least);
    expect(stage.stars[1]).toBeGreaterThan(stage.stars[0]);
  });
});
