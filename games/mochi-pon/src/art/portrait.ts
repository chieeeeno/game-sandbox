/** キャラクターの部品を重ねて、1 枚の絵にする。メニューや図鑑で使う。 */
import { MOCHI } from '../game/mochi';
import type { MochiKind } from '../game/mochi';
import { TANUKI } from '../game/tanuki';
import type { TanukiKind } from '../game/tanuki';
import type { MochiFace, TanukiFace } from './characters';
import { mochiRig } from './mochi';
import { toDataUrl } from './svg';
import type { Art } from './svg';
import { tanukiRig } from './tanuki';

const cache = new Map<string, string>();

/** もちうさの全身の絵。 */
export function mochiPortrait(kind: MochiKind, face: MochiFace = 'idle'): Art {
  const rig = mochiRig(kind);
  const ear = (side: 'left' | 'right', tilt: number): string => `<g transform="translate(${rig.earAt[side].x} ${rig.earAt[side].y}) rotate(${tilt})">${rig.ears[side].body}</g>`;
  return {
    body: `${ear('left', -3)}${ear('right', 3)}${rig.body.body}${rig.faces[face].body}`,
    box: { x: -128, y: -182, w: 256, h: 296 },
    unit: 100 / MOCHI[kind].radius,
  };
}

/** まめだぬきの全身の絵。 */
export function tanukiPortrait(kind: TanukiKind, face: TanukiFace = 'idle'): Art {
  const rig = tanukiRig(kind);
  return {
    body: `<g transform="translate(${rig.tailAt.x} ${rig.tailAt.y})">${rig.tail.body}</g>${rig.body.body}${rig.faces[face].body}${rig.hat.body}`,
    box: { x: -150, y: -188, w: 310, h: 302 },
    unit: 100 / TANUKI[kind].radius,
  };
}

/** もちうさの絵を、img に渡せる URL にする。 */
export function mochiImage(kind: MochiKind, face: MochiFace = 'idle'): string {
  return cached(`m/${kind}/${face}`, () => mochiPortrait(kind, face));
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
