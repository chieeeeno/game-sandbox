import { describe, expect, it } from 'vitest';
import { SLING, STEP } from '../game/balance';
import { MOCHI } from '../game/mochi';
import { STAGES } from '../game/stages/index';
import { TANUKI } from '../game/tanuki';
import { Camera, closeUp, follow, overview, punchIn, toScreen, toWorld } from './camera';
import type { View, Viewport } from './camera';

const SCREENS: readonly (readonly [string, Viewport])[] = [
  ['PC', { width: 1920, height: 1080 }],
  ['小さいノートPC', { width: 1280, height: 640 }],
  ['iPhone 縦', { width: 390, height: 750 }],
  ['iPhone 横', { width: 844, height: 340 }],
  ['iPhone 横・アドレス欄つき', { width: 844, height: 306 }],
  ['小さい Android 横・アドレス欄つき', { width: 640, height: 280 }],
  ['小さい Android 縦', { width: 360, height: 600 }],
  ['iPad 縦', { width: 820, height: 1106 }],
  ['超横長', { width: 3440, height: 900 }],
];

describe.each(SCREENS)('%s の画面', (_name, viewport) => {
  it('狙うときは、どのステージでもパチンコとたぬきが全部見える', () => {
    for (const { id, layout } of STAGES) {
      const view = overview(viewport, layout);
      const inside = (x: number, y: number, r: number): void => {
        const p = toScreen(view, viewport, { x, y });
        const margin = r * view.scale;
        expect(p.x - margin, id).toBeGreaterThanOrEqual(0);
        expect(p.x + margin, id).toBeLessThanOrEqual(viewport.width);
        expect(p.y - margin, id).toBeGreaterThanOrEqual(40);
        expect(p.y + margin, id).toBeLessThanOrEqual(viewport.height);
      };
      inside(SLING.x, SLING.y, MOCHI.anko.radius);
      for (const piece of layout.pieces) if (piece.type === 'tanuki') inside(piece.x, piece.y, TANUKI[piece.kind].radius);
    }
  });

  it('近づいたときの方が大きく映り、地面の高さは変わらない', () => {
    for (const { layout } of STAGES) {
      const whole = overview(viewport, layout);
      const near = closeUp(viewport, layout);
      expect(near.scale).toBeGreaterThanOrEqual(whole.scale);
      const ground = (view: View): number => toScreen(view, viewport, { x: 0, y: 0 }).y;
      expect(ground(near)).toBeCloseTo(ground(whole), 6);
    }
  });

  it('とどめを大きく映すときも、倒した所は画面の中にある', () => {
    for (const { id, layout } of STAGES) {
      for (const piece of layout.pieces) {
        if (piece.type !== 'tanuki') continue;
        const view = punchIn(viewport, layout, piece);
        const p = toScreen(view, viewport, piece);
        expect(view.scale, id).toBeGreaterThan(closeUp(viewport, layout).scale);
        expect(p.x, id).toBeGreaterThan(20);
        expect(p.x, id).toBeLessThan(viewport.width - 20);
        expect(p.y, id).toBeGreaterThan(50);
        expect(p.y, id).toBeLessThan(viewport.height);
      }
    }
  });

  it('ステージの中を飛んでいる間は、どんなに高く上がっても画面に映し続ける', () => {
    for (const target of [{ x: 0, y: 3 }, { x: 8, y: 14 }, { x: 12, y: 18 }]) {
      const view = follow(viewport, STAGES[0]!.layout, target);
      const p = toScreen(view, viewport, target);
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(viewport.width);
      expect(p.y).toBeGreaterThan(40);
      expect(p.y).toBeLessThan(viewport.height);
    }
  });
});

describe('高く打ち上げたとき', () => {
  it.each(SCREENS)('%s でも、もちうさと地面が一緒に見える', (_name, viewport) => {
    // 45 度より少し上へ、いっぱいまで引いて飛ばしたときの頂点
    const target = { x: 9, y: 10 };
    const view = follow(viewport, STAGES[0]!.layout, target);
    expect(toScreen(view, viewport, target).y).toBeGreaterThan(40);
    expect(toScreen(view, viewport, { x: 9, y: 0 }).y).toBeLessThan(viewport.height);
  });
});

describe('横に持ったスマホ', () => {
  it('アドレス欄で低くなっても、低いステージなら全画面のときに近い大きさで映る', () => {
    const { layout } = STAGES.find((s) => s.id === '2-3')!;
    const withBar = overview({ width: 844, height: 306 }, layout).scale;
    const full = overview({ width: 844, height: 390 }, layout).scale;
    expect(withBar / full).toBeGreaterThan(0.95);
  });

  it('大きく映すようにしても、高く打ち上げたときは、これまでと同じところまで引いて映す', () => {
    const { layout } = STAGES.find((s) => s.id === '2-3')!;
    const viewport = { width: 844, height: 306 };
    // 高さ 12 メートルでも、もちうさと地面が一緒に見える
    const view = follow(viewport, layout, { x: 5, y: 12 });
    expect(toScreen(view, viewport, { x: 5, y: 12 }).y).toBeGreaterThan(40);
    expect(toScreen(view, viewport, { x: 5, y: 0 }).y).toBeLessThan(viewport.height);
  });
});

describe('座標の変換', () => {
  it('世界 → 画面 → 世界 で元に戻る', () => {
    const viewport = { width: 800, height: 600 };
    const view = { x: 5, y: 3, scale: 40 };
    const p = toWorld(view, viewport, toScreen(view, viewport, { x: 1.5, y: 7 }));
    expect(p.x).toBeCloseTo(1.5);
    expect(p.y).toBeCloseTo(7);
  });
});

describe('Camera', () => {
  const start = { x: 0, y: 0, scale: 20 };
  const goal = { x: 10, y: 5, scale: 60 };

  it('目標へなめらかに近づく', () => {
    const camera = new Camera(start);
    camera.update(goal, STEP, 3);
    expect(camera.base.x).toBeGreaterThan(0);
    expect(camera.base.x).toBeLessThan(10);
    for (let i = 0; i < 300; i++) camera.update(goal, STEP, 3);
    expect(camera.base.scale).toBeCloseTo(60, 3);
  });

  it('揺れはだんだんおさまる', () => {
    const camera = new Camera(start);
    camera.shake(1);
    camera.update(start, STEP, 3);
    expect(camera.view).not.toEqual(camera.base);
    for (let i = 0; i < 60; i++) camera.update(start, STEP, 3);
    expect(camera.view).toEqual(camera.base);
  });
});
