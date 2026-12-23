/** パチンコ・花火玉・鐘・太鼓と、世界ごとの仕掛けの絵。 */
import { JET } from '../game/damage';
import { TORII_REACH } from '../game/air';
import { BALLOON_RADIUS, BELL, DRUM, FIREWORK_RADIUS, GEYSER, THUNDER_RADIUS } from '../game/stages/builder';
import { FACE_INK } from './faceParts';
import { centered, INK, linear, radial, round, uid } from './svg';
import type { Art } from './svg';

const UNIT = 100;

/** 花火玉。 */
export function fireworkArt(): Art {
  const r = FIREWORK_RADIUS * UNIT - 3;
  const id = uid('f');
  const body = `<defs>${radial(`${id}s`, [[0, '#fff', 0.5], [0.4, '#fff', 0], [1, '#2a1a4a', 0.5]], 'cx="0.35" cy="0.3" r="0.8"')}<clipPath id="${id}c"><circle r="${r}"/></clipPath></defs>
<path d="M4 ${-r + 2}q-4 -14 6 -20" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M4 ${-r + 2}q-4 -14 6 -20" fill="none" stroke="#f3dcb0" stroke-width="3" stroke-linecap="round"/>
<circle r="${r}" fill="#5a4a9c"/>
<g clip-path="url(#${id}c)"><rect x="${-r}" y="-13" width="${r * 2}" height="26" fill="#ff6f91"/><rect x="${-r}" y="-13" width="${r * 2}" height="4" fill="#ffd166"/><rect x="${-r}" y="9" width="${r * 2}" height="4" fill="#ffd166"/>
<g fill="#ffd166"><circle cx="-22" cy="-24" r="3"/><circle cx="0" cy="-29" r="3"/><circle cx="22" cy="-24" r="3"/><circle cx="-22" cy="24" r="3"/><circle cx="0" cy="29" r="3"/><circle cx="22" cy="24" r="3"/></g></g>
<path d="M0 -9l2.7 5.7 6.2.8-4.5 4.3 1.1 6.2L0 4l-5.5 3 1.1-6.2-4.5-4.3 6.2-.8z" fill="#fff8e1"/>
<circle r="${r}" fill="url(#${id}s)"/><circle r="${r}" fill="none" stroke="${INK}" stroke-width="6"/>`;
  return { body, box: { x: -r - 8, y: -r - 30, w: r * 2 + 16, h: r * 2 + 38 }, unit: UNIT };
}

/** 風船の色。明るい所、地の色、暗い所。 */
export const BALLOON_COLORS = [
  { light: '#ffc3d0', base: '#ff7f9c', dark: '#dd5577', number: 0xff7f9c },
  { light: '#fff0ae', base: '#ffce45', dark: '#e2a126', number: 0xffce45 },
  { light: '#c4efff', base: '#66c9f2', dark: '#3a9dcc', number: 0x66c9f2 },
  { light: '#dcf7bd', base: '#97d96a', dark: '#66ae40', number: 0x97d96a },
] as const;

/** お祭りの風船。水玉としま模様が入っている。 */
export function balloonArt(hue: number): Art {
  const { light, base, dark } = BALLOON_COLORS[hue % BALLOON_COLORS.length]!;
  const r = BALLOON_RADIUS * UNIT;
  const id = uid('w');
  const shape = `M0 ${r - 6}C${-r * 0.5} ${r - 8} ${-r + 3} ${r * 0.34} ${-r + 3} ${-r * 0.12}C${-r + 3} ${-r * 0.66} ${-r * 0.56} ${-r + 3} 0 ${-r + 3}C${r * 0.56} ${-r + 3} ${r - 3} ${-r * 0.66} ${r - 3} ${-r * 0.12}C${r - 3} ${r * 0.34} ${r * 0.5} ${r - 8} 0 ${r - 6}Z`;
  const body = `<defs>${radial(`${id}g`, [[0, light], [0.55, base], [1, dark]], 'cx="0.36" cy="0.28" r="0.85"')}<clipPath id="${id}c"><path d="${shape}"/></clipPath></defs>
<path d="M-9 ${r + 5}L0 ${r - 9}L9 ${r + 5}Z" fill="${dark}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="${shape}" fill="url(#${id}g)"/>
<g clip-path="url(#${id}c)" fill="none" stroke="#fff" stroke-linecap="round"><path d="M${-r} ${r * 0.1}Q0 ${r * 0.44} ${r} ${r * 0.1}" stroke-width="6" opacity="0.8"/><path d="M${-r} ${r * 0.36}Q0 ${r * 0.72} ${r} ${r * 0.36}" stroke-width="3.500" opacity="0.7"/></g><g fill="#fff" opacity="0.85"><circle cx="16" cy="-16" r="4.500"/><circle cx="33" cy="-4" r="3.500"/><circle cx="2" cy="-4" r="3.500"/></g>
<path d="M${-r * 0.58} ${-r * 0.3}Q${-r * 0.5} ${-r * 0.62} ${-r * 0.2} ${-r * 0.74}" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity="0.9"/><path d="${shape}" fill="none" stroke="${INK}" stroke-width="6"/>`;
  return { body, box: { x: -r - 4, y: -r - 4, w: r * 2 + 8, h: r * 2 + 16 }, unit: UNIT };
}

