/** 積み木の絵。素材・大きさ・傷み具合ごとに描き分ける。 */
import { createRandom, range } from '../core/random';
import type { Random } from '../core/random';
import type { DamageLevel } from '../game/damage';
import type { BlockShape } from '../game/entities';
import type { MaterialId } from '../game/materials';
import { centered, linear, radial, round, roundedPath, uid } from './svg';
import type { Art } from './svg';

/** 1 メートルの目盛り数。 */
const UNIT = 100;

/** 輪郭線の太さ。 */
const LINE = 6;

/** 素材ごとの色。 */
interface Skin {
  readonly light: string;
  readonly base: string;
  readonly dark: string;
  readonly ink: string;
  readonly crack: string;
}

const SKINS: Readonly<Record<MaterialId, Skin>> = {
  wood: { light: '#f6cf96', base: '#e6ad68', dark: '#cf8d4a', ink: '#8a552e', crack: '#7a4524' },
  ice: { light: '#f2fdff', base: '#bfeaf8', dark: '#8fd3ee', ink: '#5aa9cd', crack: '#ffffff' },
  stone: { light: '#d8d9e4', base: '#b3b5c6', dark: '#9093a9', ink: '#5e6179', crack: '#4c4f66' },
  snow: { light: '#ffffff', base: '#f1f8ff', dark: '#c7def2', ink: '#86aecf', crack: '#7fa8c9' },
  sand: { light: '#ffeec2', base: '#f6d696', dark: '#dfb368', ink: '#a9793b', crack: '#a06f33' },
  melon: { light: '#8fd46b', base: '#5fb653', dark: '#3f8f45', ink: '#2c5f35', crack: '#ff6f6f' },
};

/** 積み木の絵を描く。 */
export function blockArt(material: MaterialId, shape: BlockShape, damage: DamageLevel): Art {
  const [w, h] = shape.form === 'ball' ? [shape.r * 2 * UNIT, shape.r * 2 * UNIT] : [shape.w * UNIT, shape.h * UNIT];
  const random = createRandom(Math.round(w * 7 + h * 13));
  const id = uid('b');
  const outline = outlinePath(shape, w, h);
  const skin = SKINS[material];
  const isRoof = shape.form === 'roof' && material === 'wood';
  const texture = isRoof ? tiles(w, h) : material === 'melon' ? melon(w, h) : shape.form === 'ball' ? snowShade(w / 2) : { wood, ice, stone, sand, snow: () => '' }[material](w, h, random);
  const colors = isRoof ? { light: '#f58d74', base: '#e8705a', dark: '#cf5445', ink: '#8c3a30', crack: '#7a2c26' } : skin;
  const body = `<defs>${linear(`${id}f`, [[0, colors.light], [0.35, colors.base], [1, colors.dark]])}<clipPath id="${id}c"><path d="${outline}"/></clipPath></defs>
<path d="${outline}" fill="url(#${id}f)"${material === 'ice' ? ' fill-opacity="0.88"' : ''}/>
<g clip-path="url(#${id}c)">${texture}${edges(shape, w, h, colors)}${cracks(damage, w, h, colors.crack, random)}</g>
<path d="${outline}" fill="none" stroke="${colors.ink}" stroke-width="${LINE}" stroke-linejoin="round"/>`;
  return { body, box: centered(w, h, 4), unit: UNIT };
}

/** 輪郭。線の太さの半分だけ内側に描き、隣の積み木とぴったり並ぶようにする。 */
function outlinePath(shape: BlockShape, w: number, h: number): string {
  const i = LINE / 2;
  if (shape.form === 'ball') {
    const r = shape.r * UNIT - i;
    return `M${-r} 0A${r} ${r} 0 1 1 ${r} 0A${r} ${r} 0 1 1 ${-r} 0Z`;
  }
  const [x, y] = [w / 2 - i, h / 2 - i];
  if (shape.form === 'roof') return roundedPath([[-x - 1, y], [0, -y], [x + 1, y]], 10);
  return roundedPath([[-x, -y], [x, -y], [x, y], [-x, y]], 9);
}

/** 上の端を明るく、下の端を暗くして、厚みを出す。 */
function edges(shape: BlockShape, w: number, h: number, { dark }: Skin): string {
  if (shape.form !== 'box') return '';
  return `<rect x="${-w / 2 + 8}" y="${-h / 2 + 7}" width="${w - 16}" height="5" rx="2.5" fill="#fff" opacity="0.55"/>
<rect x="${-w / 2}" y="${h / 2 - 11}" width="${w}" height="11" fill="${dark}" opacity="0.55"/>`;
}

