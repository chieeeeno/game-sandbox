/** 地面・石垣・坂・棚の絵。世界ごとに草や雪の色が変わる。 */
import { createRandom, range } from '../core/random';
import type { Random } from '../core/random';
import type { Terrain, WorldId } from '../game/stages/types';
import { linear, round, roundedPath, uid } from './svg';
import type { Art } from './svg';

const UNIT = 100;

/** 地面の色。 */
interface Soil {
  /** 上に積もる草や雪。 */
  readonly cap: string;
  readonly capLight: string;
  readonly capInk: string;
  /** 土。 */
  readonly soil: string;
  readonly soilDark: string;
  readonly pebble: string;
  /** 石垣。 */
  readonly rock: readonly string[];
  readonly rockInk: string;
}

const SOILS: Readonly<Record<WorldId, Soil>> = {
  1: { cap: '#93d160', capLight: '#c0ec8b', capInk: '#5c9a3c', soil: '#d8a877', soilDark: '#b98355', pebble: '#c4925f', rock: ['#c9c3bd', '#bcb5b0', '#d6d0c8'], rockInk: '#7f756f' },
  2: { cap: '#5aa583', capLight: '#8ad0a5', capInk: '#2f6656', soil: '#6d6394', soilDark: '#4c4475', pebble: '#584f82', rock: ['#8d8db3', '#7f7fa6', '#9c9cc0'], rockInk: '#4a4a75' },
  3: { cap: '#fbfeff', capLight: '#ffffff', capInk: '#9fc3de', soil: '#a7bdd6', soilDark: '#839cbd', pebble: '#92abc9', rock: ['#b7c3d6', '#a8b5cb', '#c6d1e0'], rockInk: '#6f82a0' },
  4: { cap: '#ffe3a0', capLight: '#fff5cf', capInk: '#c99a52', soil: '#efc684', soilDark: '#cc9b5c', pebble: '#dcae6d', rock: ['#f3dcc2', '#e8ccae', '#fae9d6'], rockInk: '#a9835f' },
};

/** 地面の絵 1 枚の横幅（メートル）。左右がぴったりつながる。 */
export const GROUND_TILE = 8;

/** 地面の絵の深さ（メートル）。これより下は soilDark の色で塗りつぶす。 */
export const GROUND_DEPTH = 3;

/** 地面のいちばん下の色。 */
export function deepSoil(world: WorldId): string {
  return SOILS[world].soilDark;
}

/** 地面。y=0 が表面。 */
export function groundArt(world: WorldId): Art {
  const { cap, capLight, capInk, soil, soilDark, pebble } = SOILS[world];
  const w = GROUND_TILE * UNIT;
  const h = GROUND_DEPTH * UNIT;
  const random = createRandom(world * 101);
  const id = uid('g');
  const pebbles = Array.from({ length: 22 }, () => {
    const r = range(random, 5, 15);
    return `<ellipse cx="${round(range(random, 20, w - 20))}" cy="${round(range(random, 62, h - 20))}" rx="${round(r)}" ry="${round(r * 0.65)}"/>`;
  }).join('');
  // 草の下の端を、波のようにふぞろいに垂らす。左右ははみ出させて、つなぎ目に線が出ないようにする
  const teeth = 16;
  const step = w / teeth;
  let fringe = `M${-step} -20V34`;
  for (let i = 0; i < teeth + 2; i++) fringe += `q${round(step / 2)} ${i % 2 ? 26 : 14} ${round(step)} 0`;
  fringe += 'V-20Z';
  const body = `<defs>${linear(`${id}s`, [[0, soil], [1, soilDark]])}</defs>
<rect y="6" width="${w}" height="${h}" fill="url(#${id}s)"/><g fill="${pebble}">${pebbles}</g>
<path d="${fringe}" fill="${soilDark}" opacity="0.35" transform="translate(0 7)"/>
<path d="${fringe}" fill="${cap}" stroke="${capInk}" stroke-width="5" stroke-linejoin="round"/>
<rect x="-10" y="0" width="${w + 20}" height="9" fill="${capLight}"/><path d="M-10 0H${w + 10}" stroke="${capInk}" stroke-width="5"/>`;
  return { body, box: { x: 0, y: -3, w, h: h + 3 }, unit: UNIT };
}