/** お寺の鐘。 */
export function bellArt(): Art {
  const w = BELL.w * UNIT;
  const h = BELL.h * UNIT;
  const id = uid('k');
  const shape = `M${-w * 0.22} ${-h / 2 + 4}Q0 ${-h / 2 - 5} ${w * 0.22} ${-h / 2 + 4}C${w * 0.42} ${-h * 0.34} ${w * 0.4} ${h * 0.1} ${w / 2 - 3} ${h / 2 - 12}Q${w / 2} ${h / 2 - 3} ${w / 2 - 10} ${h / 2 - 3}H${-w / 2 + 10}Q${-w / 2} ${h / 2 - 3} ${-w / 2 + 3} ${h / 2 - 12}C${-w * 0.4} ${h * 0.1} ${-w * 0.42} ${-h * 0.34} ${-w * 0.22} ${-h / 2 + 4}Z`;
  const bosses = [-30, -10, 10, 30].flatMap((x) => [-44, -28].map((y) => `<circle cx="${x * (y < -40 ? 0.86 : 1)}" cy="${y}" r="4.6"/>`)).join('');
  const body = `<defs>${linear(`${id}g`, [[0, '#4f8a74'], [0.3, '#8fc7ab'], [0.6, '#5f9d85'], [1, '#3d7362']], 'x1="0" y1="0" x2="1" y2="0"')}<clipPath id="${id}c"><path d="${shape}"/></clipPath></defs>
<path d="M-13 ${-h / 2 + 6}v-10a13 13 0 0 1 26 0v10" fill="none" stroke="#2f5648" stroke-width="13"/><path d="M-13 ${-h / 2 + 6}v-10a13 13 0 0 1 26 0v10" fill="none" stroke="#7fb89f" stroke-width="5"/>
<path d="${shape}" fill="url(#${id}g)"/>
<g clip-path="url(#${id}c)"><g fill="#a9d9c2" stroke="#3d7362" stroke-width="2">${bosses}</g>
<g fill="none" stroke="#3d7362" stroke-width="4"><path d="M${-w / 2} -14H${w / 2}M${-w / 2} -6H${w / 2}"/><path d="M0 -6V${h / 2 - 26}"/><path d="M${-w / 2} ${h / 2 - 26}H${w / 2}"/></g>
<rect x="${-w / 2}" y="${h / 2 - 18}" width="${w}" height="20" fill="#3d7362" opacity="0.35"/>
<circle cx="0" cy="20" r="14" fill="#a9d9c2" stroke="#3d7362" stroke-width="4"/><path d="M0 11v18M-9 20h18M-6.4 13.6l12.8 12.8M6.4 13.6L-6.4 26.4" stroke="#3d7362" stroke-width="2.5"/></g>
<path d="${shape}" fill="none" stroke="#2f5648" stroke-width="6"/>`;
  return { body, box: { x: -w / 2 - 6, y: -h / 2 - 28, w: w + 12, h: h + 34 }, unit: UNIT };
}

