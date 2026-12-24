/** 画面の向きの扱いのテスト。 */
import { describe, expect, it } from 'vitest';
import { computeViewport, toNormalized, toStagePoint } from './viewport';

describe('画面の向き', () => {
  it('横長の画面はそのまま使う', () => {
    expect(computeViewport(1280, 720, false)).toMatchObject({ width: 1280, height: 720, rotated: false });
    expect(computeViewport(844, 390, true)).toMatchObject({ width: 844, height: 390, rotated: false });
  });

  it('縦に持ったスマホでは横長に回す', () => {
    expect(computeViewport(390, 844, true)).toMatchObject({ width: 844, height: 390, rotated: true });
  });

  it('PC の縦長ウィンドウは回さない', () => {
    expect(computeViewport(600, 900, false).rotated).toBe(false);
  });
});

describe('座標の変換', () => {
  it('回していないときは座標が変わらない', () => {
    const view = computeViewport(1000, 500, false);
    expect(toStagePoint(120, 40, view)).toEqual({ x: 120, y: 40 });
  });

  it('回しているときは、ブラウザの右上がゲーム画面の左上になる', () => {
    const view = computeViewport(390, 844, true);
    expect(toStagePoint(390, 0, view)).toEqual({ x: 0, y: 0 });
    expect(toStagePoint(0, 844, view)).toEqual({ x: 844, y: 390 });
  });

  it('中央が 0、右上が 1 になる', () => {
    const view = computeViewport(1000, 500, false);
    expect(toNormalized(500, 250, view)).toEqual({ x: 0, y: 0 });
    expect(toNormalized(1000, 0, view)).toEqual({ x: 1, y: 1 });
  });
});
