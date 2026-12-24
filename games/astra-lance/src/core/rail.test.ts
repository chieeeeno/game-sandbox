/** レールのテスト。 */
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Rail, RailFrame } from './rail';

/** まっすぐ奥へ 1000 進むレール。 */
const straight = new Rail([new Vector3(0, 0, 0), new Vector3(0, 0, -500), new Vector3(0, 0, -1000)]);
/** 右へ曲がりながら上るレール。 */
const curved = new Rail([
  new Vector3(0, 0, 0),
  new Vector3(0, 0, -400),
  new Vector3(200, 60, -800),
  new Vector3(600, 120, -1000),
]);

describe('Rail', () => {
  it('制御点が足りないときはエラーにする', () => {
    expect(() => new Rail([new Vector3()])).toThrow();
  });

  it('直線のレールは全長と位置が一致する', () => {
    expect(straight.length).toBeCloseTo(1000, 3);
    const frame = straight.sample(250, new RailFrame());
    expect(frame.position.z).toBeCloseTo(-250, 3);
    expect(frame.forward.z).toBeCloseTo(-1, 5);
    expect(frame.right.x).toBeCloseTo(1, 5);
    expect(frame.up.y).toBeCloseTo(1, 5);
  });

  it('範囲の外は端の向きのまま延長する', () => {
    expect(straight.sample(1200, new RailFrame()).position.z).toBeCloseTo(-1200, 2);
    expect(straight.sample(-50, new RailFrame()).position.z).toBeCloseTo(50, 2);
  });

  it('横と縦のずれをワールド座標に変換できる', () => {
    const point = straight.toWorld(100, 5, -3, new Vector3());
    expect(point.x).toBeCloseTo(5);
    expect(point.y).toBeCloseTo(-3);
    expect(point.z).toBeCloseTo(-100, 3);
  });

  it('曲がったレールでも 3 方向は常に直交し、長さは 1 になる', () => {
    const frame = new RailFrame();
    for (let d = 0; d <= curved.length; d += 50) {
      curved.sample(d, frame);
      expect(frame.forward.length()).toBeCloseTo(1, 5);
      expect(frame.right.length()).toBeCloseTo(1, 5);
      expect(frame.forward.dot(frame.right)).toBeCloseTo(0, 5);
      expect(frame.forward.dot(frame.up)).toBeCloseTo(0, 5);
      const rotated = new Vector3(0, 0, -1).applyQuaternion(frame.quaternion);
      expect(rotated.distanceTo(frame.forward)).toBeLessThan(1e-4);
    }
  });

  it('同じ距離だけ進めば、移動した長さもほぼ同じになる', () => {
    const a = new RailFrame();
    const b = new RailFrame();
    for (let d = 0; d < curved.length - 20; d += 40) {
      const moved = curved.sample(d, a).position.distanceTo(curved.sample(d + 20, b).position);
      expect(moved).toBeGreaterThan(19);
      expect(moved).toBeLessThan(20.5);
    }
  });

  it('右に曲がる区間では曲がり具合が正になる', () => {
    expect(curved.turnRate(curved.length * 0.5)).toBeGreaterThan(0.02);
    expect(Math.abs(straight.turnRate(300))).toBeLessThan(1e-6);
  });
});
