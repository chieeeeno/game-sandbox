/** 機体と艦船の形のテスト。 */
import type { BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { signedVolume } from './builder';
import {
  buildEnemy,
  buildPickup,
  buildPlayerBody,
  buildPlayerMissile,
  buildPlayerWing,
  buildWarship,
  profileAt,
} from './ships';
import type { EnemyModelKind } from './ships';

/**
 * 形状に異常な値がなく、重すぎないことを確かめる。
 * @param geometry 調べる形状
 * @param maxTriangles 三角形の上限
 */
function expectUsable(geometry: BufferGeometry, maxTriangles: number): void {
  const position = geometry.getAttribute('position');
  expect(Array.from(position.array).every(Number.isFinite)).toBe(true);
  expect(Array.from(geometry.getAttribute('normal').array).every(Number.isFinite)).toBe(true);
  expect(position.count / 3).toBeGreaterThan(10);
  expect(position.count / 3).toBeLessThan(maxTriangles);
  expect(signedVolume(position.array)).toBeGreaterThan(0);
}

describe('自機', () => {
  it('胴体は前後に長く、左右対称になっている', () => {
    const body = buildPlayerBody();
    expectUsable(body, 6000);
    const box = body.boundingBox!;
    expect(box.max.z - box.min.z).toBeGreaterThan((box.max.x - box.min.x) * 2);
    expect(box.min.x).toBeCloseTo(-box.max.x, 3);
  });

  it('主翼とミサイルを作れる', () => {
    expectUsable(buildPlayerWing(), 2500);
    expectUsable(buildPlayerMissile(), 400);
  });
});

describe('敵と品物', () => {
  const kinds: EnemyModelKind[] = ['drone', 'fighter', 'lancer', 'gunship', 'mine', 'turretBase', 'turretHead', 'missile'];

  it.each(kinds)('%s を作れる', (kind) => {
    expectUsable(buildEnemy(kind), 4000);
  });

  it('品物を 3 種類とも作れる', () => {
    for (const kind of ['repair', 'power', 'missile'] as const) expectUsable(buildPickup(kind), 3000);
  });
});

describe('艦船', () => {
  it('指定した大きさに収まり、取り付け位置が船体の範囲に入る', () => {
    for (const faction of ['ally', 'enemy'] as const) {
      const ship = buildWarship({ faction, length: 200, width: 50, height: 36, seed: 1, detail: 120 });
      expectUsable(ship.geometry, 12000);
      const box = ship.geometry.boundingBox!;
      expect(box.max.z - box.min.z).toBeGreaterThan(190);
      expect(box.max.z - box.min.z).toBeLessThan(230);
      expect(ship.deck.length).toBeGreaterThan(4);
      for (const [x, , z] of ship.deck) {
        expect(Math.abs(x)).toBeLessThan(25);
        expect(Math.abs(z)).toBeLessThan(100);
      }
      expect(ship.engines).toHaveLength(5);
      expect(ship.bridge[1]).toBeGreaterThan(0);
    }
  });

  it('船首を二股にした艦も作れる', () => {
    const ship = buildWarship({ faction: 'enemy', length: 400, width: 110, height: 80, seed: 2, detail: 200, splitBow: true });
    expectUsable(ship.geometry, 14000);
  });

  it('輪郭の間をなめらかに補う', () => {
    const profile = [
      { z: -0.5, w: 0, h: 0, y: 0 },
      { z: 0.5, w: 1, h: 2, y: 0.5 },
    ];
    expect(profileAt(profile, 0)).toMatchObject({ w: 0.5, h: 1, y: 0.25 });
    expect(profileAt(profile, 9).w).toBe(1);
  });
});
