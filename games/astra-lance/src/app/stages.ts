/** ステージの内容と、景色・ボスの作り方を結び付ける一覧。 */
import type { StageId } from '../core/storage';
import type { BossContext } from '../game/bosses/python';
import { PythonBoss } from '../game/bosses/python';
import { STAGE1 } from '../game/stages/stage1';
import { ASTEROID_ATMOSPHERE, AsteroidBeltScene } from '../gfx/scenes/asteroidBelt';
import type { StageContext, StagePackage } from './session';

/**
 * ボスを作るのに必要なものを取り出す。
 * @param context 景色やボスを作るときに渡されるもの
 * @returns ボスに渡すもの
 */
function toBossContext(context: StageContext): BossContext {
  const { gfx, center, radius } = context;
  return { textures: gfx.textures, beams: gfx.beams, bump: gfx.profile.bump, center, radius };
}

/** ステージの一覧。 */
export const STAGES: Readonly<Partial<Record<StageId, StagePackage>>> = {
  1: {
    data: STAGE1,
    atmosphere: ASTEROID_ATMOSPHERE,
    createScene: ({ gfx, rail, radius }) => new AsteroidBeltScene(gfx, rail, radius),
    createBoss: (context) => new PythonBoss(toBossContext(context)),
  },
};
