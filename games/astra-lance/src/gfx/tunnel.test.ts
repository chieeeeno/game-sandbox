/** 要塞の通路と仕掛けのテスト。 */
import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Rail } from '../core/rail';
import { PLAYER, RAIL_WINDOW } from '../game/balance';
import { penetrate } from '../game/collision';
import { ASSAULT_HAZARDS, ESCAPE_HAZARDS } from '../game/stages/stage3';
import type { HazardSpec } from '../game/stages/stage3';
import { HazardCourse } from './hazards';
import { createSharedTextures } from './textures';
import { buildTunnelModule, MODULE_LENGTH } from './tunnel';

/** 使い回す模様。 */
const textures = createSharedTextures(64);
/** まっすぐなレール。 */
const rail = new Rail([new Vector3(0, 0, 0), new Vector3(0, 0, -9000)]);

describe('通路', () => {
  it('壁の飾りが、自機の動ける範囲に入り込まない', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const geometry = buildTunnelModule(seed);
      const position = geometry.getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        const inside = Math.abs(position.getX(i)) < RAIL_WINDOW.x && Math.abs(position.getY(i)) < RAIL_WINDOW.y;
        expect(inside).toBe(false);
      }
      const box = geometry.boundingBox!;
      expect(box.max.z - box.min.z).toBeGreaterThan(MODULE_LENGTH - 1);
    }
  });
});

describe('仕掛け', () => {
  /**
   * 仕掛けを通り抜けられる場所があるかを、動ける範囲を細かく調べて確かめる。
   * @param spec 仕掛けの指定
   * @param time 時刻（秒）
   * @returns 通れる場所の割合
   */
  function openRatio(spec: HazardSpec, time: number): number {
    const course = new HazardCourse(textures, rail, [spec]);
    course.update(time, spec.distance, { add: vi.fn() });
    const push = new Vector3();
    let open = 0;
    let total = 0;
    for (let x = -RAIL_WINDOW.x; x <= RAIL_WINDOW.x; x += 1.9) {
      for (let y = -RAIL_WINDOW.y; y <= RAIL_WINDOW.y; y += 1.1) {
        const position = rail.toWorld(spec.distance, x, y, new Vector3());
        total++;
        if (course.obstacles.every((o) => penetrate(position, PLAYER.radius, o, push) === 0)) open++;
      }
    }
    return open / total;
  }

  it('どの仕掛けも、いつ来ても通れる場所が残っている', () => {
    for (const spec of [...ASSAULT_HAZARDS, ...ESCAPE_HAZARDS]) {
      for (let time = 0; time < 6; time += 0.4) {
        expect(openRatio(spec, time), `${spec.kind} ${spec.distance}`).toBeGreaterThan(0.14);
      }
    }
  });

  it('どの仕掛けも、まっすぐ飛ぶだけでは通れない場所がある', () => {
    for (const spec of ASSAULT_HAZARDS) {
      const ratios = Array.from({ length: 12 }, (_, i) => openRatio(spec, i * 0.5));
      expect(Math.min(...ratios), `${spec.kind} ${spec.distance}`).toBeLessThan(0.95);
    }
  });

  it('次の仕掛けまでに、よける時間がある', () => {
    const check = (specs: readonly HazardSpec[], speed: number): void => {
      for (let i = 1; i < specs.length; i++) {
        const seconds = (specs[i]!.distance - specs[i - 1]!.distance) / speed;
        expect(seconds, `${specs[i]!.distance}`).toBeGreaterThan(1.1);
      }
    };
    check(ASSAULT_HAZARDS, 96);
    check(ESCAPE_HAZARDS, 168);
  });
});