/** 縦長の画面で見える、深い土の中。石やどんぐり、忘れられたお団子が埋まっている。 */
export function deepGroundArt(world: WorldId): Art {
  const { soilDark, pebble, soil } = SOILS[world];
  const w = GROUND_TILE * UNIT;
  const h = 700;
  const random = createRandom(world * 211);
  const place = (draw: string, x: number, y: number, angle: number, scale = 1): string => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${draw}</g>`;
  const stones = Array.from({ length: 26 }, () => {
    const r = range(random, 8, 26);
    return `<ellipse cx="${round(range(random, 30, w - 30))}" cy="${round(range(random, 10, h - 30))}" rx="${round(r)}" ry="${round(r * 0.66)}" fill="${pebble}" opacity="${round(range(random, 0.35, 0.8))}"/>`;
  }).join('');
  // 左右の端で高さがそろう、ゆるやかな地層
  const layer = (y: number, opacity: number): string => `<path d="M-5 ${y}Q${w * 0.25} ${y - 34} ${w * 0.5} ${y}T${w + 5} ${y}V${y + 26}Q${w * 0.75} ${y + 60} ${w * 0.5} ${y + 26}T-5 ${y + 26}Z" fill="${soil}" opacity="${opacity}"/>`;
  const line = 'stroke="#fff" stroke-opacity="0.18" stroke-width="5"';
  const dango = `<g ${line} fill="#fff" fill-opacity="0.2"><path d="M0 -78V84" stroke-width="7"/><circle cy="-46" r="23"/><circle cy="0" r="23"/><circle cy="46" r="23"/></g>`;
  const acorn = `<g ${line} fill="#fff" fill-opacity="0.18"><path d="M-19 -4Q-19 34 0 42Q19 34 19 -4Z"/><path d="M-25 -4Q-22 -26 0 -27Q22 -26 25 -4Z"/><path d="M0 -27v-11"/></g>`;
  const bone = `<path d="M-36 -9q-15 -13 -20 3q-13 6 0 13q6 14 20 1h72q14 13 20 -1q13 -7 0 -13q-5 -16 -20 -3z" ${line} fill="#fff" fill-opacity="0.18"/>`;
  const body = `<rect y="-2" width="${w}" height="${h + 4}" fill="${soilDark}"/>${layer(96, 0.2)}${layer(330, 0.14)}${layer(560, 0.1)}${stones}${place(dango, 620, 210, 24)}${place(acorn, 190, 150, -18, 1.1)}${place(bone, 330, 440, 12, 1.1)}${place(acorn, 700, 560, 30)}`;
  return { body, box: { x: 0, y: 0, w, h }, unit: UNIT };
}

/** 積み木の手前に重ねる、草や花や雪のかたまり。 */
export function groundDecorArt(world: WorldId, variant: number): Art {
  const box = { x: -60, y: -110, w: 120, h: 120 };
  const body = { 1: springDecor, 2: autumnDecor, 3: winterDecor, 4: summerDecor }[world](variant);
  return { body, box, unit: UNIT };
}

/** 飾りの種類の数。 */
export const DECOR_VARIANTS = 4;

function blades(color: string, ink: string, heights: readonly number[]): string {
  return heights.map((h, i) => {
    const x = (i - (heights.length - 1) / 2) * 11;
    return `<path d="M${x - 6} 4Q${x + (x < 0 ? -9 : 9) * 0.6} ${-h * 0.5} ${x + (x < 0 ? -10 : 10)} ${-h}Q${x + 4} ${-h * 0.45} ${x + 6} 4Z" fill="${color}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>`;
  }).join('');
}

