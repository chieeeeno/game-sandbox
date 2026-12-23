/** パン屋さんの中の絵。かご・棚・屋根。盤面の 1 単位を 100 目盛りとして描く。 */
import { outline } from '../game/board';
import type { BoardShape } from '../game/board';
import { INK, linear, radial, round, uid } from './svg';
import type { Art } from './svg';

/** かごのふちの太さ。 */
export const RIM = 0.34;

/** かごの線を、SVG の道にする。 */
function rimPath(shape: BoardShape, top: number, grow = 0): string {
  return `M${outline(shape, top).map((p) => `${round((p.x + Math.sign(p.x) * grow) * 100)} ${round(-(p.y - (p.y < 1.3 ? grow : 0)) * 100)}`).join('L')}`;
}

/** かごの内側に敷いた、水色のチェックの布。パンの暖かい色が引き立つようにする。 */
export function clothArt(shape: BoardShape, top: number): Art {
  const [g, p, s] = [uid('g'), uid('p'), uid('s')];
  const d = `${rimPath(shape, top)}Z`;
  const [w, h] = [shape.width * 100, top * 100];
  return {
    body: `<defs><pattern id="${p}" width="88" height="88" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="88" height="88" fill="#d9eef8"/><rect width="44" height="88" fill="#a9d5ea" opacity="0.5"/><rect width="88" height="44" fill="#a9d5ea" opacity="0.5"/></pattern>
${linear(g, [[0, '#4d88a8', 0.4], [0.22, '#4d88a8', 0.05], [0.78, '#4d88a8', 0], [1, '#3f7694', 0.3]])}${linear(s, [[0, '#3f7694', 0.36], [0.07, '#3f7694', 0], [0.93, '#3f7694', 0], [1, '#3f7694', 0.36]], 'x1="0" y1="0" x2="1" y2="0"')}</defs>
<path d="${d}" fill="url(#${p})"/><path d="${d}" fill="url(#${g})"/><path d="${d}" fill="url(#${s})"/>`,
    box: { x: -w / 2, y: -h, w, h: h + 20 },
    unit: 100,
  };
}

/** かごのふち。編んだ籐のように見せる。 */
export function rimArt(shape: BoardShape, top: number): Art {
  const thick = RIM * 100;
  const path = rimPath(shape, top, RIM / 2);
  const line = (color: string, width: number, extra = ''): string => `<path d="${path}" fill="none" stroke="${color}" stroke-width="${round(width)}" stroke-linejoin="round" ${extra}/>`;
  const pad = thick + 14;
  return {
    body: `${line(INK, thick + 13)}${line('#d99b55', thick)}${line('#f0bd7c', thick * 0.52, `transform="translate(0 -${round(thick * 0.1)})"`)}${line('#a9682f', thick * 0.94, 'stroke-dasharray="7 27"')}${line('#ffdca6', thick * 0.2, 'stroke-dasharray="15 19" stroke-dashoffset="-10" stroke-linecap="round" opacity="0.85"')}`,
    box: { x: -shape.width * 50 - pad, y: -top * 100, w: shape.width * 100 + pad * 2, h: top * 100 + pad },
    unit: 100,
  };
}

/** フィーバーのときに回る、光のすじ。 */
export function raysArt(): Art {
  const id = uid('r');
  const rays = Array.from({ length: 14 }, (_, i) => {
    const [a, b] = [(i / 14) * Math.PI * 2, ((i + 0.5) / 14) * Math.PI * 2];
    return `<path d="M0 0L${round(Math.cos(a) * 800)} ${round(Math.sin(a) * 800)}L${round(Math.cos(b) * 800)} ${round(Math.sin(b) * 800)}Z"/>`;
  }).join('');
  return { body: `<defs>${radial(id, [[0, '#fff', 0.95], [0.7, '#fff', 0.5], [1, '#fff', 0]])}<mask id="${id}m"><circle r="800" fill="url(#${id})"/></mask></defs><g fill="#fff" mask="url(#${id}m)">${rays}</g>`, box: { x: -800, y: -800, w: 1600, h: 1600 }, unit: 100 };
}

