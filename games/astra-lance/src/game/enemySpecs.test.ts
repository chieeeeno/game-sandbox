/** 敵の性能と撃つタイミングのテスト。 */
import { describe, expect, it } from 'vitest';
import { ENEMY_SPECS, FireControl } from './enemySpecs';

/**
 * 指定した時間だけ動かして、撃った時刻を集める。
 * @param control 対象
 * @param seconds 秒数
 * @returns 撃った時刻
 */
function record(control: FireControl, seconds: number): number[] {
  const times: number[] = [];
  for (let i = 1; i <= seconds * 60; i++) if (control.update(1 / 60)) times.push(i / 60);
  return times;
}

describe('FireControl', () => {
  const pattern = { shot: 'aimed', first: 1, interval: 2, burst: 3, gap: 0.1 } as const;

  it('決められた間隔で、続けて撃つ', () => {
    const times = record(new FireControl(pattern, 1), 4);
    expect(times).toHaveLength(6);
    expect(times[0]).toBeCloseTo(1, 1);
    expect(times[1]! - times[0]!).toBeCloseTo(0.1, 1);
    expect(times[3]! - times[2]!).toBeCloseTo(2, 1);
  });

  it('頻度の倍率を上げると多く撃つ', () => {
    expect(record(new FireControl(pattern, 2), 6).length).toBeGreaterThan(record(new FireControl(pattern, 1), 6).length);
  });

  it('処理が大きく遅れても、一度に撃つのは 1 発だけ', () => {
    const control = new FireControl(pattern, 1);
    expect(control.update(10)).toBe(true);
    expect(control.update(0.001)).toBe(false);
  });
});

describe('敵の性能', () => {
  it('強い敵ほど得点が高い', () => {
    const specs = Object.values(ENEMY_SPECS).filter((spec) => spec.fire);
    const byHp = [...specs].sort((a, b) => a.hp - b.hp);
    expect(byHp[byHp.length - 1]!.score).toBeGreaterThan(byHp[0]!.score);
    for (const spec of specs) {
      expect(spec.hp).toBeGreaterThan(0);
      expect(spec.radius).toBeGreaterThan(1);
    }
  });
});