function springDecor(variant: number): string {
  const grass = blades('#a8dd74', '#5c9a3c', [18, 28, 22]);
  const flower = (x: number, y: number, color: string): string => `<path d="M${x} 0Q${x + 3} ${y / 2} ${x} ${y}" stroke="#5c9a3c" stroke-width="4" fill="none"/>${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="${x}" cy="${y - 8}" rx="6.4" ry="8.5" fill="${color}" stroke="#d9778f" stroke-width="2" transform="rotate(${a} ${x} ${y})"/>`).join('')}<circle cx="${x}" cy="${y}" r="5" fill="#ffd166"/>`;
  const clover = (x: number): string => `<g transform="translate(${x} -16)" fill="#7cc653" stroke="#5c9a3c" stroke-width="2.5"><circle cx="-7" cy="0" r="7"/><circle cx="7" cy="0" r="7"/><circle cx="0" cy="-10" r="7"/></g><path d="M${x} -14V2" stroke="#5c9a3c" stroke-width="3.5"/>`;
  return [grass, grass + flower(24, -36, '#ffb3c7'), clover(-14) + clover(12) + grass, grass + flower(-22, -30, '#ffffff') + flower(20, -44, '#ffd9e4')][variant % 4]!;
}

function autumnDecor(variant: number): string {
  // すすき
  const susuki = (x: number, h: number, lean: number): string => {
    const tx = x + lean;
    const hairs = Array.from({ length: 7 }, (_, i) => `<path d="M${round(tx - lean * 0.06 * i)} ${round(-h + i * 7)}q${lean > 0 ? 14 : -14} ${2 + i} ${lean > 0 ? 17 : -17} ${13 + i}"/>`).join('');
    return `<path d="M${x} 4Q${x + lean * 0.2} ${-h * 0.6} ${tx} ${-h}" fill="none" stroke="#4d8a6d" stroke-width="4"/><g fill="none" stroke="#f3e3c3" stroke-width="5" stroke-linecap="round">${hairs}</g>`;
  };
  const grass = blades('#6fb896', '#2f6656', [20, 32, 24]);
  return [grass, susuki(-8, 92, 18) + grass, susuki(-14, 78, -14) + susuki(10, 100, 20) + grass, grass + `<g transform="translate(18 -12)"><circle r="11" fill="#e8d9f5" stroke="#5a4c86" stroke-width="3"/><circle r="4" fill="#ffd166"/></g><path d="M18 -2V4" stroke="#2f6656" stroke-width="4"/>`][variant % 4]!;
}

function winterDecor(variant: number): string {
  const mound = (x: number, w: number, h: number): string => `<path d="M${x - w / 2} 6Q${x - w * 0.4} ${-h} ${x} ${-h}T${x + w / 2} 6Z" fill="#fff" stroke="#9fc3de" stroke-width="4"/><path d="M${x - w * 0.2} ${-h * 0.62}q${w * 0.14} ${-h * 0.2} ${w * 0.28} ${-h * 0.05}" stroke="#d5e9f7" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  const sprig = `<path d="M0 0V-46" stroke="#8a6a55" stroke-width="5"/><g fill="#6fa98d" stroke="#3f7a68" stroke-width="3"><path d="M0 -78L20 -44H-20Z"/><path d="M0 -58L26 -18H-26Z"/></g><path d="M0 -78L10 -61Q0 -55 -10 -61Z" fill="#fff"/><path d="M-19 -29q8 7 15 0q6 7 13 0q4 5 9 1L26 -18H-26Z" fill="#fff"/>`;
  return [mound(0, 74, 20), sprig + mound(14, 50, 14), mound(-18, 50, 16) + mound(20, 64, 24), mound(0, 60, 16) + '<g fill="#e8505b" stroke="#a33a48" stroke-width="2.5"><circle cx="-10" cy="-18" r="6"/><circle cx="3" cy="-23" r="6"/></g><path d="M8 -22q14 -14 24 -4q-8 12 -24 4z" fill="#6fa98d" stroke="#3f7a68" stroke-width="3"/>'][variant % 4]!;
}