/** 棚に並ぶ、焼きたてのパン。種類は 0〜3。 */
function loaf(kind: number, x: number, y: number): string {
  const at = (body: string): string => `<g transform="translate(${x} ${y})">${body}</g>`;
  const stroke = `stroke="${INK}" stroke-width="7" stroke-linejoin="round"`;
  switch (kind) {
    case 0:
      // 食パン
      return at(`<path d="M-52 0V-46C-72 -56 -66 -88 -38 -88H38C66 -88 72 -56 52 -46V0Z" fill="#f3b86a" ${stroke}/><path d="M-38 -8V-44C-54 -52 -48 -74 -30 -74H30C48 -74 54 -52 38 -44V-8Z" fill="#ffe9bf"/>`);
    case 1:
      // バゲットのかご
      return at(`<g ${stroke}><path d="M-34 -36L-52 -128Q-44 -142 -32 -130L-12 -36Z" fill="#e8a552"/><path d="M-8 -36V-142Q4 -154 14 -142L16 -36Z" fill="#f0b566"/><path d="M14 -36L36 -124Q50 -132 54 -118L38 -36Z" fill="#e8a552"/></g><path d="M-38 -100l16 -6M-34 -78l16 -6M-4 -118l16 -6M-4 -92l18 -6M36 -96l14 -2" stroke="#fff0cc" stroke-width="6" stroke-linecap="round"/><path d="M-56 -52H58L48 0H-46Z" fill="#c98544" ${stroke}/><path d="M-48 -34H50M-46 -18H46" stroke="#8f5527" stroke-width="6" stroke-dasharray="13 9"/>`);
    case 2:
      // まるいパンの山
      return at(`<g ${stroke}><path d="M-70 0C-76 -36 -8 -40 -6 0Z" fill="#eaa351"/><path d="M4 0C2 -40 72 -38 70 0Z" fill="#eaa351"/><path d="M-36 -26C-36 -64 34 -64 34 -26C18 -18 -20 -18 -36 -26Z" fill="#f5ba6b"/></g><path d="M-18 -46q14 -8 26 -2M-54 -18q8 -8 18 -6M20 -20q10 -6 18 -4" stroke="#fff1d2" stroke-width="6" stroke-linecap="round" fill="none"/>`);
    default:
      // クロワッサン
      return at(`<path d="M-70 -4C-72 -40 -38 -62 0 -62C38 -62 72 -40 70 -4C56 4 44 -10 34 -18C16 -28 -16 -28 -34 -18C-44 -10 -56 4 -70 -4Z" fill="#f0ab57" ${stroke}/><path d="M-44 -48L-34 -18M-16 -60L-12 -25M16 -60L12 -25M44 -48L34 -18" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`);
  }
}

/** パンの並んだ棚。 */
export function shelfArt(seed: number): Art {
  const order = [[0, 2, 1, 3], [3, 1, 0, 2], [2, 0, 3, 1]][seed % 3]!;
  const id = uid('w');
  return {
    body: `<defs>${linear(id, [[0, '#e8b271'], [1, '#c98a48']])}</defs>${order.map((kind, i) => loaf(kind, -240 + i * 160, 0)).join('')}<path d="M-330 0H330V26H-330Z" fill="url(#${id})" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M-270 26C-270 62 -238 66 -232 26M270 26C270 62 238 66 232 26" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>`,
    box: { x: -342, y: -160, w: 684, h: 230 },
    unit: 100,
  };
}

/** 屋根のひらひら 1 枚ぶん。横に並べて使う。 */
export function awningArt(tone: 'red' | 'white'): Art {
  const [g, fill, shade] = [uid('a'), tone === 'red' ? '#ff7f86' : '#fffaf0', tone === 'red' ? '#e85c68' : '#f3e2c8'];
  const d = 'M-60 -160H60V-20C60 34 -60 34 -60 -20Z';
  return { body: `<defs>${linear(g, [[0, shade], [0.35, fill], [1, fill]])}</defs><path d="${d}" fill="url(#${g})" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M-60 -28H60" stroke="${shade}" stroke-width="7"/>`, box: { x: -64, y: -160, w: 128, h: 186 }, unit: 100 };
}

/** 窓。外は、朝の町なみ。 */
export function windowArt(): Art {
  const [g, c] = [uid('g'), uid('c')];
  const frame = 'M-150 150V-60C-150 -190 150 -190 150 -60V150Z';
  return {
    body: `<defs>${linear(g, [[0, '#8fd4f5'], [1, '#e8f8ff']])}<clipPath id="${c}"><path d="${frame}"/></clipPath></defs><path d="${frame}" fill="url(#${g})"/><g clip-path="url(#${c})"><circle cx="78" cy="-78" r="34" fill="#fff3b0"/><g fill="#fff" opacity="0.92"><ellipse cx="-70" cy="-58" rx="46" ry="16"/><ellipse cx="-48" cy="-72" rx="24" ry="18"/><ellipse cx="40" cy="-14" rx="40" ry="13"/></g><path d="M-160 96Q-90 40 -10 84T160 70V160H-160Z" fill="#a9dc84"/><g stroke="${INK}" stroke-width="5" stroke-linejoin="round"><path d="M-104 100V58L-76 34L-48 58V100Z" fill="#fff1d6"/><path d="M-112 60L-76 28L-40 60Z" fill="#ff8f8f"/><path d="M44 104V66L68 46L92 66V104Z" fill="#fff1d6"/><path d="M36 68L68 40L100 68Z" fill="#7fc4e8"/></g></g>
<path d="M0 -158V150M-150 14H150" stroke="#fffaf0" stroke-width="16"/><path d="${frame}" fill="none" stroke="${INK}" stroke-width="30" stroke-linejoin="round"/><path d="${frame}" fill="none" stroke="#f0c48a" stroke-width="16" stroke-linejoin="round"/><path d="M-176 158H176V184H-176Z" fill="#f0c48a" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>`,
    box: { x: -186, y: -178, w: 372, h: 370 },
    unit: 100,
  };
}

/** 天井から下がるランプ。 */
export function lampArt(): Art {
  const id = uid('l');
  return { body: `<defs>${radial(id, [[0, '#fff6c8', 0.95], [1, '#fff0a8', 0]])}</defs><circle cy="28" r="110" fill="url(#${id})"/><path d="M0 -150V-46" stroke="${INK}" stroke-width="8"/><path d="M-20 -48H20L56 18H-56Z" fill="#ff9c8a" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M-20 18A20 20 0 0 0 20 18Z" fill="#fff6c8" stroke="${INK}" stroke-width="7"/><path d="M-22 -28L-38 4" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="0.6"/>`, box: { x: -112, y: -150, w: 224, h: 290 }, unit: 100 };
}
