/**
 * 背景の絵。
 *
 * 奥から順に、遠い山・中ほどの丘・手前の丘を別々の絵にする。
 * カメラが動くと奥ほどゆっくり動くので、奥行きが出る。
 * 何を描くかは、世界ごとのファイル（worlds/）で決める。
 */
import type { WorldId } from '../game/stages/types';
import type { Art } from './svg';
import { WORLD_LOOKS } from './worlds/index';
import type { Depth } from './worlds/look';
import { UNIT, W } from './worlds/parts';

/** 景色の絵の、奥行きごとの高さ。 */
const HEIGHTS: Readonly<Record<Depth, number>> = { far: 620, middle: 460, near: 300 };

/** 景色の絵。原点は、左端の地平線。 */
export function sceneryArt(world: WorldId, depth: Depth): Art {
  return { body: WORLD_LOOKS[world].scenery[depth](), box: { x: 0, y: -HEIGHTS[depth], w: W, h: HEIGHTS[depth] + 30 }, unit: UNIT };
}

/** 太陽か月。 */
export function celestialArt(world: WorldId): Art {
  return WORLD_LOOKS[world].celestial();
}

/** 空を流れる雲。 */
export function cloudArt(world: WorldId, variant: number): Art {
  return WORLD_LOOKS[world].cloud(variant);
}