function summerDecor(variant: number): string {
  const grass = blades('#8fce7c', '#4f9a5c', [16, 26, 20]);
  const shell = (x: number, color: string, ink: string): string => `<g transform="translate(${x} -10)" stroke="${ink}" stroke-width="2.500" stroke-linejoin="round"><path d="M-16 6C-20 -14 -8 -22 0 -22C8 -22 20 -14 16 6Q0 14 -16 6Z" fill="${color}"/><path d="M0 8V-20M-8 7L-11 -14M8 7L11 -14" fill="none"/></g>`;
  const star = `<path d="M-20 -14L-13 -5L-22 3L-11 2L-6 11L-2 1L9 2L2 -6L5 -16L-5 -11Z" transform="translate(6 -4) scale(1.250)" fill="#ff9f6e" stroke="#c76a3f" stroke-width="2.500" stroke-linejoin="round"/>`;
  const crab = '<g stroke="#a83a35" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"><path d="M-17 -4l-9 6M-17 -8l-11 0M17 -4l9 6M17 -8l11 0" fill="none"/><path d="M-15 -16q-13 -4 -10 -15q6 3 7 -1q6 9 6 13zM15 -16q13 -4 10 -15q-6 3 -7 -1q-6 9 -6 13z" fill="#ff7a6b"/><ellipse cy="-9" rx="18" ry="12" fill="#ff7a6b"/><path d="M-6 -20v-6M6 -20v-6" fill="none"/></g><g fill="#43291f"><circle cx="-6" cy="-27" r="3.200"/><circle cx="6" cy="-27" r="3.200"/></g><path d="M-5 -7q5 4 10 0" fill="none" stroke="#7d2622" stroke-width="2.500" stroke-linecap="round"/>';
  return [`${grass}${shell(28, '#fff1dc', '#c79f70')}`, shell(0, '#ffd0d9', '#c97f92'), star, crab][variant % 4]!;
}

/** 動かない足場。原点は、囲む四角形の中心。 */
export function terrainArt(terrain: Terrain, world: WorldId): Art {
  const xs = terrain.points.map((p) => p.x);
  const ys = terrain.points.map((p) => p.y);
  const [left, right, bottom, top] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const w = (right - left) * UNIT;
  const h = (top - bottom) * UNIT;
  const points = terrain.points.map((p): [number, number] => [(p.x - (left + right) / 2) * UNIT, -(p.y - (top + bottom) / 2) * UNIT]);
  const colors = SOILS[world];
  const random = createRandom(Math.round(left * 31 + top * 17 + world));
  const id = uid('t');
  const outline = terrain.look === 'shelf' ? roundedPath(points, 10) : roundedPath(points, 6);
  const inside = terrain.look === 'wall' ? masonry(w, h, colors, random) : terrain.look === 'slope' ? earth(w, h, colors, random) : planks(w, h);
  const cap = terrain.look === 'slope' ? slopeCap(points, colors) : flatCap(w, h, colors);
  const ink = terrain.look === 'shelf' ? '#8a552e' : terrain.look === 'wall' ? colors.rockInk : colors.capInk;
  const body = `<defs><clipPath id="${id}c"><path d="${outline}"/></clipPath></defs><g clip-path="url(#${id}c)">${inside}</g>
<path d="${outline}" fill="none" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/>${cap}`;
  return { body, box: { x: -w / 2 - 14, y: -h / 2 - 16, w: w + 28, h: h + 24 }, unit: UNIT };
}