/** 太鼓。皮の面が上と下を向いている。 */
export function drumArt(): Art {
  const w = DRUM.w * UNIT;
  const h = DRUM.h * UNIT;
  const id = uid('d');
  const barrel = `M${-w * 0.43} ${-h / 2 + 8}Q${-w * 0.56} 0 ${-w * 0.43} ${h / 2 - 8}H${w * 0.43}Q${w * 0.56} 0 ${w * 0.43} ${-h / 2 + 8}Z`;
  const studs = Array.from({ length: 11 }, (_, i) => -w * 0.4 + (w * 0.8 * i) / 10);
  const row = (y: number): string => studs.map((x) => `<circle cx="${x}" cy="${y}" r="4.4"/>`).join('');
  const skin = (y: number): string => `<rect x="${-w * 0.45}" y="${y}" width="${w * 0.9}" height="13" rx="6.5" fill="#fff3d9" stroke="${INK}" stroke-width="6"/>`;
  const body = `<defs>${linear(`${id}g`, [[0, '#9c2f2a'], [0.35, '#e4574a'], [0.7, '#c9413a'], [1, '#8d2723']], 'x1="0" y1="0" x2="1" y2="0"')}</defs>
<path d="${barrel}" fill="url(#${id}g)" stroke="${INK}" stroke-width="6"/>
<g fill="#ffd166" stroke="${INK}" stroke-width="2">${row(-h / 2 + 23)}${row(h / 2 - 23)}</g>
<circle r="19" fill="#ffd166" stroke="${INK}" stroke-width="4"/><g fill="#c9413a"><path id="${id}t" d="M0 -13a8 8 0 1 1 -7 11q6 1 7 -11z"/><path d="M0 -13a8 8 0 1 1 -7 11q6 1 7 -11z" transform="rotate(120)"/><path d="M0 -13a8 8 0 1 1 -7 11q6 1 7 -11z" transform="rotate(240)"/></g>
${skin(-h / 2 + 2)}${skin(h / 2 - 15)}`;
  return { body, box: centered(w, h, 6), unit: UNIT };
}

/** 小道具の小さな顔。にっこりか、うとうと。 */
function tinyFace(y: number, gap: number, mood: 'smile' | 'sleepy', size = 1): string {
  const eye = (x: number): string => (mood === 'smile'
    ? `<ellipse cx="${x}" cy="${y}" rx="${5.5 * size}" ry="${7 * size}" fill="${FACE_INK}"/><circle cx="${x - 1.6 * size}" cy="${y - 2.4 * size}" r="${2 * size}" fill="#fff"/>`
    : `<path d="M${x - 7 * size} ${y}q${7 * size} ${6 * size} ${14 * size} 0" fill="none" stroke="${FACE_INK}" stroke-width="${4 * size}" stroke-linecap="round"/>`);
  return `${eye(-gap)}${eye(gap)}<path d="M${-6 * size} ${y + 9 * size}q${3 * size} ${4.5 * size} ${6 * size} 0q${3 * size} ${4.5 * size} ${6 * size} 0" fill="none" stroke="${FACE_INK}" stroke-width="${3.4 * size}" stroke-linecap="round"/><g fill="#ff7f9c" opacity="0.6"><ellipse cx="${-gap - 11 * size}" cy="${y + 9 * size}" rx="${7 * size}" ry="${4.5 * size}"/><ellipse cx="${gap + 11 * size}" cy="${y + 9 * size}" rx="${7 * size}" ry="${4.5 * size}"/></g>`;
}

