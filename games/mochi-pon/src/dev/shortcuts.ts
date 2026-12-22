/**
 * 開発用の近道。配布用のファイルには入らない。
 *
 * - `?stage=2-3` … そのステージから始める
 * - `?stage=2-3&auto` … 記録した攻略手順で自動的に進む
 * - `?map=2` … そのステージ選択を開く
 */
import type { App } from '../app/app';
import type { Shot } from '../game/replay';
import solutions from '../game/stages/solutions.json';
import { STAGES } from '../game/stages/index';
import type { WorldId } from '../game/stages/types';

/**
 * アドレスの指定に従って画面を開く。
 * @returns 開いたか
 */
export async function openFromUrl(app: App): Promise<boolean> {
  Object.assign(window, { mochipon: app });
  const params = new URLSearchParams(location.search);
  const map = Number(params.get('map'));
  if (map === 1 || map === 2 || map === 3 || map === 4) {
    await app.openMap(map satisfies WorldId);
    return true;
  }
  const stage = STAGES.find((s) => s.id === params.get('stage'));
  if (!stage) return false;
  const play = await app.startStage(stage.id);
  if (params.has('auto')) play?.autoplay((solutions as Record<string, Shot[][]>)[stage.id]?.[Number(params.get('auto')) || 0] ?? []);
  return true;
}
