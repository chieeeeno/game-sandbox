// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubCanvas } from '../testing/fakes';
import { Popups } from './popups';
import type { PopupStyle } from './popups';

const style: PopupStyle = { size: 20, color: '#fff', outline: '#000', life: 1 };
const same = { x: 100, y: 300 };

beforeEach(stubCanvas);
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('浮かび上がる文字', () => {
  it('同じ所に続けて出ても、重ならないように積む', () => {
    const popups = new Popups();
    for (let i = 0; i < 4; i++) {
      popups.add(`${i}`, same, style);
      popups.update(1 / 60, 400, (p) => p);
    }
    const heights = popups.root.children.map((c) => c.position.y).sort((a, b) => a - b);
    for (let i = 1; i < heights.length; i++) expect(heights[i]! - heights[i - 1]!).toBeGreaterThan(style.size * 0.9);
  });

  it('離れた所に出たものは、動かさない', () => {
    const popups = new Popups();
    popups.add('a', same, style);
    popups.add('b', { x: 300, y: 300 }, style);
    popups.update(1 / 60, 400, (p) => p);
    const [a, b] = popups.root.children;
    expect(a!.position.y).toBeCloseTo(b!.position.y);
  });

  it('画面の上の得点や合図には重ねない', () => {
    const popups = new Popups();
    popups.add('5,000', { x: 100, y: -500 }, style);
    popups.update(1 / 60, 400, (p) => p);
    expect(popups.root.children[0]!.position.y).toBeGreaterThan(70);
  });

  it('なくても困らない文字は、たくさん出ているときに省く。大事な文字は必ず出す', () => {
    const popups = new Popups();
    for (let i = 0; i < 20; i++) popups.add('500', { x: i * 20, y: 0 }, { ...style, minor: true });
    const minor = popups.root.children.length;
    expect(minor).toBeLessThan(6);
    popups.add('5,000', same, style);
    expect(popups.root.children).toHaveLength(minor + 1);
    for (let i = 0; i < 70; i++) popups.update(1 / 60, 400, (p) => p);
    expect(popups.root.children).toHaveLength(0);
  });
});
