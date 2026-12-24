/** 全ステージの一覧。 */
import type { StageDef, StageId, WorldId } from './types';
import { WORLD_1 } from './world1';
import { WORLD_2 } from './world2';
import { WORLD_3 } from './world3';
import { WORLD_4 } from './world4';
import { WORLD_5 } from './world5';
import { WORLD_6 } from './world6';
import { WORLD_7 } from './world7';
import { WORLD_8 } from './world8';
import { WORLD_9 } from './world9';
import { WORLD_10 } from './world10';

/** 世界の紹介。 */
export interface WorldInfo {
  readonly id: WorldId;
  readonly name: string;
  readonly stages: readonly StageDef[];
}

/** 世界の一覧。 */
export const WORLDS: readonly WorldInfo[] = [
  { id: 1, name: 'はるの はらっぱ', stages: WORLD_1 },
  { id: 2, name: 'おつきみの おか', stages: WORLD_2 },
  { id: 3, name: 'ゆきぐにの やま', stages: WORLD_3 },
  { id: 4, name: 'なつまつりの はま', stages: WORLD_4 },
  { id: 5, name: 'もみじの やまざと', stages: WORLD_5 },
  { id: 6, name: 'おばけの たけやぶ', stages: WORLD_6 },
  { id: 7, name: 'りゅうぐうの うみ', stages: WORLD_7 },
  { id: 8, name: 'ゆけむりの かざん', stages: WORLD_8 },
  { id: 9, name: 'くもの うえの みやこ', stages: WORLD_9 },
  { id: 10, name: 'まんまる おつきさま', stages: WORLD_10 },
];

/** 遊ぶ順に並べた全ステージ。 */
export const STAGES: readonly StageDef[] = WORLDS.flatMap((world) => world.stages);

/** 番号からステージを探す。 */
export function findStage(id: StageId): StageDef {
  const stage = STAGES.find((s) => s.id === id);
  if (!stage) throw new Error(`ステージ ${id} はありません`);
  return stage;
}

/** ステージがどの世界のものか。 */
export function worldOf(id: StageId): WorldId {
  return Number(id.split('-')[0]) as WorldId;
}

/** 次のステージ。最後なら null。 */
export function nextStage(id: StageId): StageDef | null {
  return STAGES[STAGES.findIndex((s) => s.id === id) + 1] ?? null;
}
