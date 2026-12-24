// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applySize } from './sizing';

const marks = (width: number, height: number): string[] => {
  const root = document.createElement('div');
  // 前の大きさの印が残らないことも、一緒に確かめる
  for (const size of [{ width: 100, height: 900 }, { width: 2000, height: 1200 }, { width, height }]) applySize(size, root);
  return [...root.classList].map((name) => name.replace('size-', '')).sort();
};

describe('大きさの印', () => {
  it.each([
    ['iPhone の縦', 390, 664, ['mid', 'portrait']],
    ['小さなスマホ', 320, 500, ['mid', 'narrow', 'portrait', 'short']],
    ['iPhone の横', 844, 390, ['landscape', 'low']],
    ['iPhone の横で、アドレス欄が出ている', 844, 306, ['landscape', 'low', 'lower']],
    ['小さなスマホの横', 640, 280, ['landscape', 'low', 'lower', 'lowest']],
    ['iPad の縦', 820, 1106, ['big', 'portrait']],
    ['パソコン', 1280, 720, ['big', 'huge', 'landscape']],
  ] as const)('%s', (_name, width, height, expected) => {
    expect(marks(width, height)).toEqual(expected);
  });

  it('見えている高さを、CSS の長さとして渡す', () => {
    const root = document.createElement('div');
    applySize({ width: 844, height: 306 }, root);
    expect([root.style.getPropertyValue('--vh'), root.style.getPropertyValue('--vmin')]).toEqual(['3.06px', '3.06px']);
  });

  it('CSS では、実際に見えている高さとずれる書き方を使わない', () => {
    const css = readFileSync('src/style.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css.match(/@media[^{]*(height|orientation|width)[^{]*/g)).toBeNull();
    // 1vh と 1vmin は、測った値がまだないときの代わりとしてだけ使う
    expect(css.replace(/var\(--(vh|vmin), 1(vh|vmin)\)/g, '').match(/\d(vh|vmin|vmax|dvh|svh)\b/g)).toBeNull();
  });
});
