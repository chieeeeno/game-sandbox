/** パン屋さんの中の絵。かご・棚・屋根・窓。形はここで描き、模様ごとの色と飾りは looks.ts から受け取る。盤面の 1 単位を 100 目盛りとして描く。 */
import { outline } from '../game/board';
import type { BoardShape } from '../game/board';
import type { ThemeId } from '../meta/themes';
import { LOOKS } from './looks';
import type { Look } from './looks';
import { INK, linear, radial, round, uid } from './svg';
import type { Art } from './svg';

/** かごのふちの太さ。 */
export const RIM = 0.34;

/** かごの線を、SVG の道にする。 */
function rimPath(shape: BoardShape, top: number, grow = 0): string {
  return `M${outline(shape, top).map((p) => `${round((p.x + Math.sign(p.x) * grow) * 100)} ${round(-(p.y - (p.y < 1.3 ? grow : 0)) * 100)}`).join('L')}`;
}

/** かごの内側に敷いた、ななめチェックの布。 */
export function clothArt(shape: BoardShape, top: number, { cloth: [base, check, shade], motif }: Look = LOOKS.asa): Art {
  const [g, p, s] = [uid('g'), uid('p'), uid('s')];
  const d = `${rimPath(shape, top)}Z`;
  const [w, h] = [shape.width * 100, top * 100];
  return {
    body: `<defs><pattern id="${p}" width="88" height="88" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="88" height="88" fill="${base}"/><rect width="44" height="88" fill="${check}" opacity="0.5"/><rect width="88" height="44" fill="${check}" opacity="0.5"/>${motif}</pattern>
${linear(g, [[0, shade, 0.38], [0.22, shade, 0.05], [0.78, shade, 0], [1, shade, 0.3]])}${linear(s, [[0, shade, 0.36], [0.07, shade, 0], [0.93, shade, 0], [1, shade, 0.36]], 'x1="0" y1="0" x2="1" y2="0"')}</defs>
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

/** パンの並んだ棚。模様があれば、パンの間に季節の物を置く。縦長の画面では半分しか見えないので、どちらの半分にも 1 つずつ入れる。 */
export function shelfArt(seed: number, { goods }: Look = LOOKS.asa): Art {
  const order = [[0, 2, 1, 3], [3, 1, 0, 2], [2, 0, 3, 1]][seed % 3]!;
  const id = uid('w');
  const item = (kind: number, i: number): string => {
    const x = -240 + i * 160;
    return goods && (i + seed) % 2 === 1 ? `<g transform="translate(${x} 0)">${goods[i < 2 ? 0 : 1]}</g>` : loaf(kind, x, 0);
  };
  return {
    body: `<defs>${linear(id, [[0, '#e8b271'], [1, '#c98a48']])}</defs>${order.map(item).join('')}<path d="M-330 0H330V26H-330Z" fill="url(#${id})" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M-270 26C-270 62 -238 66 -232 26M270 26C270 62 238 66 232 26" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>`,
    box: { x: -342, y: -160, w: 684, h: 230 },
    unit: 100,
  };
}

/** 屋根のひらひら 1 枚ぶん。2 色を交互に、横に並べて使う。 */
export function awningArt(tone: 0 | 1, { roof }: Look = LOOKS.asa): Art {
  const g = uid('a');
  const [fill, shade] = roof[tone];
  const d = 'M-60 -160H60V-20C60 34 -60 34 -60 -20Z';
  return { body: `<defs>${linear(g, [[0, shade], [0.35, fill], [1, fill]])}</defs><path d="${d}" fill="url(#${g})" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M-60 -28H60" stroke="${shade}" stroke-width="7"/>`, box: { x: -64, y: -160, w: 128, h: 186 }, unit: 100 };
}

/** ひらひらの間に下げる、小さな飾り。上の端が原点。 */
export function charmArt(body: string): Art {
  return { body, box: { x: -44, y: -16, w: 88, h: 84 }, unit: 100 };
}

