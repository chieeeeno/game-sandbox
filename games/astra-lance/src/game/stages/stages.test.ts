/** ステージの内容のテスト。配置の間違いを、遊ぶ前に見つける。 */
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Rail } from '../../core/rail';
import { RAIL_WINDOW } from '../balance';
import type { StageEvent } from '../director';
import { ENEMY_SPECS } from '../enemySpecs';
import { STAGE1 } from './stage1';
import { ASSAULT_HAZARDS, ESCAPE_HAZARDS, ESCAPE_PORT_DISTANCE, PORT_DISTANCE, STAGE3, TUNNEL_TO } from './stage3';
import { deckHeight, STAGE2 } from './stage2';
import type { StageData } from './types';

/**
 * ステージのレールを作る。
 * @param points 通過点
 * @returns レール
 */
function toRail(points: StageData['railPoints']): Rail {
  return new Rail(points.map((p) => new Vector3(...p)));
}

/**
 * 指定した種類の出来事だけを取り出す。
 * @param stage ステージ
 * @param type 種類
 * @returns 出来事
 */
function eventsOf<T extends StageEvent['type']>(stage: StageData, type: T): Extract<StageEvent, { type: T }>[] {
  return stage.events.filter((event): event is Extract<StageEvent, { type: T }> => event.type === type);
}

describe.each([STAGE1, STAGE2, STAGE3])('ステージ $id「$title」', (stage) => {
  const rail = toRail(stage.railPoints);
  const boss = eventsOf(stage, 'boss');

  it('ボスは 1 度だけ、戦域の端に着いたところで現れる', () => {
    expect(boss).toHaveLength(1);
    expect(Math.abs(boss[0]!.at - (rail.length - stage.arenaRadius * 0.74))).toBeLessThan(40);
  });

  it('すべての出来事が、ボスより前に起こる', () => {
    for (const event of stage.events) {
      expect(event.at).toBeGreaterThanOrEqual(0);
      expect(event.at).toBeLessThanOrEqual(boss[0]!.at);
    }
  });

  it('道中の長さが 1 分から 2 分に収まる', () => {
    const seconds = boss[0]!.at / stage.cruise;
    expect(seconds).toBeGreaterThan(60);
    expect(seconds).toBeLessThan(120);
  });

  it('ボスの直前を含めて、やり直しの地点がある', () => {
    const points = eventsOf(stage, 'checkpoint').map((event) => event.at);
    expect(points.length).toBeGreaterThanOrEqual(2);
    expect(boss[0]!.at - points[points.length - 1]!).toBeLessThan(60);
  });

  it('品物は手の届く場所にあり、修理品も置かれている', () => {
    const pickups = eventsOf(stage, 'pickup');
    expect(pickups.some((event) => event.kind === 'repair')).toBe(true);
    for (const event of pickups) {
      expect(Math.abs(event.x)).toBeLessThan(RAIL_WINDOW.x);
      expect(Math.abs(event.y)).toBeLessThan(RAIL_WINDOW.y);
    }
  });

  it('無線は表示枠に収まる長さで、敵が途切れすぎない', () => {
    for (const event of eventsOf(stage, 'radio')) {
      for (const line of event.lines) expect(line.text.length, line.text).toBeLessThanOrEqual(48);
    }
    const fights = [...eventsOf(stage, 'wave'), ...eventsOf(stage, 'place')].map((event) => event.at).sort((a, b) => a - b);
    for (let i = 1; i < fights.length; i++) {
      expect((fights[i]! - fights[i - 1]!) / stage.cruise, `${fights[i - 1]} の後`).toBeLessThan(9);
    }
    for (const event of eventsOf(stage, 'wave')) expect(ENEMY_SPECS[event.wave.kind].fire).not.toBeNull();
  });

  it('レールの曲がりが急すぎない', () => {
    for (let d = 0; d < rail.length - 60; d += 40) expect(Math.abs(rail.turnRate(d))).toBeLessThan(0.25);
  });
});

describe('ステージ 2 の甲板', () => {
  it('奥へ進むほど高くなるが、自機の通り道より下にある', () => {
    expect(deckHeight(0.9)).toBeGreaterThan(deckHeight(0.1));
    for (let t = 0.05; t < 1; t += 0.05) expect(deckHeight(t)).toBeLessThan(-RAIL_WINDOW.y - 8);
  });
});

describe('ステージ 3 の内部と脱出', () => {
  it('仕掛けは、すべて通路の中にある', () => {
    for (const hazard of ASSAULT_HAZARDS) {
      expect(hazard.distance).toBeGreaterThan(PORT_DISTANCE + 200);
      expect(hazard.distance).toBeLessThan(TUNNEL_TO - 100);
    }
    for (const hazard of ESCAPE_HAZARDS) {
      expect(hazard.distance).toBeGreaterThan(400);
      expect(hazard.distance).toBeLessThan(ESCAPE_PORT_DISTANCE - 200);
    }
  });

  it('普通に飛べば、制限時間に少し余裕を残して外へ出られる', () => {
    const escape = STAGE3.escape!;
    const seconds = ESCAPE_PORT_DISTANCE / escape.cruise;
    expect(escape.limit - seconds).toBeGreaterThan(3);
    expect(escape.limit - seconds).toBeLessThan(10);
    expect(toRail(escape.railPoints).length).toBeGreaterThan(escape.finishAt);
  });

  it('脱出路の出口が、要塞の入口と同じ場所にある', () => {
    const port = toRail(STAGE3.railPoints).toWorld(PORT_DISTANCE, 0, 0, new Vector3());
    const exit = toRail(STAGE3.escape!.railPoints).toWorld(ESCAPE_PORT_DISTANCE, 0, 0, new Vector3());
    expect(port.distanceTo(exit)).toBeLessThan(40);
  });
});
