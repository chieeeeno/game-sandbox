/** 操縦のテスト。 */
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Rail } from '../core/rail';
import { RAIL_WINDOW } from './balance';
import { ArenaFlight, RailFlight } from './flight';
import type { FlightControl } from './flight';
import { Player } from './player';

/** 何も操作していない状態。 */
const IDLE: FlightControl = { steerX: 0, steerY: 0, pointer: null, aimPoint: null };

/**
 * 指定した時間だけ操縦を続ける。
 * @param seconds 秒数
 * @param step 1 フレーム分の処理
 */
function run(seconds: number, step: (dt: number) => void): void {
  for (let i = 0; i < Math.round(seconds * 60); i++) step(1 / 60);
}

describe('RailFlight', () => {
  const rail = new Rail([new Vector3(0, 0, 0), new Vector3(0, 0, -2000), new Vector3(0, 0, -4000)]);

  it('操作しなくても前へ進む', () => {
    const flight = new RailFlight(rail, 80);
    const player = new Player();
    run(2, (dt) => flight.update(dt, IDLE, player));
    expect(flight.distance).toBeCloseTo(160, 0);
    expect(player.position.z).toBeCloseTo(-160, 0);
  });

  it('動ける範囲の外には出ない', () => {
    const flight = new RailFlight(rail, 80);
    const player = new Player();
    run(3, (dt) => flight.update(dt, { ...IDLE, steerX: 1, steerY: -1 }, player));
    expect(flight.x).toBeCloseTo(RAIL_WINDOW.x);
    expect(flight.y).toBeCloseTo(-RAIL_WINDOW.y);
  });

  it('右に動かすと機首が右を向き、右へ傾く', () => {
    const flight = new RailFlight(rail, 80);
    const player = new Player();
    run(0.3, (dt) => flight.update(dt, { ...IDLE, steerX: 1 }, player));
    expect(player.aim.x).toBeGreaterThan(0.1);
    expect(player.bank).toBeLessThan(-0.1);
  });

  it('マウスでは指した場所へ照準が向く', () => {
    const flight = new RailFlight(rail, 80);
    const player = new Player();
    run(2, (dt) => {
      const aimPoint = new Vector3(20, 10, player.position.z - 160);
      flight.update(dt, { ...IDLE, pointer: { x: 0.2, y: 0.2 }, aimPoint }, player);
    });
    const wanted = new Vector3(20, 10, player.position.z - 160).sub(player.position).normalize();
    expect(player.aim.angleTo(wanted)).toBeLessThan(0.03);
  });

  it('加速すると速く、減速すると遅くなる', () => {
    const measure = (key: 'boosting' | 'braking' | null): number => {
      const flight = new RailFlight(rail, 80);
      const player = new Player();
      if (key) player[key] = true;
      run(2, (dt) => flight.update(dt, IDLE, player));
      return flight.distance;
    };
    expect(measure('boosting')).toBeGreaterThan(measure(null) * 1.3);
    expect(measure('braking')).toBeLessThan(measure(null) * 0.8);
  });
});

describe('ArenaFlight', () => {
  it('右に倒すと右へ曲がり、上に倒すと上を向く', () => {
    const flight = new ArenaFlight(new Vector3(), 5000);
    const player = new Player();
    flight.begin(new Vector3(0, 0, -1));
    run(0.6, (dt) => flight.update(dt, { ...IDLE, steerX: 1, steerY: 1 }, player, null));
    expect(player.forward.x).toBeGreaterThan(0.2);
    expect(player.forward.y).toBeGreaterThan(0.2);
  });

  it('始めに指定した向きへ飛ぶ', () => {
    const flight = new ArenaFlight(new Vector3(), 5000);
    const player = new Player();
    const direction = new Vector3(0.6, 0.2, 0.7).normalize();
    flight.begin(direction);
    run(1, (dt) => flight.update(dt, IDLE, player, null));
    expect(player.position.clone().normalize().angleTo(direction)).toBeLessThan(0.05);
  });

  it('戦域の外へ出ると自動で戻る', () => {
    const flight = new ArenaFlight(new Vector3(), 300);
    const player = new Player();
    flight.begin(new Vector3(0, 0, -1));
    let farthest = 0;
    let returned = false;
    run(20, (dt) => {
      flight.update(dt, IDLE, player, null);
      farthest = Math.max(farthest, player.position.length());
      returned ||= flight.returning;
    });
    expect(returned).toBe(true);
    expect(farthest).toBeLessThan(420);
  });

  it('手を離すと、補助の対象の方へ機首が向く', () => {
    const flight = new ArenaFlight(new Vector3(), 5000);
    const player = new Player();
    flight.begin(new Vector3(0, 0, -1));
    const target = new Vector3(2000, 300, -500);
    run(5, (dt) => flight.update(dt, IDLE, player, target));
    expect(player.forward.angleTo(target.clone().sub(player.position).normalize())).toBeLessThan(0.1);
  });
});