/** 大きなきのこの笠。上に乗るとはずむ。 */
export function kinokoArt(): Art {
  const [w, h] = [DRUM.w * UNIT, DRUM.h * UNIT];
  const id = uid('k');
  const cap = `M${-w / 2 + 3} ${h * 0.24}C${-w / 2 - 2} ${-h * 0.34} ${-w * 0.24} ${-h / 2 + 3} 0 ${-h / 2 + 3}C${w * 0.24} ${-h / 2 + 3} ${w / 2 + 2} ${-h * 0.34} ${w / 2 - 3} ${h * 0.24}Q${w * 0.34} ${h * 0.4} 0 ${h * 0.4}Q${-w * 0.34} ${h * 0.4} ${-w / 2 + 3} ${h * 0.24}Z`;
  const dot = (x: number, y: number, rx: number, ry: number): string => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff6e4"/>`;
  const body = `<defs>${radial(`${id}g`, [[0, '#ff9a7a'], [0.5, '#ee5a45'], [1, '#c23a35']], 'cx="0.4" cy="0.16" r="0.95"')}<clipPath id="${id}c"><path d="${cap}"/></clipPath></defs>
<path d="M${-w * 0.38} ${h * 0.22}Q0 ${h * 0.62} ${w * 0.38} ${h * 0.22}Z" fill="#ffe9c9" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M-40 ${h * 0.32}l5 13M-20 ${h * 0.35}l3 12M0 ${h * 0.36}v12M20 ${h * 0.35}l-3 12M40 ${h * 0.32}l-5 13" stroke="#d9b98d" stroke-width="4" stroke-linecap="round"/>
<path d="${cap}" fill="url(#${id}g)"/><g clip-path="url(#${id}c)">${dot(-58, -8, 17, 13)}${dot(-24, -34, 13, 9)}${dot(30, -30, 18, 12)}${dot(68, -2, 14, 13)}${dot(-86, 18, 9, 9)}</g>${tinyFace(4, 20, 'smile', 1.05)}
<path d="M-62 -26Q-46 -40 -28 -43" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="0.7"/><path d="${cap}" fill="none" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`;
  return { body, box: centered(w, h, 8), unit: UNIT };
}

/** きのこの柄。height はメートル。原点は根元の地面。 */
export function stemArt(height: number): Art {
  const h = height * UNIT;
  const id = uid('k');
  const shape = `M-24 ${-h}C-20 ${-h * 0.5} -30 ${-h * 0.2} -40 -4Q0 12 40 -4C30 ${-h * 0.2} 20 ${-h * 0.5} 24 ${-h}Z`;
  const body = `<defs>${linear(id, [[0, '#f0d9b5'], [0.35, '#fffaf0'], [1, '#e2c598']], 'x1="0" y1="0" x2="1" y2="0"')}</defs><path d="${shape}" fill="url(#${id})" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M-10 ${round(-h * 0.36)}q-3 ${round(h * 0.14)} -8 ${round(h * 0.22)}M12 ${round(-h * 0.5)}q1 ${round(h * 0.16)} 6 ${round(h * 0.28)}" fill="none" stroke="#d9bd92" stroke-width="4" stroke-linecap="round"/>`;
  return { body, box: { x: -48, y: -h - 6, w: 96, h: h + 18 }, unit: UNIT };
}

/** ふわふわただようくらげ。頭がはずむ。 */
export function kurageArt(): Art {
  const [w, h] = [DRUM.w * UNIT, DRUM.h * UNIT];
  const id = uid('q');
  const dome = `M${-w / 2 + 4} ${h * 0.3}C${-w / 2} ${-h * 0.36} ${-w * 0.26} ${-h / 2 + 3} 0 ${-h / 2 + 3}C${w * 0.26} ${-h / 2 + 3} ${w / 2} ${-h * 0.36} ${w / 2 - 4} ${h * 0.3}q-15 17 -30 0q-15 17 -30 0q-15 17 -31 0q-15 17 -31 0q-15 17 -30 0q-15 17 -30 0Z`;
  const leg = (x: number, length: number, color: string, width: number): string => `<path d="M${x} ${h * 0.34}q-13 ${length * 0.25} 0 ${length * 0.5}t0 ${length * 0.5}" stroke="${color}" stroke-width="${width}"/>`;
  const legs = `<g fill="none" stroke-linecap="round">${[-60, -34, 34, 60].map((x, i) => leg(x, 62 + (i % 2) * 14, INK, 14) + leg(x, 62 + (i % 2) * 14, '#ffc7dd', 6)).join('')}${[-14, 14].map((x) => leg(x, 84, INK, 21) + leg(x, 84, '#ffa9cb', 12)).join('')}</g>`;
  const body = `<defs>${radial(`${id}g`, [[0, '#fff2fa'], [0.45, '#ffc4de'], [1, '#e988bb']], 'cx="0.38" cy="0.2" r="0.95"')}</defs>${legs}<path d="${dome}" fill="url(#${id}g)" fill-opacity="0.94"/>
<g fill="#fff" opacity="0.75"><circle cx="-46" cy="-14" r="7"/><circle cx="-30" cy="-30" r="4.500"/><circle cx="50" cy="-10" r="5"/></g><path d="M-66 -4Q-58 -32 -30 -41" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity="0.8"/>${tinyFace(2, 22, 'smile', 1.1)}<path d="${dome}" fill="none" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`;
  return { body, box: { x: -w / 2 - 8, y: -h / 2 - 8, w: w + 16, h: h + 92 }, unit: UNIT };
}

