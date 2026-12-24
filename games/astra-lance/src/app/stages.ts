/** ステージの内容と、景色・ボスの作り方を結び付ける一覧。 */
import type { StageId } from '../core/storage';
import type { BossContext } from '../game/bosses/boss';
import { ErebusBoss } from '../game/bosses/erebus';
import { NyxBoss } from '../game/bosses/nyx';
import { PythonBoss } from '../game/bosses/python';
import { STAGE1 } from '../game/stages/stage1';
import { STAGE2 } from '../game/stages/stage2';
import { STAGE3 } from '../game/stages/stage3';
import { ASTEROID_ATMOSPHERE, AsteroidBeltScene } from '../gfx/scenes/asteroidBelt';
import { FORTRESS_ATMOSPHERE, FortressScene } from '../gfx/scenes/fortress';
import { FLEET_ATMOSPHERE, OrbitalFleetScene } from '../gfx/scenes/orbitalFleet';
import type { StageContext, StagePackage } from './session';

/**
 * ボスを作るのに必要なものを取り出す。
 * @param context 景色やボスを作るときに渡されるもの
 * @returns ボスに渡すもの
 */
function toBossContext(context: StageContext): BossContext {
  const { gfx, center, radius } = context;
  return { textures: gfx.textures, beams: gfx.beams, bump: gfx.profile.bump, density: gfx.profile.density, center, radius };
}

/** ステージの一覧。 */
export const STAGES: Readonly<Record<StageId, StagePackage>> = {
  1: {
    data: STAGE1,
    atmosphere: ASTEROID_ATMOSPHERE,
    createScene: ({ gfx, rail, radius }) => new AsteroidBeltScene(gfx, rail, radius),
    createBoss: (context) => new PythonBoss(toBossContext(context)),
  },
  2: {
    data: STAGE2,
    atmosphere: FLEET_ATMOSPHERE,
    createScene: ({ gfx, rail, effects }) => new OrbitalFleetScene(gfx, rail, effects),
    createBoss: (context) => new ErebusBoss(toBossContext(context)),
  },
  3: {
    data: STAGE3,
    atmosphere: FORTRESS_ATMOSPHERE,
    createScene: ({ gfx, rail, escapeRail, center, effects }) => {
      if (!escapeRail) throw new Error('要塞のステージには、脱出用のレールが必要です');
      return new FortressScene(gfx, rail, escapeRail, center, effects);
    },
    createBoss: (context) => new NyxBoss(toBossContext(context)),
  },
};
