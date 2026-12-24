import { describe, expect, it } from 'vitest';
import { blastEffect, blockHp, damageLevel, impactDamage, shapeArea } from './damage';

describe('衝撃', () => {
  it('弱い衝撃は無傷', () => {
    expect(impactDamage(1, 1.3)).toBe(0);
  });

  it('得意な素材には大きく効く', () => {
    expect(impactDamage(5, 1, 2)).toBe(9);
    expect(impactDamage(5, 1)).toBe(4);
  });
});

describe('積み木の耐久力', () => {
  it('形ごとの面積', () => {
    expect(shapeArea({ form: 'box', w: 3, h: 0.5 })).toBe(1.5);
    expect(shapeArea({ form: 'roof', w: 3, h: 2 })).toBe(3);
    expect(shapeArea({ form: 'ball', r: 1 })).toBeCloseTo(Math.PI);
  });

  it('石は木より、木は氷より丈夫', () => {
    const shape = { form: 'box', w: 2, h: 0.5 } as const;
    expect(blockHp('stone', shape)).toBeGreaterThan(blockHp('wood', shape));
    expect(blockHp('wood', shape)).toBeGreaterThan(blockHp('ice', shape));
  });

  it('大きいほど丈夫だが、面積ほどには増えない', () => {
    const small = blockHp('wood', { form: 'box', w: 1, h: 1 });
    const large = blockHp('wood', { form: 'box', w: 4, h: 1 });
    expect(large).toBeGreaterThan(small);
    expect(large).toBeLessThan(small * 4);
  });

  it('傷み具合は 3 段階', () => {
    expect([10, 5, 1].map((hp) => damageLevel(hp, 10))).toEqual([0, 1, 2]);
  });
});

describe('爆発', () => {
  const blast = { radius: 4, push: 10, damage: 20 };
  const origin = { x: 0, y: 0 };

  it('届かない所には影響がない', () => {
    expect(blastEffect(origin, { x: 5, y: 0 }, 0.5, 1, blast)).toBeNull();
  });

  it('近いほど、軽いほど、速く飛ばされる', () => {
    const speed = (x: number, mass: number): number => {
      const { velocity } = blastEffect(origin, { x, y: 0 }, 0.5, mass, blast)!;
      return Math.hypot(velocity.x, velocity.y);
    };
    expect(speed(1, 1)).toBeGreaterThan(speed(3, 1));
    expect(speed(2, 0.5)).toBeGreaterThan(speed(2, 5));
  });

  it('中心から離れる向きに飛ばす', () => {
    expect(blastEffect(origin, { x: -2, y: 0 }, 0.5, 1, blast)!.velocity.x).toBeLessThan(0);
    expect(blastEffect(origin, { x: 2, y: 0 }, 0.5, 1, blast)!.velocity.x).toBeGreaterThan(0);
  });

  it('真上に重なっていても、計算が壊れない', () => {
    const effect = blastEffect(origin, { x: 0, y: -0.4 }, 0.5, 1, blast)!;
    expect(Number.isFinite(effect.velocity.x)).toBe(true);
    expect(Number.isFinite(effect.velocity.y)).toBe(true);
    expect(effect.falloff).toBe(1);
  });
});
