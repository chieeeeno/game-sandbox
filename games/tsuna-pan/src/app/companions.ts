/** 自分のパンと一緒に、かごに入るパンを選ぶ。 */
import { createRandom } from '../core/random';
import { KINDS } from '../game/balance';
import { BREADS } from '../game/breads';
import type { BreadKind } from '../game/breads';

/** 持っているパンから、色の似ていない 4 種類を選ぶ。どうしても足りなければ、似た色も使う。 */
export function companions(lead: BreadKind, owned: readonly BreadKind[], seed: number): readonly BreadKind[] {
  const random = createRandom(seed);
  const pool = owned.filter((kind) => kind !== lead).map((kind) => ({ kind, order: random() })).sort((a, b) => a.order - b.order).map(({ kind }) => kind);
  const tones = new Set([BREADS[lead].tone]);
  const chosen: BreadKind[] = [];
  for (const kind of pool) {
    if (chosen.length === KINDS - 1 || tones.has(BREADS[kind].tone)) continue;
    tones.add(BREADS[kind].tone);
    chosen.push(kind);
  }
  return [...chosen, ...pool.filter((kind) => !chosen.includes(kind))].slice(0, KINDS - 1);
}
