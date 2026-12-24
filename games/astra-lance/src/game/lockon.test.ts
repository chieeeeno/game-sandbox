/** ロックオンのテスト。 */
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { LockOnSystem } from './lockon';

/** テスト用の相手。 */
interface Dummy {
  /** 位置。 */
  position: Vector3;
  /** 生きているか。 */
  alive: boolean;
  /** ロックオンできるか。 */
  lockable: boolean;
  /** 重ねて狙える数。 */
  maxLocks: number;
  /** 半径。 */
  radius: number;
}

/** 照準の向き。 */
const AIM = new Vector3(0, 0, -1);
/** 自機の位置。 */
const ORIGIN = new Vector3();

/**
 * テスト用の相手を作る。
 * @param x 左右の位置
 * @param maxLocks 重ねて狙える数
 * @returns 相手
 */
function dummy(x: number, maxLocks = 1): Dummy {
  return { position: new Vector3(x, 0, -100), alive: true, lockable: true, maxLocks, radius: 1 };
}

/**
 * ボタンを押したまま時間を進める。
 * @param system 対象
 * @param targets 相手の一覧
 * @param capacity 撃てる数
 * @param seconds 秒数
 */
function hold(system: LockOnSystem<Dummy>, targets: Dummy[], capacity: number, seconds: number): void {
  for (let t = 0; t < seconds; t += 1 / 60) system.update(1 / 60, true, ORIGIN, AIM, targets, capacity);
}

describe('LockOnSystem', () => {
  it('押した瞬間に照準の近くの敵を捉える', () => {
    const system = new LockOnSystem<Dummy>();
    const near = dummy(2);
    const result = system.update(1 / 60, true, ORIGIN, AIM, [dummy(12), near], 8);
    expect(result.added).toBe(near);
  });

  it('押し続けると順に捉え、離すとまとめて撃つ', () => {
    const system = new LockOnSystem<Dummy>();
    const targets = [dummy(-8), dummy(0), dummy(8)];
    hold(system, targets, 8, 1);
    expect(new Set(system.locks)).toEqual(new Set(targets));
    const result = system.update(1 / 60, false, ORIGIN, AIM, targets, 8);
    expect(result.launch).toHaveLength(3);
    expect(system.locks).toHaveLength(0);
    expect(system.update(1 / 60, false, ORIGIN, AIM, targets, 8).launch).toBeNull();
  });

  it('残りのミサイルの数より多くは捉えない', () => {
    const system = new LockOnSystem<Dummy>();
    hold(system, [dummy(0, 8)], 3, 2);
    expect(system.locks).toHaveLength(3);
  });

  it('大きな敵には重ねて狙えるが、上限を守る', () => {
    const system = new LockOnSystem<Dummy>();
    hold(system, [dummy(0, 4)], 8, 2);
    expect(system.locks).toHaveLength(4);
  });

  it('照準から外れた敵や、狙えない敵は捉えない', () => {
    const system = new LockOnSystem<Dummy>();
    const hidden = { ...dummy(0), lockable: false };
    hold(system, [dummy(90), hidden], 8, 1);
    expect(system.locks).toHaveLength(0);
    expect(system.update(1 / 60, false, ORIGIN, AIM, [], 8).empty).toBe(true);
  });

  it('撃つ前に倒れた敵は外れる', () => {
    const system = new LockOnSystem<Dummy>();
    const target = dummy(0);
    hold(system, [target], 8, 0.2);
    target.alive = false;
    system.update(1 / 60, true, ORIGIN, AIM, [target], 8);
    expect(system.locks).toHaveLength(0);
  });
});
