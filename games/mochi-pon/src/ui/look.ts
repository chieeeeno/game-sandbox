/** 今のおめかしをした、もちうさの絵を出す。画面のどこに出てきても、同じ姿になるようにする。 */
import type { MochiFace } from '../art/characters';
import { mochiImage } from '../art/portrait';
import type { SaveStore } from '../core/storage';
import type { MochiKind } from '../game/mochi';
import { h } from './dom';

/** もちうさの絵の URL を答える関数。 */
export type Look = (kind: MochiKind, face?: MochiFace) => string;

/** 保存してあるおめかしに合わせた絵。 */
export function lookOf(save: SaveStore): Look {
  return (kind, face = 'idle') => mochiImage(kind, face, save.outfitOf(kind));
}

/** 絵を画面の部品にする。飾りなので、読み上げはしない。 */
export function picture(src: string, className = ''): HTMLImageElement {
  const image = h('img', className ? { class: className } : {});
  image.src = src;
  image.alt = '';
  return image;
}
