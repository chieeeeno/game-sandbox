/** キャラクターの部品を重ねて、1 枚の絵にする。メニューや図鑑で使う。 */
import { MOCHI } from '../game/mochi';
import type { MochiKind } from '../game/mochi';
import { TANUKI } from '../game/tanuki';
import type { TanukiKind } from '../game/tanuki';
import type { MochiFace, TanukiFace } from './characters';
import type { OutfitId } from '../rewards/outfits';
import { mochiRig } from './mochi';
import { OUTFIT_SLOTS, outfitArt } from './outfits';
import { toDataUrl } from './svg';
import type { Art } from './svg';
import { tanukiRig } from './tanuki';

const cache = new Map<string, string>();

/** もちうさの全身の絵。outfit を渡すと、おめかしをした姿になる。 */
export function mochiPortrait(kind: MochiKind, face: MochiFace = 'idle', outfit: OutfitId | null = null): Art {
  const rig = mochiRig(kind);
  const ear = (side: 'left' | 'right', tilt: number): string => `<g transform="translate(${rig.earAt[side].x} ${rig.earAt[side].y}) rotate(${tilt})">${rig.ears[side].body}</g>`;
  const slot = outfit ? OUTFIT_SLOTS[outfit] : null;
  const wear = outfit ? outfitArt(outfit, kind).body : '';
  const body = slot === 'hat' ? rig.bare.body : rig.body.body;
  return {
    body: `${ear('left', -3)}${ear('right', 3)}${body}${slot === 'neck' ? wear : ''}${rig.faces[face].body}${slot === 'neck' ? '' : wear}`,
    // 帽子が切れないように、おめかしをしているときは上を広くとる
    box: slot === 'hat' ? { x: -140, y: -232, w: 280, h: 346 } : { x: -140, y: -186, w: 280, h: 300 },
    unit: 100 / MOCHI[kind].radius,
  };
}

/** まめだぬきの全身の絵。 */
export function tanukiPortrait(kind: TanukiKind, face: TanukiFace = 'idle'): Art {
  const rig = tanukiRig(kind);
  return {
    body: `<g transform="translate(${rig.tailAt.x} ${rig.tailAt.y})">${rig.tail.body}</g>${rig.body.body}${rig.faces[face].body}${rig.hat.body}`,
    box: { x: -152, y: -192, w: 316, h: 306 },
    unit: 100 / TANUKI[kind].radius,
  };
}

/** もちうさの絵を、img に渡せる URL にする。 */
export function mochiImage(kind: MochiKind, face: MochiFace = 'idle', outfit: OutfitId | null = null): string {
  return cached(`m/${kind}/${face}/${outfit ?? ''}`, () => mochiPortrait(kind, face, outfit));
}

/** まめだぬきの絵を、img に渡せる URL にする。 */
export function tanukiImage(kind: TanukiKind, face: TanukiFace = 'idle'): string {
  return cached(`t/${kind}/${face}`, () => tanukiPortrait(kind, face));
}

function cached(key: string, draw: () => Art): string {
  let url = cache.get(key);
  if (!url) cache.set(key, (url = toDataUrl(draw(), 320)));
  return url;
}