/** 窓。 */
export function windowArt({ sky, view }: Look = LOOKS.asa): Art {
  const [g, c] = [uid('g'), uid('c')];
  const frame = 'M-150 150V-60C-150 -190 150 -190 150 -60V150Z';
  return {
    body: `<defs>${linear(g, [[0, sky[0]], [1, sky[1]]])}<clipPath id="${c}"><path d="${frame}"/></clipPath></defs><path d="${frame}" fill="url(#${g})"/><g clip-path="url(#${c})">${view}</g>
<path d="M0 -158V150M-150 14H150" stroke="#fffaf0" stroke-width="16"/><path d="${frame}" fill="none" stroke="${INK}" stroke-width="30" stroke-linejoin="round"/><path d="${frame}" fill="none" stroke="#f0c48a" stroke-width="16" stroke-linejoin="round"/><path d="M-176 158H176V184H-176Z" fill="#f0c48a" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>`,
    box: { x: -186, y: -178, w: 372, h: 370 },
    unit: 100,
  };
}

/** 天井から下がるランプ。 */
export function lampArt({ lamp }: Look = LOOKS.asa): Art {
  const id = uid('l');
  return { body: `<defs>${radial(id, [[0, '#fff6c8', 0.95], [1, '#fff0a8', 0]])}</defs><circle cy="28" r="110" fill="url(#${id})"/><path d="M0 -150V-46" stroke="${INK}" stroke-width="8"/><path d="M-20 -48H20L56 18H-56Z" fill="${lamp}" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M-20 18A20 20 0 0 0 20 18Z" fill="#fff6c8" stroke="${INK}" stroke-width="7"/><path d="M-22 -28L-38 4" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="0.6"/>`, box: { x: -112, y: -150, w: 224, h: 290 }, unit: 100 };
}

const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

/** 模様の見本。壁・窓・屋根・カウンターと、かごの布を 1 枚にまとめる。 */
export function themeArt(id: ThemeId): Art {
  const look = LOOKS[id];
  const { wall, counter, goods, charms } = look;
  const [frame, cloth] = [uid('f'), uid('p')];
  const put = (x: number, y: number, size: number, body: string): string => `<g transform="translate(${x} ${y}) scale(${size})">${body}</g>`;
  const stripes = [-140, -92, -44, 4, 52, 100].map((x) => `<rect x="${x}" y="-100" width="24" height="200"/>`).join('');
  const flaps = [0, 1, 2, 3, 4, 5, 6].map((i) => put(-150 + i * 50, -72, 0.42, awningArt((i % 2) as 0 | 1, look).body)).join('');
  const hung = charms ? [0, 1, 2, 3, 4, 5].map((i) => put(-125 + i * 50, -80, 0.62, charms[i % 2]!)).join('') : '';
  const [left, right] = goods ?? [loaf(1, 0, 0), loaf(0, 0, 0)];
  return {
    body: `<defs><clipPath id="${frame}"><rect x="-150" y="-100" width="300" height="200" rx="26"/></clipPath><pattern id="${cloth}" width="88" height="88" patternUnits="userSpaceOnUse" patternTransform="rotate(45) scale(0.42)"><rect width="88" height="88" fill="${look.cloth[0]}"/><rect width="44" height="88" fill="${look.cloth[1]}" opacity="0.5"/><rect width="88" height="44" fill="${look.cloth[1]}" opacity="0.5"/>${look.motif}</pattern></defs>
<g clip-path="url(#${frame})"><rect x="-150" y="-100" width="300" height="200" fill="${hex(wall[0])}"/><g fill="${hex(wall[1])}" opacity="0.6">${stripes}</g>${put(0, 2, 0.42, windowArt(look).body)}
<rect x="-150" y="58" width="300" height="50" fill="${hex(counter[1])}"/><rect x="-150" y="58" width="300" height="13" fill="${hex(counter[0])}"/><path d="M-150 58H150" stroke="${INK}" stroke-width="5"/>${put(-99, 66, 0.68, left)}${put(99, 66, 0.68, right)}
<path d="M-58 64H58L46 92Q34 84 23 92Q11 100 0 92Q-11 84 -23 92Q-34 100 -46 92Z" fill="url(#${cloth})" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>${flaps}${hung}</g>`,
    box: { x: -150, y: -100, w: 300, h: 200 },
    unit: 100,
  };
}