/** ワープの鳥居の色。渦の色と、鳥居の提灯の色。 */
export const TORII_COLORS = [
  { base: '#8b6cf0', number: 0xb49bff },
  { base: '#2fb8a6', number: 0x7ff0dc },
] as const;

/** 赤い鳥居。まんなかに渦を重ねる。原点は、くぐる所のまんなか。 */
export function toriiArt(pair: number): Art {
  const reach = TORII_REACH * UNIT;
  const { base } = TORII_COLORS[pair % TORII_COLORS.length]!;
  const id = uid('t');
  const red = `url(#${id})`;
  const post = (x: number): string => `<path d="M${x - 9} ${reach + 14}L${x - 7} ${-reach + 6}H${x + 7}L${x + 9} ${reach + 14}Z" fill="${red}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><rect x="${x - 13}" y="${reach - 2}" width="26" height="20" rx="5" fill="#4b3a48" stroke="${INK}" stroke-width="5"/>`;
  const charm = (x: number): string => `<path d="M${x} ${-reach + 42}l-7 9h8l-7 10h8l-7 10" fill="none" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M${x} ${-reach + 42}l-7 9h8l-7 10h8l-7 10" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>`;
  const body = `<defs>${linear(id, [[0, '#ff8468'], [1, '#d63f36']])}</defs>${post(-58)}${post(58)}
<rect x="-76" y="${-reach + 22}" width="152" height="15" rx="4" fill="${red}" stroke="${INK}" stroke-width="6"/><rect x="-10" y="${-reach + 2}" width="20" height="30" rx="4" fill="${base}" stroke="${INK}" stroke-width="5"/>
<path d="M-96 ${-reach - 14}Q0 ${-reach + 10} 96 ${-reach - 14}L90 ${-reach + 5}Q0 ${-reach + 24} -90 ${-reach + 5}Z" fill="${red}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M-102 ${-reach - 24}Q0 ${-reach + 2} 102 ${-reach - 24}L97 ${-reach - 12}Q0 ${-reach + 13} -97 ${-reach - 12}Z" fill="#4b3a48" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
<path d="M-52 ${-reach + 42}Q0 ${-reach + 58} 52 ${-reach + 42}" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M-52 ${-reach + 42}Q0 ${-reach + 58} 52 ${-reach + 42}" fill="none" stroke="#f0d7a3" stroke-width="5" stroke-linecap="round"/>${charm(-26)}${charm(28)}`;
  return { body, box: { x: -108, y: -reach - 40, w: 216, h: reach * 2 + 64 }, unit: UNIT };
}

/** 鳥居の中の渦。白く描いておき、色をつけて回す。 */
export function swirlArt(): Art {
  const r = 92;
  const id = uid('z');
  const arm = 'M0 0C16 -26 52 -22 58 8C63 40 28 66 -6 60C-48 52 -70 12 -56 -28C-44 -64 -4 -84 34 -74';
  const body = `<defs>${radial(id, [[0, '#fff', 0.95], [0.5, '#fff', 0.55], [0.85, '#fff', 0.28], [1, '#fff', 0]])}</defs><circle r="${r}" fill="url(#${id})"/><g fill="none" stroke="#fff" stroke-linecap="round"><path d="${arm}" stroke-width="11" opacity="0.95"/><path d="${arm}" stroke-width="8" opacity="0.8" transform="rotate(180)"/></g>`;
  return { body, box: centered(r * 2, r * 2, 2), unit: UNIT };
}