/** 木目と節と釘。長い方の向きに木目を流す。 */
function wood(w: number, h: number, random: Random): string {
  const upright = h > w;
  const [length, breadth] = upright ? [h, w] : [w, h];
  const lines: string[] = [];
  const rows = Math.max(2, Math.round(breadth / 17));
  for (let i = 1; i < rows; i++) {
    const y = -breadth / 2 + (breadth * i) / rows + range(random, -2, 2);
    const from = -length / 2 + range(random, 0, length * 0.25);
    const to = length / 2 - range(random, 0, length * 0.25);
    const mid = (from + to) / 2;
    lines.push(`<path d="M${round(from)} ${round(y)}Q${round(mid)} ${round(y + range(random, -5, 5))} ${round(to)} ${round(y)}"/>`);
  }
  const knot = length > 120 ? `<g transform="translate(${round(range(random, -length * 0.25, length * 0.25))} ${round(range(random, -breadth * 0.12, breadth * 0.12))})"><ellipse rx="11" ry="7"/><ellipse rx="5" ry="3" fill="#b9763d" stroke="none"/></g>` : '';
  const nail = (x: number): string => `<circle cx="${x}" cy="0" r="4.2" fill="#a5683a" stroke="none"/><circle cx="${x - 1}" cy="-1.2" r="1.5" fill="#ffe3b8" stroke="none"/>`;
  const nails = length > 90 ? nail(-length / 2 + 17) + nail(length / 2 - 17) : '';
  return `<g fill="none" stroke="#c98a4b" stroke-width="3" stroke-linecap="round" opacity="0.85"${upright ? ' transform="rotate(90)"' : ''}>${lines.join('')}${knot}${nails}</g>`;
}

/** 氷のつや。 */
function ice(w: number, h: number, random: Random): string {
  const shines: string[] = [];
  const span = w + h;
  for (let at = range(random, 20, 50); at < span; at += range(random, 70, 120)) {
    const x = -w / 2 + at;
    const thick = range(random, 7, 16);
    shines.push(`<path d="M${round(x)} ${-h / 2 - 5}l${round(thick)} 0L${round(x + thick - h - 10)} ${h / 2 + 5}l${round(-thick)} 0Z"/>`);
  }
  return `<rect x="${-w / 2 + 9}" y="${-h / 2 + 9}" width="${w - 18}" height="${h - 18}" rx="5" fill="none" stroke="#fff" stroke-width="3" opacity="0.65"/>
<g fill="#fff" opacity="0.5">${shines.join('')}</g>
<g fill="#fff"><circle cx="${round(range(random, -w * 0.3, w * 0.3))}" cy="${round(range(random, -h * 0.25, h * 0.25))}" r="3.4"/><circle cx="${round(range(random, -w * 0.35, w * 0.35))}" cy="${round(range(random, -h * 0.25, h * 0.25))}" r="2.2"/></g>`;
}

/** 石のまだら模様と、すみっこの苔。 */
function stone(w: number, h: number, random: Random): string {
  const spots: string[] = [];
  const count = Math.max(3, Math.round((w * h) / 2600));
  for (let i = 0; i < count; i++) {
    const r = range(random, 5, 15);
    const tone = random() < 0.5 ? '#fff' : '#7d8199';
    spots.push(`<ellipse cx="${round(range(random, -w / 2, w / 2))}" cy="${round(range(random, -h / 2, h / 2))}" rx="${round(r)}" ry="${round(r * 0.6)}" fill="${tone}" opacity="0.28"/>`);
  }
  const mossX = random() < 0.5 ? -w / 2 : w / 2;
  const moss = `<g fill="#a9c77d"><ellipse cx="${mossX}" cy="${-h / 2 + 2}" rx="24" ry="13"/><ellipse cx="${round(mossX * 0.72)}" cy="${-h / 2}" rx="12" ry="8"/></g>`;
  return spots.join('') + moss;
}

/** 砂の粒と、押しつけた貝がらの跡。 */
function sand(w: number, h: number, random: Random): string {
  const grains = Array.from({ length: Math.round((w * h) / 420) }, () => {
    const tone = random() < 0.5 ? '#c89a50' : '#fff7dc';
    return `<circle cx="${round(range(random, -w / 2, w / 2))}" cy="${round(range(random, -h / 2, h / 2))}" r="${round(range(random, 1.3, 2.6))}" fill="${tone}" opacity="0.75"/>`;
  }).join('');
  const rows = Math.max(1, Math.round(h / 55));
  const layers = Array.from({ length: rows - 1 }, (_, i) => {
    const y = round(-h / 2 + (h * (i + 1)) / rows);
    return `<path d="M${-w / 2} ${y}q${w / 4} -7 ${w / 2} 0t${w / 2} 0"/>`;
  }).join('');
  const shell = Math.min(w, h) >= 80 ? `<g transform="translate(${round(range(random, -w * 0.18, w * 0.18))} ${round(range(random, -h * 0.12, h * 0.12))})" fill="#ffc9c4" stroke="#c98a72" stroke-width="3" stroke-linejoin="round"><path d="M-17 9C-22 -12 -9 -20 0 -20C9 -20 22 -12 17 9Q0 17 -17 9Z"/><path d="M0 11V-18M-8 10L-12 -12M8 10L12 -12" fill="none"/></g>` : '';
  return `${grains}<g fill="none" stroke="#dbae62" stroke-width="3.500" opacity="0.8">${layers}</g>${shell}`;
}

