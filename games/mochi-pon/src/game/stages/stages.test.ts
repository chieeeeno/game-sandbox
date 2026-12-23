import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../events';
import { MOCHI } from '../mochi';
import { replay } from '../replay';
import type { Shot } from '../replay';
import { TANUKI } from '../tanuki';
import { GameWorld } from '../world';
import { BALLOON_RADIUS, BELL, DRUM, FIREWORK_RADIUS, GEYSER, PLANK_THICK, SITTING_FLAT, THUNDER_RADIUS } from './builder';
import { findStage, nextStage, STAGES, worldOf, WORLDS } from './index';
import solutions from './solutions.json';
import type { Piece, StageDef } from './types';

const records = solutions as Record<string, Shot[][]>;
const each = STAGES.map((stage) => [stage.id, stage] as const);

/** 形のある物。風や糸は、ほかの物と重なってもよい。 */
type Solid = Exclude<Piece, { type: 'stream' | 'thread' }>;
const isSolid = (piece: Piece): piece is Solid => piece.type !== 'stream' && piece.type !== 'thread';

/** 物が占める範囲。 */
function extent(piece: Solid): { left: number; right: number; bottom: number; top: number } {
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
    case 'drum': {
      const [c, s] = [Math.abs(Math.cos(piece.angle)), Math.abs(Math.sin(piece.angle))];
      return around(c * DRUM.w + s * DRUM.h, (s * DRUM.w + c * DRUM.h) / 2);
    }
    case 'seesaw':
      return around(piece.w, PLANK_THICK / 2);
    case 'torii':
      return Math.abs(Math.sin(piece.angle)) > 0.7 ? around(2.4, 0.2) : around(0.4, 1.2);
    case 'geyser':
      return around(GEYSER.w, GEYSER.h / 2);
    case 'thunder':
      return around(THUNDER_RADIUS * 2, THUNDER_RADIUS * 0.7);
    case 'planet':
      return around(piece.r * 2, piece.r);
  }
}

describe('ステージの一覧', () => {
  it('10 の世界に 5 つずつ、全部で 50 あり、番号が順に並んでいる', () => {
    expect(WORLDS.map((w) => w.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(STAGES.map((s) => s.id)).toEqual(WORLDS.flatMap((w) => [1, 2, 3, 4, 5].map((n) => `${w.id}-${n}`)));
    expect(STAGES).toHaveLength(50);
    for (const names of [STAGES.map((s) => s.name), WORLDS.map((w) => w.name)]) expect(new Set(names).size).toBe(names.length);
  });

  it('次のステージへ進め、最後のステージの次はない', () => {
    expect(nextStage('1-5')?.id).toBe('2-1');
    expect(nextStage('4-5')?.id).toBe('5-1');
    expect(nextStage('9-5')?.id).toBe('10-1');
    expect(nextStage('10-5')).toBeNull();
    expect([worldOf('2-3'), worldOf('1-5'), worldOf('10-1')]).toEqual([2, 1, 10]);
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

  it('新しい仕掛けは、手引きのあるステージで初めて登場する', () => {
    const gimmickOf = (piece: Piece): string | null => {
      if (piece.type === 'drum') return piece.look;
      if (piece.type === 'stream') return piece.look;
      return ['balloon', 'seesaw', 'torii', 'geyser', 'thunder', 'planet'].includes(piece.type) ? piece.type : null;
    };
    const seen = new Set<string>();
    for (const stage of STAGES) {
      for (const gimmick of new Set(stage.layout.pieces.map(gimmickOf))) {
        if (!gimmick || seen.has(gimmick)) continue;
        seen.add(gimmick);
        expect(stage.hint, `${stage.id} の ${gimmick}`).toBeDefined();
      }
    }
    expect([...seen].sort()).toEqual(['balloon', 'bubble', 'drum', 'geyser', 'kinoko', 'kurage', 'planet', 'seesaw', 'thunder', 'torii', 'wind']);
  });

  it('どのたぬきにも、どこかのステージで会える', () => {
    const met = new Set(STAGES.flatMap((s) => s.layout.pieces.flatMap((p) => (p.type === 'tanuki' ? [p.kind] : []))));
    expect([...met].sort()).toEqual(Object.keys(TANUKI).sort());
  });

  it('鳥居は、必ず 2 つで 1 組になっている', () => {
    for (const stage of STAGES) {
      const pairs = stage.layout.pieces.flatMap((p) => (p.type === 'torii' ? [p.pair] : []));
      for (const pair of new Set(pairs)) expect(pairs.filter((p) => p === pair), stage.id).toHaveLength(2);
    }
  });
});

describe.each(each)('ステージ %s', (_id, stage: StageDef) => {
  it('物どうしが重なっていない', () => {
    const solids = stage.layout.pieces.filter(isSolid);
    const areas = solids.map(extent);
    for (const [i, a] of areas.entries()) {
      for (const [j, b] of areas.entries()) {
        if (j <= i) continue;
        const overlap = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.02 && Math.min(a.top, b.top) - Math.max(a.bottom, b.bottom) > 0.02;
        expect(overlap, `${i} 番目の ${solids[i]!.type} と ${j} 番目の ${solids[j]!.type}`).toBe(false);
      }
    }
  });

  it('スマホでも小さくなりすぎない広さに収まっている', () => {
    expect(stage.layout.right).toBeLessThanOrEqual(21);
    expect(stage.layout.top).toBeLessThanOrEqual(10);
    // くぐる鳥居だけは、少し手前にあってもよい
    for (const piece of stage.layout.pieces.filter(isSolid)) expect(extent(piece).left, piece.type).toBeGreaterThan(piece.type === 'torii' ? 5.5 : 6.5);
  });

  it('起こしたまま放っておいても、崩れたり傷ついたりしない', () => {
    const events: GameEvent[] = [];
    const world = new GameWorld(stage.layout, (event) => events.push(event), stage.rule);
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