/** 石で囲んだ、小さな温泉。 */
export function geyserArt(): Art {
  const [w, h] = [GEYSER.w * UNIT, GEYSER.h * UNIT];
  const id = uid('y');
  const rocks = [[-70, 6, 25, 22], [-38, 12, 24, 20], [-6, 14, 25, 19], [27, 12, 24, 20], [62, 6, 27, 22]].map(([x, y, rx, ry], i) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${['#b9b4c4', '#a7a1b5', '#c6c1cf'][i % 3]}" stroke="${INK}" stroke-width="6"/><path d="M${x! - rx! * 0.5} ${y! - ry! * 0.42}q${rx! * 0.4} -7 ${rx! * 0.8} -2" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.6"/>`).join('');
  const steam = (x: number): string => `<path d="M${x} -2q-6 -7 0 -13t0 -13"/>`;
  const body = `<defs>${linear(id, [[0, '#d8fbff'], [1, '#6fcfe8']])}</defs><rect x="${-w / 2 + 3}" y="${-h / 2 + 3}" width="${w - 6}" height="${h - 6}" rx="16" fill="#8c8499" stroke="${INK}" stroke-width="6"/><ellipse cy="${-h / 2 + 13}" rx="${w / 2 - 12}" ry="12" fill="url(#${id})" stroke="${INK}" stroke-width="5"/>
<path d="M-46 ${-h / 2 + 11}q12 -6 24 0M10 ${-h / 2 + 14}q14 -6 28 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>${rocks}
<g transform="translate(0 14)"><rect x="-21" y="-20" width="42" height="38" rx="9" fill="#fff6e2" stroke="${INK}" stroke-width="5"/><g fill="none" stroke="#e8505b" stroke-width="4.500" stroke-linecap="round" transform="translate(0 6) scale(0.72)"><path d="M-17 -2C-24 16 24 16 17 -2"/>${steam(-8)}${steam(0)}${steam(8)}</g></g>`;
  return { body, box: { x: -w / 2 - 14, y: -h / 2 - 6, w: w + 28, h: h + 14 }, unit: UNIT };
}

/** 噴き上がるお湯の柱。原点は噴き出し口で、上へのびる。 */
export function spoutArt(): Art {
  const h = JET.height * UNIT;
  const id = uid('v');
  const shape = `M-60 0C-52 ${-h * 0.3} -44 ${-h * 0.6} -50 ${-h * 0.86}Q-96 ${-h * 0.84} -92 ${-h * 0.92}Q-84 ${-h * 1.02} -34 ${-h * 0.99}Q0 ${-h * 1.06} 34 ${-h * 0.99}Q84 ${-h * 1.02} 92 ${-h * 0.92}Q96 ${-h * 0.84} 50 ${-h * 0.86}C44 ${-h * 0.6} 52 ${-h * 0.3} 60 0Z`;
  const streams = [-34, -12, 12, 34].map((x, i) => `<path d="M${x * 1.1} -10C${x} ${-h * 0.3} ${x * 0.9} ${-h * 0.6} ${x} ${-h * (0.82 + (i % 2) * 0.06)}"/>`).join('');
  const body = `<defs>${linear(id, [[0, '#ffffff', 0.95], [0.3, '#d9f8ff', 0.9], [1, '#8fdcf0', 0.85]])}</defs><path d="${shape}" fill="url(#${id})" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><g fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity="0.75" stroke-dasharray="70 26">${streams}</g>`;
  return { body, box: { x: -104, y: -h * 1.06, w: 208, h: h * 1.07 }, unit: UNIT };
}

/** 居眠りをしている、かみなり雲。 */
export function thunderArt(): Art {
  const r = THUNDER_RADIUS * UNIT;
  const id = uid('n');
  const puffs = [[-62, 10, 36], [-34, -22, 40], [12, -30, 44], [54, -8, 38], [66, 20, 28], [20, 22, 38], [-26, 24, 36]] as const;
  const circles = (grow: number, attributes: string): string => `<g ${attributes}>${puffs.map(([x, y, pr]) => `<circle cx="${x}" cy="${y}" r="${pr + grow}"/>`).join('')}</g>`;
  const drum = (x: number, y: number, a: number): string => `<g transform="translate(${x} ${y}) rotate(${a})"><circle r="17" fill="#e4574a" stroke="${INK}" stroke-width="5"/><circle r="11" fill="#fff3d9"/><path d="M0 -6a4 4 0 1 1 -3.500 5.500q3 .5 3.500 -5.500z" fill="#c9413a"/></g>`;
  const bolt = `<path d="M8 34L-12 66H4L-6 96L26 56H10L22 34Z" fill="#ffd83d" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`;
  const body = `<defs>${linear(id, [[0, '#a9a6d4'], [1, '#6c699f']])}</defs><path d="M-70 -36Q0 -112 72 -34" fill="none" stroke="${INK}" stroke-width="9"/><path d="M-70 -36Q0 -112 72 -34" fill="none" stroke="#f2c14e" stroke-width="4"/>${drum(-64, -44, -20)}${drum(-22, -72, 0)}${drum(26, -73, 0)}${drum(66, -42, 20)}
${bolt}${circles(4, `fill="${INK}"`)}${circles(-2, `fill="url(#${id})"`)}<g fill="#c7c5e8" opacity="0.9"><circle cx="-36" cy="-32" r="17"/><circle cx="10" cy="-42" r="20"/><circle cx="50" cy="-18" r="13"/></g>${tinyFace(2, 24, 'sleepy', 1.3)}<path d="M-38 -10l18 5M38 -10l-18 5" stroke="${FACE_INK}" stroke-width="5" stroke-linecap="round"/>`;
  return { body, box: { x: -r - 26, y: -r - 14, w: r * 2 + 52, h: r * 2 + 32 }, unit: UNIT };
}

/** 小さな星の色。 */
const PLANETS = [
  { light: '#fff6b8', base: '#ffdd5c', dark: '#eda92c', spot: '#f0bb3e', ring: '#ffb3c7' },
  { light: '#ffe1ee', base: '#ff9fc2', dark: '#db6a97', spot: '#ee82ab', ring: '#ffe08a' },
  { light: '#d9fbf0', base: '#86e0c8', dark: '#4dae99', spot: '#66c9b0', ring: '#c9b8ff' },
] as const;

/** 顔のついた、小さな星。輪をかけている。 */
export function planetArt(radius: number, variant: number): Art {
  const r = radius * UNIT;
  const { light, base, dark, spot, ring } = PLANETS[variant % PLANETS.length]!;
  const id = uid('o');
  const orbit = (half: 'back' | 'front', color: string, width: number): string => `<path d="M${-r * 1.42} 0A${r * 1.42} ${r * 0.34} 0 0 ${half === 'back' ? 1 : 0} ${r * 1.42} 0" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
  const crater = (x: number, y: number, k: number): string => `<ellipse cx="${round(x * r)}" cy="${round(y * r)}" rx="${round(k * r)}" ry="${round(k * r * 0.8)}" fill="${spot}"/>`;
  const body = `<defs>${radial(id, [[0, light], [0.5, base], [1, dark]], 'cx="0.36" cy="0.28" r="0.86"')}</defs><g transform="rotate(-16)">${orbit('back', INK, 20)}${orbit('back', ring, 10)}</g>
<circle r="${r - 3}" fill="url(#${id})" stroke="${INK}" stroke-width="6"/>${crater(-0.5, -0.5, 0.16)}${crater(0.56, -0.42, 0.12)}${crater(0.42, 0.62, 0.15)}${crater(-0.62, 0.36, 0.1)}<path d="M${round(-r * 0.68)} ${round(-r * 0.3)}Q${round(-r * 0.56)} ${round(-r * 0.62)} ${round(-r * 0.26)} ${round(-r * 0.74)}" fill="none" stroke="#fff" stroke-width="${round(r * 0.11)}" stroke-linecap="round" opacity="0.85"/>
<g transform="rotate(-16)">${orbit('front', INK, 20)}${orbit('front', ring, 10)}</g>${tinyFace(-r * 0.12, r * 0.27, 'smile', round(r / 78))}`;
  return { body, box: centered(r * 3, r * 2.2, 8), unit: UNIT };
}

/** 引力の届く所を示す、点線の輪。 */
export function orbitArt(reach: number): Art {
  const r = reach * UNIT;
  const count = Math.round((Math.PI * 2 * r) / 74);
  const dots = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return `<circle cx="${round(Math.cos(a) * r)}" cy="${round(Math.sin(a) * r)}" r="${i % 4 === 0 ? 8 : 5}"/>`;
  }).join('');
  const id = uid('r');
  return { body: `<defs>${radial(id, [[0, '#fff', 0.3], [0.6, '#fff', 0.12], [1, '#fff', 0.02]])}</defs><circle r="${r}" fill="url(#${id})"/><g fill="#fff" opacity="0.75">${dots}</g>`, box: centered(r * 2, r * 2, 10), unit: UNIT };
}