/** スイカのしま模様。 */
function melon(w: number, h: number): string {
  const [rx, ry] = [w / 2, h / 2];
  // てっぺんのへたから、放射状に広がる
  const stripes = [-0.86, -0.42, 0, 0.42, 0.86].map((k) => {
    const x = k * rx * 1.12;
    return `<path d="M${round(k * 9)} ${round(-ry * 0.98)}Q${round(x * 1.06)} ${round(-ry * 0.5)} ${round(x + 5)} ${round(-ry * 0.16)}T${round(x - 3)} ${round(ry * 0.34)}T${round(k * rx * 0.5)} ${round(ry * 1.02)}"/>`;
  }).join('');
  return `<g fill="none" stroke="#2f7a3d" stroke-width="${round(rx * 0.17)}" stroke-linecap="round" stroke-linejoin="round">${stripes}</g><ellipse cx="${round(-rx * 0.4)}" cy="${round(-ry * 0.46)}" rx="${round(rx * 0.25)}" ry="${round(ry * 0.14)}" fill="#fff" opacity="0.72" transform="rotate(-32 ${round(-rx * 0.4)} ${round(-ry * 0.46)})"/><path d="M0 ${round(-ry + 5)}q-2 -3 5 -9" fill="none" stroke="#6f8f3a" stroke-width="8" stroke-linecap="round"/>`;
}

/** 屋根のうろこ模様。 */
function tiles(w: number, h: number): string {
  const rows: string[] = [];
  const size = 25;
  for (let row = 0, y = h / 2 - 8; y > -h / 2; row++, y -= 21) {
    for (let x = -w / 2 - (row % 2 ? size / 2 : 0); x < w / 2 + size; x += size) {
      rows.push(`<path d="M${round(x)} ${round(y - 14)}v8a${size / 2} ${size / 2} 0 0 0 ${size} 0v-8Z"/>`);
    }
  }
  // 下の段ほど手前に重なって見えるように、上の段から順に描く
  return `<g fill="#f08671" stroke="#c04d3f" stroke-width="3">${rows.reverse().join('')}</g>`;
}

/** 雪玉の丸み。 */
function snowShade(r: number): string {
  const id = uid('s');
  return `<defs>${radial(id, [[0, '#ffffff', 0], [0.72, '#d5e8f7', 0.35], [1, '#9cc3e2', 0.95]], 'cx="0.38" cy="0.32" r="0.75"')}</defs>
<circle r="${r}" fill="url(#${id})"/><ellipse cx="${-r * 0.35}" cy="${-r * 0.45}" rx="${r * 0.26}" ry="${r * 0.16}" fill="#fff" transform="rotate(-28 ${-r * 0.35} ${-r * 0.45})"/>
<g fill="none" stroke="#a9cbe6" stroke-width="4" stroke-linecap="round"><path d="M${r * 0.2} ${r * 0.45}q${r * 0.2} ${r * 0.1} ${r * 0.38} ${-r * 0.08}"/><path d="M${-r * 0.55} ${r * 0.25}q${r * 0.12} ${r * 0.18} ${r * 0.32} ${r * 0.18}"/><path d="M${r * 0.35} ${-r * 0.3}q${r * 0.14} ${r * 0.02} ${r * 0.22} ${r * 0.14}"/></g>`;
}

/** 傷み具合に応じたひび。 */
function cracks(damage: DamageLevel, w: number, h: number, color: string, random: Random): string {
  if (damage === 0) return '';
  const lines: string[] = [];
  const count = damage === 1 ? 2 : 5;
  for (let i = 0; i < count; i++) {
    // 端から内側へ、かくかくと走らせる
    const fromTop = random() < 0.5;
    let x = range(random, -w * 0.42, w * 0.42);
    let y = fromTop ? -h / 2 : h / 2;
    let path = `M${round(x)} ${round(y)}`;
    const steps = damage === 1 ? 3 : 4;
    for (let s = 0; s < steps; s++) {
      x += range(random, -17, 17);
      y += ((fromTop ? 1 : -1) * h * range(random, 0.5, 1)) / steps;
      path += `L${round(x)} ${round(y)}`;
    }
    lines.push(`<path d="${path}"/>`);
  }
  return `<g fill="none" stroke="${color}" stroke-width="${damage === 1 ? 3.5 : 4.5}" stroke-linejoin="round" stroke-linecap="round" opacity="0.9">${lines.join('')}</g>`;
}
