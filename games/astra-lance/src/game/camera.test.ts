/** カメラのテスト。 */
import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Rail } from '../core/rail';
import { CameraRig, verticalFov } from './camera';
import { ArenaFlight, RailFlight } from './flight';
import type { FlightControl } from './flight';
import { Player } from './player';

/** 何も操作していない状態。 */
const IDLE: FlightControl = { steerX: 0, steerY: 0, pointer: null, aimPoint: null };

/**
 * 自機が画面のどこに映るかを求める。
 * @param camera カメラ
 * @param player 自機
 * @returns 画面上の位置（-1〜1）
 */
function onScreen(camera: PerspectiveCamera, player: Player): Vector3 {
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return player.position.clone().project(camera);
}

describe('カメラ', () => {
  it('横長の画面ほど縦の画角が狭くなる', () => {
    expect(verticalFov(2.16)).toBeLessThan(verticalFov(16 / 9));
    expect(verticalFov(1.2)).toBeLessThanOrEqual(74);
  });

  it('レール上のどこへ動いても、自機が画面の中に映る', () => {
    const rail = new Rail([new Vector3(0, 0, 0), new Vector3(60, 0, -800), new Vector3(-80, 40, -1600), new Vector3(0, 0, -2600)]);
    for (const aspect of [16 / 9, 2.16]) {
      for (const [steerX, steerY] of [
        [1, 1],
        [-1, -1],
        [1, -1],
      ] as const) {
        const camera = new PerspectiveCamera(60, aspect, 0.5, 5000);
        const rig = new CameraRig(camera);
        const flight = new RailFlight(rail, 80);
        const player = new Player();
        for (let i = 0; i < 60 * 12; i++) {
          flight.update(1 / 60, { ...IDLE, steerX, steerY }, player);
          rig.followRail(1 / 60, flight, player);
          if (i < 30) continue;
          const p = onScreen(camera, player);
          expect(Math.abs(p.x)).toBeLessThan(0.85);
          expect(Math.abs(p.y)).toBeLessThan(0.85);
        }
      }
    }
  });

  it('ボス戦で急旋回しても、自機が画面の中に映る', () => {
    const camera = new PerspectiveCamera(60, 16 / 9, 0.5, 5000);
    const rig = new CameraRig(camera);
    const flight = new ArenaFlight(new Vector3(), 9000);
    const player = new Player();
    flight.begin(new Vector3(0, 0, -1));
    rig.align(new Vector3(0, 0, -1));
    for (let i = 0; i < 60 * 6; i++) {
      player.braking = i > 120;
      flight.update(1 / 60, { ...IDLE, steerX: 1, steerY: 0.7 }, player, null);
      rig.followArena(1 / 60, flight, player);
      const p = onScreen(camera, player);
      expect(Math.abs(p.x)).toBeLessThan(0.9);
      expect(Math.abs(p.y)).toBeLessThan(0.9);
    }
  });

  it('揺れは時間とともに収まる', () => {
    const camera = new PerspectiveCamera();
    const rig = new CameraRig(camera);
    rig.shake(0.8);
    for (let i = 0; i < 60; i++) rig.applyShake(1 / 60);
    expect(rig.trauma).toBe(0);
  });
});
