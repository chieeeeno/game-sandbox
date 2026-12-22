/** 狙いと誘導のテスト。 */
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { assistAim, leadPosition, rotateTowards } from './homing';

describe('rotateTowards', () => {
  it('一度に回れる角度を超えない', () => {
    const direction = new Vector3(0, 0, -1);
    rotateTowards(direction, new Vector3(1, 0, 0), 0.1);
    expect(direction.angleTo(new Vector3(0, 0, -1))).toBeCloseTo(0.1);
    expect(direction.length()).toBeCloseTo(1);
  });

  it('近ければぴったり合わせ、真後ろでも向きが壊れない', () => {
    const direction = new Vector3(0, 0, -1);
    rotateTowards(direction, new Vector3(0, 0.05, -1).normalize(), 0.5);
    expect(direction.y).toBeCloseTo(0.05, 2);
    const back = new Vector3(0, 0, -1);
    for (let i = 0; i < 100; i++) rotateTowards(back, new Vector3(0, 0, 1), 0.1);
    expect(back.z).toBeCloseTo(1);
  });
});

describe('leadPosition', () => {
  it('横切る相手の少し先を狙う', () => {
    const origin = new Vector3();
    const target = new Vector3(0, 0, -100);
    const velocity = new Vector3(20, 0, 0);
    const lead = leadPosition(origin, new Vector3(), target, velocity, 200, new Vector3());
    const time = lead.length() / 200;
    expect(lead.x).toBeCloseTo(20 * time, 1);
  });

  it('同じ速度で並んで飛ぶ相手には、そのまま撃てばよい', () => {
    const v = new Vector3(0, 0, -80);
    const lead = leadPosition(new Vector3(), v, new Vector3(5, 0, -60), v, 300, new Vector3());
    expect(lead.x).toBeCloseTo(5);
    expect(lead.z).toBeCloseTo(-60);
  });
});

describe('assistAim', () => {
  const still = new Vector3();
  const aim = new Vector3(0, 0, -1);

  it('照準の近くの敵へ弾を寄せる', () => {
    const enemy = { position: new Vector3(4, 0, -100), velocity: still, radius: 1 };
    const out = assistAim(new Vector3(), still, aim, [enemy], 0.1, 400, 500, new Vector3());
    expect(out.x).toBeCloseTo(0.04, 2);
  });

  it('照準から遠い敵や遠すぎる敵には寄せない', () => {
    const side = { position: new Vector3(80, 0, -100), velocity: still, radius: 1 };
    const far = { position: new Vector3(0.5, 0, -900), velocity: still, radius: 1 };
    const out = assistAim(new Vector3(), still, aim, [side, far], 0.1, 400, 500, new Vector3());
    expect(out.equals(aim)).toBe(true);
  });

  it('複数いるときは照準に最も近い敵を選ぶ', () => {
    const near = { position: new Vector3(-1, 0, -100), velocity: still, radius: 0.5 };
    const wide = { position: new Vector3(7, 0, -100), velocity: still, radius: 0.5 };
    const out = assistAim(new Vector3(), still, aim, [wide, near], 0.1, 400, 500, new Vector3());
    expect(out.x).toBeLessThan(0);
  });
});
