/** メニューなどで、画像としてそのまま使うパンの絵。 */
import type { BreadKind } from '../game/breads';
import type { ThemeId } from '../meta/themes';
import { breadArt } from './breads';
import type { BreadFace } from './breads';
import { themeArt } from './scene';
import { INK, toDataUrl } from './svg';
import type { Art } from './svg';

const cache = new Map<string, string>();

function cached(key: string, draw: () => Art): string {
  let url = cache.get(key);
  if (!url) cache.set(key, (url = toDataUrl(draw(), 320)));
  return url;
}

/** パンの絵を、img に渡せる URL にする。 */
export function breadImage(kind: BreadKind, face: BreadFace = 'idle'): string {
  return cached(`${kind}/${face}`, () => breadArt(kind, face));
}

/** コックさんの帽子をかぶった、看板ねこのツナ。 */
export function chefArt(face: BreadFace = 'happy'): Art {
  const base = breadArt('tsuna', face);
  const hat = `<g transform="translate(0 -92) rotate(-5)"><path d="M-52 6C-88 -2 -92 -52 -56 -60C-52 -96 -8 -104 6 -82C28 -102 70 -86 64 -52C94 -40 84 2 52 6L48 36H-48Z" fill="#fffdf8" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M-50 12H50" stroke="#e9dccb" stroke-width="7"/><path d="M-22 -2V-26M4 -2V-32M28 -2V-24" stroke="#e9dccb" stroke-width="6" stroke-linecap="round"/><path d="M-50 20H50L48 38H-48Z" fill="#ff8f94" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/></g>`;
  return { ...base, body: `${base.body}${hat}`, box: { x: -140, y: -204, w: 280, h: 328 } };
}

/** 帽子をかぶったツナの URL。 */
export function chefImage(face: BreadFace = 'happy'): string {
  return cached(`chef/${face}`, () => chefArt(face));
}

/** 模様の見本の URL。 */
export function themeImage(id: ThemeId): string {
  return cached(`theme/${id}`, () => themeArt(id));
}