/** 丸みのある石を積んだ石垣。 */
function masonry(w: number, h: number, { rock, rockInk }: Soil, random: Random): string {
  const stones: string[] = [`<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${rockInk}"/>`];
  const rows = Math.max(1, Math.round(h / 48));
  const rowHeight = h / rows;
  for (let row = 0; row < rows; row++) {
    const y = -h / 2 + row * rowHeight;
    let x = -w / 2 - (row % 2 ? 30 : 0);
    while (x < w / 2) {
      const width = range(random, 52, 92);
      const color = rock[Math.floor(random() * rock.length)]!;
      stones.push(`<rect x="${round(x + 2)}" y="${round(y + 2)}" width="${round(width - 4)}" height="${round(rowHeight - 4)}" rx="13" fill="${color}"/><path d="M${round(x + 14)} ${round(y + 10)}h${round(width * 0.42)}" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.4"/>`);
      x += width;
    }
  }
  return stones.join('');
}

function earth(w: number, h: number, { soil, soilDark, pebble }: Soil, random: Random): string {
  const id = uid('e');
  const pebbles = Array.from({ length: Math.round((w * h) / 9000) }, () => {
    const r = range(random, 5, 14);
    return `<ellipse cx="${round(range(random, -w / 2, w / 2))}" cy="${round(range(random, -h / 2, h / 2))}" rx="${round(r)}" ry="${round(r * 0.65)}"/>`;
  }).join('');
  return `<defs>${linear(id, [[0, soil], [1, soilDark]])}</defs><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="url(#${id})"/><g fill="${pebble}">${pebbles}</g>`;
}

function planks(w: number, h: number): string {
  const count = Math.max(2, Math.round(w / 90));
  const lines = Array.from({ length: count - 1 }, (_, i) => `M${round(-w / 2 + (w * (i + 1)) / count)} ${-h / 2}V${h / 2}`).join('');
  return `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="#d69a5e"/><rect x="${-w / 2}" y="${h / 2 - 14}" width="${w}" height="14" fill="#b87642"/><path d="${lines}" stroke="#a5683a" stroke-width="5"/>`;
}

/** 上に乗った草や雪。 */
function flatCap(w: number, h: number, { cap, capLight, capInk }: Soil): string {
  const count = Math.max(2, Math.round(w / 42));
  const step = (w + 14) / count;
  let d = `M${-w / 2 - 7} ${-h / 2 + 8}Q${-w / 2 - 9} ${-h / 2 - 3} ${-w / 2 + 6} ${-h / 2 - 3}H${w / 2 - 6}Q${w / 2 + 9} ${-h / 2 - 3} ${w / 2 + 7} ${-h / 2 + 8}`;
  for (let i = 0; i < count; i++) d += `q${round(-step / 2)} ${i % 2 ? 20 : 11} ${round(-step)} 0`;
  return `<path d="${d}Z" fill="${cap}" stroke="${capInk}" stroke-width="5" stroke-linejoin="round"/><path d="M${-w / 2 + 8} ${-h / 2 + 3}H${w / 2 - 8}" stroke="${capLight}" stroke-width="5" stroke-linecap="round"/>`;
}

function slopeCap(points: readonly (readonly [number, number])[], { cap, capLight, capInk }: Soil): string {
  // 上の辺は、高さの違う 2 つの頂点を結ぶ
  const bottom = Math.max(...points.map((p) => p[1]));
  const upper = points.filter((p) => p[1] < bottom - 1).sort((a, b) => a[0] - b[0]);
  const lower = points.filter((p) => p[1] >= bottom - 1).sort((a, b) => a[0] - b[0]);
  const from = upper.length > 1 ? upper[0]! : upper[0]![0] < 0 ? upper[0]! : lower[0]!;
  const to = upper.length > 1 ? upper[1]! : upper[0]![0] < 0 ? lower.at(-1)! : upper[0]!;
  const line = `M${from[0]} ${from[1]}L${to[0]} ${to[1]}`;
  return `<g fill="none" stroke-linecap="round"><path d="${line}" stroke="${capInk}" stroke-width="24"/><path d="${line}" stroke="${cap}" stroke-width="15"/><path d="${line}" stroke="${capLight}" stroke-width="5" transform="translate(0 -4)"/></g>`;
}
