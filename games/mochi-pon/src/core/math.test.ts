import { describe, expect, it } from 'vitest';
import {
  clamp, damp, distance, easeOutBack, easeOutCubic, length, lerp, limitLength, progress, rotate, smoothstep, Spring,
} from './math';

describe('範囲と補間', () => {
  it('はみ出した値を端にそろえる', () => {
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
    expect(clamp(5, 0, 10)).toBe(5);
  });

  it('途中の値と、その逆を計算できる', () => {
    expect(lerp(10, 20, 0.25)).toBe(12.5);
    expect(progress(12.5, 10, 20)).toBe(0.25);
    expect(progress(99, 10, 20)).toBe(1);
  });

  it('範囲の幅が 0 でも割り算で壊れない', () => {
    expect(progress(5, 5, 5)).toBe(1);
    expect(progress(4, 5, 5)).toBe(0);
  });

  it.each([smoothstep, easeOutCubic, easeOutBack])('緩急の関数は 0 で 0、1 で 1 になる', (ease) => {
    expect(ease(0)).toBeCloseTo(0);
    expect(ease(1)).toBeCloseTo(1);
  });

  it('easeOutBack は途中で行き過ぎる', () => {
    expect(easeOutBack(0.7)).toBeGreaterThan(1);
  });
});

describe('damp', () => {
  it('更新の細かさが違っても、同じ時間なら同じ所まで進む', () => {
    const coarse = damp(0, 100, 5, 0.1);
    let fine = 0;
    for (let i = 0; i < 10; i++) fine = damp(fine, 100, 5, 0.01);
    expect(fine).toBeCloseTo(coarse, 8);
  });

  it('目標を行き過ぎない', () => {
    expect(damp(0, 1, 1000, 10)).toBeLessThanOrEqual(1);
  });
});

describe('ベクトル', () => {
  it('長さと距離', () => {
    expect(length({ x: 3, y: 4 })).toBe(5);
    expect(distance({ x: 1, y: 1 }, { x: 4, y: 5 })).toBe(5);
  });

  it('長さを上限までに抑え、向きは変えない', () => {
    const v = limitLength({ x: 6, y: 8 }, 5);
    expect(v.x).toBeCloseTo(3);
    expect(v.y).toBeCloseTo(4);
    expect(limitLength({ x: 1, y: 0 }, 5)).toEqual({ x: 1, y: 0 });
    expect(limitLength({ x: 0, y: 0 }, 5)).toEqual({ x: 0, y: 0 });
  });

  it('反時計回りに回す', () => {
    const v = rotate({ x: 1, y: 0 }, Math.PI / 2);
    expect(v.x).toBeCloseTo(0);
    expect(v.y).toBeCloseTo(1);
  });
});

describe('Spring', () => {
  it('目標で止まる', () => {
    const spring = new Spring(0, 200, 12);
    for (let i = 0; i < 300; i++) spring.step(1, 1 / 60);
    expect(spring.value).toBeCloseTo(1, 3);
    expect(spring.velocity).toBeCloseTo(0, 2);
  });

  it('はずんで目標をいちど通り過ぎる', () => {
    const spring = new Spring(0, 200, 6);
    let max = 0;
    for (let i = 0; i < 60; i++) max = Math.max(max, spring.step(1, 1 / 60));
    expect(max).toBeGreaterThan(1.1);
  });

  it('画面が長く止まったあとでも発散しない', () => {
    const spring = new Spring(0, 400, 10);
    spring.kick(50);
    for (let i = 0; i < 100; i++) spring.step(0, 3);
    expect(Math.abs(spring.value)).toBeLessThan(5);
  });
});
