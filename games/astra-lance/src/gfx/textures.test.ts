/** 計算で作る模様のテスト。 */
import { describe, expect, it } from 'vitest';
import { Random } from '../core/math';
import { createNoisePixels, createPanelPixels, createRockPixels, splitPanels, toTexture } from './textures';

/**
 * 左右の端がなめらかにつながっているかを、隣り合う画素の差で調べる。
 * @param pixels 画素の並び
 * @param size 一辺の画素数
 * @param channel 調べる成分
 * @returns 継ぎ目の差の平均と、内側の差の平均
 */
function seam(pixels: Uint8Array, size: number, channel: number): { edge: number; inner: number } {
  let edge = 0;
  let inner = 0;
  for (let y = 0; y < size; y++) {
    const at = (x: number): number => pixels[(y * size + x) * 4 + channel] as number;
    edge += Math.abs(at(0) - at(size - 1));
    inner += Math.abs(at(size / 2) - at(size / 2 - 1));
  }
  return { edge: edge / size, inner: inner / size };
}

describe('装甲板の模様', () => {
  it('区画は重ならず、すき間なく全体を埋める', () => {
    const size = 256;
    const covered = new Uint8Array(size * size);
    for (const { x, y, w, h } of splitPanels(size, new Random(3))) {
      for (let py = y; py < y + h; py++) for (let px = x; px < x + w; px++) covered[py * size + px]!++;
    }
    expect(covered.every((count) => count === 1)).toBe(true);
  });

  it('溝・窓明かり・高さの成分がそろっている', () => {
    const pixels = createPanelPixels(256, 1);
    expect(pixels.length).toBe(256 * 256 * 4);
    let dark = 0;
    let lit = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i]! < 100) dark++;
      if (pixels[i + 2]! > 100) lit++;
    }
    expect(dark).toBeGreaterThan(500);
    expect(lit).toBeGreaterThan(100);
  });

  it('同じ種なら同じ模様になる', () => {
    expect(createPanelPixels(128, 9)).toEqual(createPanelPixels(128, 9));
    expect(createPanelPixels(128, 9)).not.toEqual(createPanelPixels(128, 10));
  });
});

describe('岩と雲の模様', () => {
  it('左右の端に継ぎ目が出ない', () => {
    const rock = seam(createRockPixels(64, 2), 64, 1);
    expect(rock.edge).toBeLessThan(rock.inner * 3 + 4);
    const noise = seam(createNoisePixels(64, 2), 64, 0);
    expect(noise.edge).toBeLessThan(noise.inner * 3 + 4);
  });

  it('描画用の模様に変換できる', () => {
    const texture = toTexture(createNoisePixels(32, 1), 32);
    expect(texture.image.width).toBe(32);
    expect(texture.version).toBeGreaterThan(0);
  });
});
