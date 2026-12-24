/** 照準と方向の印のテスト。 */
import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { edgeIndicator, projectToScreen } from './reticle';

/** 原点から奥を見るカメラ。 */
const camera = new PerspectiveCamera(60, 2, 0.5, 2000);
camera.updateMatrixWorld();
camera.updateProjectionMatrix();

describe('画面上の位置', () => {
  it('正面の物は中央に、右の物は右に映る', () => {
    expect(projectToScreen(new Vector3(0, 0, -100), camera)).toMatchObject({ front: true });
    expect(projectToScreen(new Vector3(0, 0, -100), camera).x).toBeCloseTo(0);
    expect(projectToScreen(new Vector3(20, 0, -100), camera).x).toBeGreaterThan(0);
    expect(projectToScreen(new Vector3(0, 0, 100), camera).front).toBe(false);
  });
});

describe('画面の外の敵を指す矢印', () => {
  /** 位置から矢印を求める。
   * @param x 左右
   * @param y 上下
   * @param z 前後
   * @returns 矢印
   */
  const arrow = (x: number, y: number, z: number): ReturnType<typeof edgeIndicator> =>
    edgeIndicator(projectToScreen(new Vector3(x, y, z), camera), 2);

  it('画面の中にある物には出さない', () => {
    expect(arrow(5, 5, -100)).toBeNull();
  });

  it('右にいる敵には右端で右向き、真上なら上端で上向きになる', () => {
    const right = arrow(500, 0, -10)!;
    expect(right.x).toBeGreaterThan(0.4);
    expect(right.rotation).toBeCloseTo(-Math.PI / 2, 1);
    const top = arrow(0, 500, -10)!;
    expect(top.y).toBeGreaterThan(0.5);
    expect(top.rotation).toBeCloseTo(0, 1);
  });

  it('後ろにいる敵でも、左右を取り違えない', () => {
    expect(arrow(100, 0, 100)!.x).toBeGreaterThan(0);
    expect(arrow(-100, 0, 100)!.x).toBeLessThan(0);
  });
});
