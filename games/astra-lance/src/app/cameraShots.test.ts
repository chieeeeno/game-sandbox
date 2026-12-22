/** 演出用のカメラのテスト。 */
import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { ShotSequence } from './cameraShots';

describe('ShotSequence', () => {
  it('決められた時間で次の画面へ切り替わり、最後に終わる', () => {
    const log: string[] = [];
    const sequence = new ShotSequence([
      { duration: 1, place: () => log.push('a') },
      { duration: 0.5, place: () => log.push('b') },
    ]);
    const camera = new PerspectiveCamera();
    expect(sequence.update(0.5, camera)).toBe(true);
    expect(sequence.update(0.7, camera)).toBe(true);
    expect(sequence.update(0.5, camera)).toBe(false);
    expect(log).toEqual(['a', 'b']);
    expect(sequence.finished).toBe(true);
  });

  it('途中で飛ばせる', () => {
    const sequence = new ShotSequence([{ duration: 9, place: () => undefined }]);
    sequence.skip();
    expect(sequence.update(0.1, new PerspectiveCamera())).toBe(false);
  });

  it('進み具合は 0〜1 の間で渡される', () => {
    const values: number[] = [];
    const sequence = new ShotSequence([{ duration: 2, place: (t) => values.push(t) }]);
    for (let i = 0; i < 100; i++) sequence.update(0.03, new PerspectiveCamera());
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
  });
});