/** パチンコの大きさ。原点は根元の地面。 */
export const SLING_ART = {
  /** ゴムを結ぶ、手前と奥の枝の先。 */
  front: { x: -0.42, y: 2.78 },
  back: { x: 0.44, y: 2.9 },
} as const;

/** パチンコ。奥の枝と、手前の枝を別々に描く。間にもちうさとゴムが入る。 */
export function slingArt(part: 'front' | 'back'): Art {
  const id = uid('p');
  const branch = part === 'back' ? 'M-10 -120C2 -170 40 -200 44 -290' : 'M8 8C10 -60 6 -100 0 -130C-8 -172 -44 -200 -42 -278';
  const stroke = (color: string, width: number, extra = ''): string => `<path d="${branch}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  const tip = part === 'back' ? { x: 44, y: -284 } : { x: -42, y: -272 };
  const rings = part === 'front' ? '<g stroke="#a5683a" stroke-width="3" fill="none" stroke-linecap="round"><path d="M-2 -20q10 4 18 0"/><path d="M-4 -52q10 4 18 0"/><path d="M-6 -84q10 4 18 0"/></g><path d="M10 -96q16 -14 26 -6q-2 14 -24 12z" fill="#8bc66a" stroke="#4c7f3a" stroke-width="4"/>' : '';
  const body = `<defs>${linear(`${id}w`, [[0, '#d99b5f'], [0.5, '#e8b67a'], [1, '#b87642']], 'x1="0" y1="0" x2="1" y2="0"')}</defs>
${stroke(INK, 36)}${stroke(part === 'back' ? '#b87642' : '#d69a5e', 25)}${part === 'front' ? stroke('#efc48c', 7, 'transform="translate(-5 0)"') : ''}${rings}
<g transform="translate(${tip.x} ${tip.y}) rotate(${part === 'back' ? 6 : -4})"><rect x="-17" y="-8" width="34" height="20" rx="8" fill="#e8505b" stroke="${INK}" stroke-width="5"/><path d="M-11 -2h22" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g>`;
  return { body, box: { x: -75, y: -320, w: 150, h: 345 }, unit: UNIT };
}

/** 前に放した所の印。うさぎの耳がついた点線の輪。白く描いておき、重なったときに色をつける。 */
export function lastAimArt(): Art {
  const shape = 'M-26 -34C-34 -58 -30 -78 -20 -80C-10 -78 -8 -58 -9 -41M26 -34C34 -58 30 -78 20 -80C10 -78 8 -58 9 -41M0 -42A42 42 0 1 1 -0.1 -42Z';
  const line = (color: string, width: number, dash: string): string => `<path d="${shape}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="${dash}"/>`;
  return { body: `${line(INK, 9, '7 13')}${line('#fff', 5, '7 13')}`, box: { x: -52, y: -90, w: 104, h: 142 }, unit: UNIT };
}

/** お供えの台に積んだ、お月見のお団子。 */
export function dangoPileArt(): Art {
  const id = uid('g');
  const ball = (x: number, y: number): string => `<circle cx="${x}" cy="${y}" r="21" fill="url(#${id})" stroke="${INK}" stroke-width="5.5"/><path d="M${x - 11} ${y - 7}q4 -7 11 -7" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`;
  const rows = [[-54, -18, 18, 54], [-36, 0, 36], [-18, 18], [0]];
  const pile = rows.map((xs, i) => xs.map((x) => ball(x, -78 - i * 31)).join('')).join('');
  const body = `<defs>${radial(id, [[0, '#ffffff'], [0.6, '#fff6e6'], [1, '#f0d3ba']], 'cx="0.38" cy="0.3" r="0.85"')}</defs>
<path d="M-50 -46H50L58 0H-58Z" fill="#e0a562" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><circle cy="-22" r="11" fill="${INK}"/><rect x="-86" y="-62" width="172" height="20" rx="6" fill="#f3c78a" stroke="${INK}" stroke-width="6"/>${pile}`;
  return { body, box: { x: -94, y: -200, w: 188, h: 206 }, unit: UNIT };
}
