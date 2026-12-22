/** 粒子の管理のテスト。 */
import { Color, Vector3 } from 'three';
import type { InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { ParticleKind, ParticleSystem } from './particles';

/**
 * 粒子を 1 つ生む。
 * @param system 対象
 * @param life 寿命
 * @param delay 生まれるまでの遅れ
 */
function emit(system: ParticleSystem, life: number, delay = 0): void {
  system.emit({
    kind: ParticleKind.glow,
    position: new Vector3(1, 2, 3),
    velocity: new Vector3(),
    life,
    sizeStart: 1,
    sizeEnd: 2,
    colorStart: new Color(1, 1, 1),
    colorEnd: new Color(0, 0, 0),
    delay,
  });
}

/**
 * GPU に送る予定の範囲を取り出す。
 * @param mesh 粒子の表示物
 * @returns 範囲の一覧
 */
function updateRanges(mesh: Mesh): readonly { start: number; count: number }[] {
  const attribute = mesh.geometry.getAttribute('aStart') as InterleavedBufferAttribute;
  return (attribute.data as InstancedInterleavedBuffer).updateRanges;
}

describe('ParticleSystem', () => {
  it('寿命が過ぎた粒子は数えない', () => {
    const system = new ParticleSystem(16, null);
    expect(system.countAlive()).toBe(0);
    emit(system, 0.5);
    emit(system, 2);
    expect(system.countAlive()).toBe(2);
    system.update(1);
    expect(system.countAlive()).toBe(1);
  });

  it('遅れを指定した粒子は、時間が来てから現れる', () => {
    const system = new ParticleSystem(16, null);
    emit(system, 1, 0.5);
    expect(system.countAlive()).toBe(0);
    system.update(0.6);
    expect(system.countAlive()).toBe(1);
  });

  it('上限を超えると古いものから置き換える', () => {
    const system = new ParticleSystem(8, null);
    for (let i = 0; i < 20; i++) emit(system, 10);
    expect(system.countAlive()).toBe(8);
  });

  it('書き換えた範囲だけを送り、端をまたぐときは 2 つに分ける', () => {
    const system = new ParticleSystem(8, null);
    for (let i = 0; i < 6; i++) emit(system, 10);
    system.update(0.01);
    expect(updateRanges(system.mesh)).toEqual([{ start: 0, count: 120 }]);
    for (let i = 0; i < 4; i++) emit(system, 10);
    system.update(0.01);
    expect(updateRanges(system.mesh)).toEqual([
      { start: 120, count: 40 },
      { start: 0, count: 40 },
    ]);
  });

  it('まとめて消せる', () => {
    const system = new ParticleSystem(8, null);
    emit(system, 10);
    system.clear();
    expect(system.countAlive()).toBe(0);
  });
});
