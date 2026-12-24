/** 当たり判定のテスト。 */
import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { boxObstacle, penetrate, segmentObstacle, segmentSphere, sphereObstacle } from './collision';

describe('線分と球', () => {
  it('速い弾が球を飛び越えても当たる', () => {
    const t = segmentSphere(new Vector3(0, 0, 50), new Vector3(0, 0, -50), new Vector3(0.5, 0, 0), 1);
    expect(t).toBeCloseTo(0.5);
  });

  it('離れていれば当たらない', () => {
    expect(segmentSphere(new Vector3(0, 0, 50), new Vector3(0, 0, 10), new Vector3(0, 0, 0), 1)).toBe(-1);
    expect(segmentSphere(new Vector3(5, 0, 50), new Vector3(5, 0, -50), new Vector3(0, 0, 0), 1)).toBe(-1);
  });

  it('動いていない弾でも判定できる', () => {
    const p = new Vector3(0, 0, 0);
    expect(segmentSphere(p, p, new Vector3(0.5, 0, 0), 1)).toBe(0);
  });
});

describe('障害物', () => {
  const push = new Vector3();

  it('球に食い込んだ深さと、押し戻す向きが分かる', () => {
    const rock = sphereObstacle(new Vector3(0, 0, 0), 10);
    expect(penetrate(new Vector3(11, 0, 0), 2, rock, push)).toBeCloseTo(1);
    expect(push.x).toBeCloseTo(1);
    expect(penetrate(new Vector3(20, 0, 0), 2, rock, push)).toBe(0);
  });

  it('傾いた箱でも正しい向きに押し戻す', () => {
    const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
    const wall = boxObstacle(new Vector3(0, 0, 0), new Vector3(10, 1, 10), turn);
    // 90 度回した薄い板なので、横方向には薄い
    expect(penetrate(new Vector3(2, 0, 0), 1.5, wall, push)).toBeCloseTo(0.5);
    expect(push.x).toBeCloseTo(1);
    expect(penetrate(new Vector3(4, 0, 0), 1.5, wall, push)).toBe(0);
  });

  it('箱の中に入り込んでも外へ出られる', () => {
    const wall = boxObstacle(new Vector3(0, 0, 0), new Vector3(10, 2, 10), new Quaternion());
    const position = new Vector3(0, 1, 0);
    const depth = penetrate(position, 1, wall, push);
    position.addScaledVector(push, depth);
    expect(position.y).toBeCloseTo(3);
  });

  it('弾は箱の手前の面で止まる', () => {
    const wall = boxObstacle(new Vector3(0, 0, 0), new Vector3(5, 5, 1), new Quaternion());
    expect(segmentObstacle(new Vector3(0, 0, 11), new Vector3(0, 0, -9), wall)).toBeCloseTo(0.5);
    expect(segmentObstacle(new Vector3(9, 0, 11), new Vector3(9, 0, -9), wall)).toBe(-1);
  });
});
