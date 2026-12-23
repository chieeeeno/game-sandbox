/** 地面・石垣・坂・棚の絵。世界ごとに草や雪の色が変わる。 */
import { createRandom, range } from '../core/random';
import type { Random } from '../core/random';
import type { Terrain, WorldId } from '../game/stages/types';
import { linear, round, roundedPath, uid } from './svg';
import type { Art } from './svg';
import { WORLD_LOOKS } from './worlds/index';
import type { Soil } from './worlds/look';
import { maple } from './worlds/parts';

const UNIT = 100;

/** 地面の絵 1 枚の横幅（メートル）。左右がぴったりつながる。 */
export const GROUND_TILE = 8;

/** 地面の絵の深さ（メートル）。これより下は soilDark の色で塗りつぶす。 */
export const GROUND_DEPTH = 3;

/** 地面のいちばん下の色。 */
export function deepSoil(world: WorldId): string {
  return WORLD_LOOKS[world].soil.soilDark;
}

/** 地面。y=0 が表面。 */
export function groundArt(world: WorldId): Art {
  const { cap, capLight, capInk, soil, soilDark, pebble } = WORLD_LOOKS[world].soil;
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
  const { soilDark, pebble, soil } = WORLD_LOOKS[world].soil;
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

/** 飾りの種類の数。 */
export const DECOR_VARIANTS = 4;

/** 積み木の手前に重ねる、草や花や雪のかたまり。 */
export function groundDecorArt(world: WorldId, variant: number): Art {
  return { body: WORLD_LOOKS[world].decor(variant), box: { x: -60, y: -110, w: 120, h: 120 }, unit: UNIT };
}

/** 動かない足場。原点は、囲む四角形の中心。 */
export function terrainArt(terrain: Terrain, world: WorldId): Art {
  const xs = terrain.points.map((p) => p.x);
  const ys = terrain.points.map((p) => p.y);
  const [left, right, bottom, top] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const w = (right - left) * UNIT;
  const h = (top - bottom) * UNIT;
  const points = terrain.points.map((p): [number, number] => [(p.x - (left + right) / 2) * UNIT, -(p.y - (top + bottom) / 2) * UNIT]);
  const colors = WORLD_LOOKS[world].soil;
  const random = createRandom(Math.round(left * 31 + top * 17 + world));
  const id = uid('t');
  const isFlat = terrain.look === 'wall' || terrain.look === 'shelf';
  if (isFlat && colors.build === 'cloud') return cloudBank(w, h, colors, random);
  if (terrain.look === 'branch') return branch(w, h, random);
  const outline = terrain.look === 'shelf' ? roundedPath(points, 10) : roundedPath(points, 6);
  const isRock = terrain.look === 'wall' || (terrain.look === 'shelf' && colors.build === 'moon');
  const inside = isRock ? (colors.build === 'moon' ? moonRock : masonry)(w, h, colors, random) : terrain.look === 'slope' ? earth(w, h, colors, random) : planks(w, h);
  const cap = terrain.look === 'slope' ? slopeCap(points, colors) : terrain.look === 'stand' ? '' : flatCap(w, h, colors);
  const ink = isRock ? colors.rockInk : terrain.look === 'slope' ? colors.capInk : '#8a552e';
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

/** クレーターのある、月の岩。 */
function moonRock(w: number, h: number, { rock, rockInk }: Soil, random: Random): string {
  const id = uid('e');
  const craters = Array.from({ length: Math.max(2, Math.round((w * h) / 7000)) }, () => {
    const r = range(random, 9, 24);
    const [x, y] = [round(range(random, -w / 2 + 10, w / 2 - 10)), round(range(random, -h / 2 + 22, h / 2 - 8))];
    return `<ellipse cx="${x}" cy="${y}" rx="${round(r)}" ry="${round(r * 0.72)}" fill="${rockInk}" opacity="0.3"/><path d="M${round(x - r * 0.8)} ${round(y + r * 0.3)}Q${x} ${round(y + r * 0.95)} ${round(x + r * 0.8)} ${round(y + r * 0.3)}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.6"/>`;
  }).join('');
  return `<defs>${linear(id, [[0, rock[2]!], [0.5, rock[0]!], [1, rock[1]!]])}</defs><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="url(#${id})"/>${craters}`;
}

/** もくもくした雲のかたまり。上の面だけは、乗れるように平らにしておく。 */
function cloudBank(w: number, h: number, { rock, rockInk, cap, capLight }: Soil, random: Random): Art {
  const puffs: [number, number, number][] = [];
  const edge = (x0: number, y0: number, x1: number, y1: number): void => {
    const length = Math.hypot(x1 - x0, y1 - y0);
    const count = Math.max(1, Math.round(length / 40));
    for (let i = 0; i <= count; i++) puffs.push([round(x0 + ((x1 - x0) * i) / count), round(y0 + ((y1 - y0) * i) / count), round(range(random, 17, 25))]);
  };
  const [l, r, t, b] = [-w / 2 + 16, w / 2 - 16, -h / 2 + 22, h / 2 - 14];
  edge(l, t, l, b);
  edge(r, t, r, b);
  edge(l, b, r, b);
  edge(l, t, r, t);
  const layer = (grow: number, fill: string): string => `<g fill="${fill}">${puffs.map(([x, y, pr]) => `<circle cx="${x}" cy="${y}" r="${round(pr + grow)}"/>`).join('')}<rect x="${l}" y="${t}" width="${round(r - l)}" height="${round(b - t)}"/></g>`;
  const curl = (x: number, y: number): string => `<path d="M${round(x - 18)} ${round(y + 8)}c-3 -18 22 -22 26 -7c2 11 -14 13 -14 3"/>`;
  const curls = Array.from({ length: Math.max(1, Math.round((w * h) / 11000)) }, () => curl(range(random, l + 14, r - 14), range(random, t + 18, Math.max(t + 19, b - 6)))).join('');
  const id = uid('t');
  const body = `<defs><clipPath id="${id}"><rect x="${-w / 2 - 24}" y="${-h / 2}" width="${w + 48}" height="${h + 40}"/></clipPath></defs><g clip-path="url(#${id})">${layer(5, rockInk)}${layer(0, rock[1]!)}<g transform="translate(-3 -7)">${layer(-4, rock[0]!)}</g></g><g fill="none" stroke="${rock[1]}" stroke-width="6" stroke-linecap="round">${curls}</g>
<path d="M${-w / 2 + 8} ${-h / 2 + 2}H${w / 2 - 8}" stroke="${rockInk}" stroke-width="11" stroke-linecap="round"/><path d="M${-w / 2 + 8} ${-h / 2 + 3}H${w / 2 - 8}" stroke="${cap}" stroke-width="6" stroke-linecap="round"/><path d="M${-w / 2 + 20} ${-h / 2 + 2}H${round(w * 0.1)}" stroke="${capLight}" stroke-width="3" stroke-linecap="round"/>`;
  return { body, box: { x: -w / 2 - 14, y: -h / 2 - 8, w: w + 28, h: h + 24 }, unit: UNIT };
}

/** 葉のついた、太い木の枝。 */
function branch(w: number, h: number, random: Random): Art {
  const id = uid('w');
  const bark = `M${-w / 2 + 3} ${-h / 2 + 8}Q${-w * 0.2} ${-h / 2 + 1} 0 ${-h / 2 + 4}T${w / 2 - 3} ${-h / 2 + 5}Q${w / 2 + 4} 0 ${w / 2 - 5} ${h / 2 - 7}Q${w * 0.2} ${h / 2 - 1} 0 ${h / 2 - 5}T${-w / 2 + 5} ${h / 2 - 8}Q${-w / 2 - 5} 0 ${-w / 2 + 3} ${-h / 2 + 8}Z`;
  const grain = Array.from({ length: Math.round(w / 46) }, () => {
    const x = range(random, -w / 2 + 14, w / 2 - 40);
    return `<path d="M${round(x)} ${round(range(random, -h * 0.26, h * 0.3))}q${round(range(random, 10, 22))} ${round(range(random, -5, 5))} ${round(range(random, 24, 44))} 0"/>`;
  }).join('');
  const leaves = (x: number): string => [[-20, 6, -34], [2, 13, 4], [22, 4, 36]].map(([dx, dy, a], i) => `<g transform="translate(${round(x + dx!)} ${round(h / 2 + dy!)}) rotate(${a})">${maple(0.34, ['#f2643d', '#f8a13f', '#e84a3a'][i]!)}</g>`).join('');
  const body = `<defs>${linear(id, [[0, '#c08c5e'], [1, '#7c5233']])}</defs>${leaves(-w / 2 + 22)}${leaves(w / 2 - 24)}<path d="${bark}" fill="url(#${id})" stroke="#4f3120" stroke-width="6" stroke-linejoin="round"/><g fill="none" stroke="#6b4429" stroke-width="4" stroke-linecap="round">${grain}</g><path d="M${round(-w / 2 + 16)} ${round(-h / 2 + 12)}H${round(w * 0.1)}" stroke="#e6b98a" stroke-width="5" stroke-linecap="round" opacity="0.8"/><ellipse cx="${round(w * 0.24)}" cy="2" rx="12" ry="9" fill="#5c3a24"/><ellipse cx="${round(w * 0.24)}" cy="2" rx="6" ry="4.500" fill="#8f6240"/>`;
  return { body, box: { x: -w / 2 - 14, y: -h / 2 - 8, w: w + 28, h: h + 50 }, unit: UNIT };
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
