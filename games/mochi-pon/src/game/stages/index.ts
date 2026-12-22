/** 全ステージの一覧。 */
import type { StageDef, StageId, WorldId } from './types';
import { WORLD_1 } from './world1';
import { WORLD_2 } from './world2';
import { WORLD_3 } from './world3';
import { WORLD_4 } from './world4';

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
  return Number(id[0]) as WorldId;
}

/** 次のステージ。最後なら null。 */
export function nextStage(id: StageId): StageDef | null {
  return STAGES[STAGES.findIndex((s) => s.id === id) + 1] ?? null;
}
