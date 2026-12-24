/** 画質の自動調整のテスト。 */
import { describe, expect, it } from 'vitest';
import { detectInitialTier, lowerTier, QUALITY_ORDER, QUALITY_PROFILES, ResolutionController } from './quality';
import type { ResolutionAdvice } from './quality';

/**
 * 同じ長さのフレームを続けて送り、返ってきた指示を集める。
 * @param controller 対象
 * @param frameMs 1 フレームの時間
 * @param count フレーム数
 * @returns 指示の一覧
 */
function feed(controller: ResolutionController, frameMs: number, count: number): ResolutionAdvice[] {
  const advices: ResolutionAdvice[] = [];
  for (let i = 0; i < count; i++) {
    const advice = controller.push(frameMs);
    if (advice) advices.push(advice);
  }
  return advices;
}

describe('画質の段階', () => {
  it('端末に合わせて最初の段階を選ぶ', () => {
    expect(detectInitialTier({ mobile: false, cores: 8, gpu: 'ANGLE (Apple, Apple M6)' })).toBe('ultra');
    expect(detectInitialTier({ mobile: false, cores: 8, gpu: 'Intel(R) UHD Graphics 620' })).toBe('medium');
    expect(detectInitialTier({ mobile: false, cores: 8, gpu: '' })).toBe('high');
    expect(detectInitialTier({ mobile: true, cores: 4, gpu: 'Apple GPU' })).toBe('medium');
    expect(detectInitialTier({ mobile: true, cores: 4, gpu: 'Mali-G52' })).toBe('low');
    expect(detectInitialTier({ mobile: false, cores: 8, gpu: 'Google SwiftShader' })).toBe('low');
  });

  it('段階が上がるほど、粒子や解像度が減ることはない', () => {
    for (let i = 1; i < QUALITY_ORDER.length; i++) {
      const lighter = QUALITY_PROFILES[QUALITY_ORDER[i - 1]!];
      const heavier = QUALITY_PROFILES[QUALITY_ORDER[i]!];
      expect(heavier.particles).toBeGreaterThan(lighter.particles);
      expect(heavier.pixelRatio).toBeGreaterThanOrEqual(lighter.pixelRatio);
      expect(heavier.density).toBeGreaterThan(lighter.density);
    }
  });

  it('1 段階ずつ軽くでき、最も軽い段階で止まる', () => {
    expect(lowerTier('ultra')).toBe('high');
    expect(lowerTier('low')).toBeNull();
  });
});

describe('ResolutionController', () => {
  it('快適なら何もしない', () => {
    expect(feed(new ResolutionController(), 16.6, 600)).toEqual([]);
  });

  it('端末が 30fps に制限しているときは、解像度を元に戻してそのまま保つ', () => {
    const controller = new ResolutionController();
    const advices = feed(controller, 33.3, 40 * 5);
    expect(advices.at(-1)).toEqual({ kind: 'scale', scale: 1 });
    expect(feed(controller, 33.3, 40 * 20)).toEqual([]);
    expect(controller.scale).toBe(1);
  });

  it('重いと解像度を下げ、下限で段階を下げるよう求める', () => {
    const controller = new ResolutionController();
    const advices = feed(controller, 40, 40 * 12);
    expect(advices[0]).toEqual({ kind: 'scale', scale: 0.8 });
    expect(controller.scale).toBeCloseTo(0.55);
    expect(advices.some((a) => a.kind === 'degrade')).toBe(true);
  });

  it('軽くなったらゆっくり元に戻す', () => {
    const controller = new ResolutionController();
    feed(controller, 40, 40);
    expect(controller.scale).toBeCloseTo(0.8);
    feed(controller, 16.6, 40 * 4);
    expect(controller.scale).toBeCloseTo(0.8);
    feed(controller, 16.6, 40 * 30);
    expect(controller.scale).toBe(1);
  });

  it('上げた直後に重くなったら、次に上げるまで長く待つ', () => {
    const controller = new ResolutionController();
    feed(controller, 40, 40);
    feed(controller, 16.6, 40 * 5);
    expect(controller.scale).toBeCloseTo(0.9);
    feed(controller, 24, 40);
    expect(controller.scale).toBeCloseTo(0.8);
    feed(controller, 16.6, 40 * 6);
    expect(controller.scale).toBeCloseTo(0.8);
  });

  it('タブ切り替えなどの極端な値は無視する', () => {
    const controller = new ResolutionController();
    expect(feed(controller, 5000, 200)).toEqual([]);
    expect(controller.scale).toBe(1);
  });
});
