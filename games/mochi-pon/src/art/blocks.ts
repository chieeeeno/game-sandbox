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
  straw: { light: '#fff0a8', base: '#f4d469', dark: '#d8a93a', ink: '#9a6f22', crack: '#8a5f1c' },
  pumpkin: { light: '#ffc35c', base: '#f7952e', dark: '#d66c18', ink: '#8c4413', crack: '#fff0b0' },
  bamboo: { light: '#c9ec8a', base: '#8fcb5a', dark: '#5f9f3f', ink: '#3f7031', crack: '#2f5a26' },
  paper: { light: '#fffdf4', base: '#fdf3da', dark: '#ecd9b4', ink: '#8a5a3a', crack: '#b98a5e' },
  coral: { light: '#ffc9c4', base: '#ff9a9a', dark: '#e56b7c', ink: '#a8405a', crack: '#8e2f4a' },
  egg: { light: '#ffffff', base: '#fff6e6', dark: '#ecd2b0', ink: '#a07a55', crack: '#f5a623' },
  cloud: { light: '#ffffff', base: '#f5f3ff', dark: '#d9d3f5', ink: '#a79bd6', crack: '#b9aee4' },
  crystal: { light: '#f1e8ff', base: '#cdb8fb', dark: '#9d86e6', ink: '#6a54b8', crack: '#ffffff' },
};

/** 素材ごとの模様。丸い物には使わない。 */
const TEXTURES: Readonly<Record<MaterialId, (w: number, h: number, random: Random) => string>> = {
  wood, ice, stone, sand, straw, bamboo, paper, coral, cloud, crystal, snow: () => '', melon, pumpkin, egg: () => '',
};

/** 光が透ける素材の、体の濃さ。 */
const OPACITY: Readonly<Partial<Record<MaterialId, number>>> = { ice: 0.88, crystal: 0.9 };

/** 積み木の絵を描く。 */
export function blockArt(material: MaterialId, shape: BlockShape, damage: DamageLevel): Art {
  const [w, h] = shape.form === 'ball' ? [shape.r * 2 * UNIT, shape.r * 2 * UNIT] : [shape.w * UNIT, shape.h * UNIT];
  const random = createRandom(Math.round(w * 7 + h * 13));
  const id = uid('b');
  const outline = outlinePath(shape, w, h);
  const skin = SKINS[material];
  const isRoof = shape.form === 'roof' && material === 'wood';
  const texture = isRoof ? tiles(w, h) : shape.form === 'ball' ? roundTexture(material, w, h) : TEXTURES[material](w, h, random);
  const colors = isRoof ? { light: '#f58d74', base: '#e8705a', dark: '#cf5445', ink: '#8c3a30', crack: '#7a2c26' } : skin;
  const body = `<defs>${linear(`${id}f`, [[0, colors.light], [0.35, colors.base], [1, colors.dark]])}<clipPath id="${id}c"><path d="${outline}"/></clipPath></defs>
<path d="${outline}" fill="url(#${id}f)"${OPACITY[material] ? ` fill-opacity="${OPACITY[material]}"` : ''}/>
<g clip-path="url(#${id}c)">${texture}${edges(shape, w, h, colors)}${cracks(damage, w, h, colors.crack, random)}</g>
<path d="${outline}" fill="none" stroke="${colors.ink}" stroke-width="${LINE}" stroke-linejoin="round"/>`;
  return { body, box: centered(w, h, 4), unit: UNIT };
}

/** 玉の模様。 */
function roundTexture(material: MaterialId, w: number, h: number): string {
  switch (material) {
    case 'melon':
      return melon(w, h);
    case 'pumpkin':
      return pumpkin(w, h);
    case 'egg':
      return eggShell(w / 2);
    default:
      return snowShade(w / 2);
  }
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

/** 束ねたわら。細い茎の向きをそろえ、縄で 2 か所しばる。 */
function straw(w: number, h: number, random: Random): string {
  const upright = h > w * 1.4;
  const [length, breadth] = upright ? [h, w] : [w, h];
  const stems = Array.from({ length: Math.round(breadth / 5) }, (_, i) => {
    const y = -breadth / 2 + 3 + i * 5 + range(random, -1.5, 1.5);
    const tone = ['#fff3b8', '#e4b949', '#c99a35'][Math.floor(random() * 3)]!;
    return `<path d="M${round(-length / 2 + range(random, 0, 26))} ${round(y)}L${round(length / 2 - range(random, 0, 26))} ${round(y + range(random, -3, 3))}" stroke="${tone}"/>`;
  }).join('');
  const rope = (x: number): string => `<path d="M${x} ${-breadth / 2 - 4}V${breadth / 2 + 4}" stroke="#a8612c" stroke-width="13"/><path d="M${x - 4} ${-breadth / 2}V${breadth / 2}" stroke="#d98f4e" stroke-width="4" stroke-dasharray="7 6"/>`;
  const ropes = length >= 100 ? rope(round(-length * 0.27)) + rope(round(length * 0.27)) : rope(0);
  return `<g fill="none" stroke-width="3" stroke-linecap="round"${upright ? ' transform="rotate(90)"' : ''}><g opacity="0.85">${stems}</g>${ropes}</g>`;
}

/** 節のある竹。細い板は 1 本の竹、太い箱は竹を並べて組む。 */
function bamboo(w: number, h: number, random: Random): string {
  const upright = h > w;
  const [length, breadth] = upright ? [h, w] : [w, h];
  const poles = Math.max(1, Math.round(breadth / 50));
  const thick = breadth / poles;
  const pole = (i: number): string => {
    const y = -breadth / 2 + thick * (i + 0.5);
    const gap = range(random, 62, 84);
    let nodes = '';
    for (let x = -length / 2 + range(random, 18, 40); x < length / 2 - 8; x += gap) {
      nodes += `<path d="M${round(x)} ${round(y - thick / 2)}v${round(thick)}" stroke="#4f8a35" stroke-width="7"/><path d="M${round(x + 5)} ${round(y - thick / 2)}v${round(thick)}" stroke="#d9f3a6" stroke-width="3.5"/>`;
    }
    const seam = i > 0 ? `<path d="M${-length / 2} ${round(y - thick / 2)}H${length / 2}" stroke="#3f7031" stroke-width="4"/>` : '';
    return `${nodes}${seam}<path d="M${round(-length / 2 + 10)} ${round(y - thick * 0.2)}H${round(length / 2 - 10)}" stroke="#eefbc9" stroke-width="5" opacity="0.7"/>`;
  };
  return `<g fill="none" stroke-linecap="round"${upright ? ' transform="rotate(90)"' : ''}>${Array.from({ length: poles }, (_, i) => pole(i)).join('')}</g>`;
}

/** 木の枠に紙を張った障子。たまに、繕った花の形の紙が張ってある。 */
function paper(w: number, h: number, random: Random): string {
  const frame = 9;
  const [columns, rows] = [Math.max(1, Math.round(w / 48)), Math.max(1, Math.round(h / 48))];
  const bars = [
    ...Array.from({ length: columns - 1 }, (_, i) => `M${round(-w / 2 + (w * (i + 1)) / columns)} ${-h / 2}V${h / 2}`),
    ...Array.from({ length: rows - 1 }, (_, i) => `M${-w / 2} ${round(-h / 2 + (h * (i + 1)) / rows)}H${w / 2}`),
  ].join('');
  const patch = Math.min(w, h) >= 40 && Math.max(w, h) >= 90
    ? `<g transform="translate(${round(range(random, -w * 0.12, w * 0.12))} ${round(range(random, -h * 0.3, h * 0.3))})" fill="#ffc9d4">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-7" rx="5.5" ry="7" transform="rotate(${a})"/>`).join('')}<circle r="3" fill="#ffe08a"/></g>`
    : '';
  return `${patch}<path d="${bars}" stroke="#c08a5a" stroke-width="4.5"/><rect x="${-w / 2 + frame / 2}" y="${-h / 2 + frame / 2}" width="${w - frame}" height="${h - frame}" fill="none" stroke="#b67a48" stroke-width="${frame}"/>`;
}

/** 小さな穴のあいた、枝もようのさんご。 */
function coral(w: number, h: number, random: Random): string {
  const pores = Array.from({ length: Math.max(4, Math.round((w * h) / 900)) }, () => {
    const r = range(random, 2.5, 6);
    return `<circle cx="${round(range(random, -w / 2 + 8, w / 2 - 8))}" cy="${round(range(random, -h / 2 + 8, h / 2 - 8))}" r="${round(r)}" fill="${random() < 0.6 ? '#e36d80' : '#ffd9d4'}" opacity="0.75"/>`;
  }).join('');
  const branch = (x: number, y: number, s: number, flip: number): string => `<g transform="translate(${round(x)} ${round(y)}) scale(${round(s * flip)} ${round(s)})" fill="none" stroke="#ffc2bd" stroke-width="7" stroke-linecap="round"><path d="M0 20V-6M0 6Q-14 2 -15 -12M0 0Q12 -4 14 -18"/></g>`;
  const count = Math.max(1, Math.round(Math.max(w, h) / 90));
  const branches = Math.min(w, h) >= 44 ? Array.from({ length: count }, (_, i) => {
    const at = (i + 0.5) / count - 0.5;
    return w >= h ? branch(at * w, 4, Math.min(1.1, h / 50), random() < 0.5 ? -1 : 1) : branch(0, at * h, Math.min(1.1, w / 46), random() < 0.5 ? -1 : 1);
  }).join('') : '';
  return `${branches}${pores}`;
}

/** もくもくした雲。中に、渦のもようを描く。 */
function cloud(w: number, h: number, random: Random): string {
  const puffs = Array.from({ length: Math.max(3, Math.round((w + h) / 42)) }, () => {
    const r = range(random, 14, 26);
    return `<circle cx="${round(range(random, -w / 2, w / 2))}" cy="${round(range(random, -h / 2, h * 0.35))}" r="${round(r)}"/>`;
  }).join('');
  const curl = (x: number, y: number, s: number): string => `<path d="M${round(x - 16 * s)} ${round(y + 7 * s)}c${round(-3 * s)} ${round(-16 * s)} ${round(20 * s)} ${round(-20 * s)} ${round(23 * s)} ${round(-6 * s)}c${round(2 * s)} ${round(10 * s)} ${round(-13 * s)} ${round(12 * s)} ${round(-13 * s)} ${round(3 * s)}"/>`;
  const count = Math.max(1, Math.round(Math.max(w, h) / 95));
  const curls = Math.min(w, h) >= 44 ? Array.from({ length: count }, (_, i) => {
    const at = (i + 0.5) / count - 0.5;
    return w >= h ? curl(at * w, range(random, -4, 6), Math.min(1, h / 62)) : curl(0, at * h, Math.min(1, w / 56));
  }).join('') : '';
  return `<g fill="#fff" opacity="0.8">${puffs}</g><g fill="none" stroke="#c3b8ec" stroke-width="5" stroke-linecap="round">${curls}</g>`;
}

/** 面取りした水晶。星のきらめきを入れる。 */
function crystal(w: number, h: number, random: Random): string {
  const facets: string[] = [];
  const upright = h > w;
  const [length, breadth] = upright ? [h, w] : [w, h];
  for (let x = -length / 2 + range(random, 10, 40); x < length / 2; x += range(random, 46, 82)) {
    const lean = range(random, -22, 22);
    facets.push(`<path d="M${round(x)} ${-breadth / 2}L${round(x + lean)} ${breadth / 2}L${round(x + lean + range(random, 12, 26))} ${breadth / 2}L${round(x + range(random, 8, 20))} ${-breadth / 2}Z" fill="${random() < 0.5 ? '#fff' : '#a48bea'}" opacity="${round(range(random, 0.25, 0.5))}"/>`);
  }
  const star = (x: number, y: number, r: number): string => `<path d="M${round(x)} ${round(y - r)}Q${round(x + r * 0.16)} ${round(y - r * 0.16)} ${round(x + r)} ${round(y)}Q${round(x + r * 0.16)} ${round(y + r * 0.16)} ${round(x)} ${round(y + r)}Q${round(x - r * 0.16)} ${round(y + r * 0.16)} ${round(x - r)} ${round(y)}Q${round(x - r * 0.16)} ${round(y - r * 0.16)} ${round(x)} ${round(y - r)}Z" fill="#fff"/>`;
  return `<g${upright ? ' transform="rotate(90)"' : ''}>${facets.join('')}</g>${star(range(random, -w * 0.3, w * 0.3), range(random, -h * 0.25, h * 0.25), 11)}${star(range(random, -w * 0.38, w * 0.38), range(random, -h * 0.3, h * 0.3), 6)}`;
}

/** かぼちゃの、縦の溝とへた。 */
function pumpkin(w: number, h: number): string {
  const [rx, ry] = [w / 2, h / 2];
  const ribs = [-0.78, -0.4, 0.4, 0.78].map((k) => `<path d="M${round(k * rx * 0.3)} ${round(-ry * 0.86)}Q${round(k * rx * 1.42)} 0 ${round(k * rx * 0.3)} ${round(ry * 0.98)}"/>`).join('');
  return `<ellipse rx="${round(rx * 0.42)}" ry="${round(ry * 0.98)}" fill="#ffb04a" opacity="0.65"/><g fill="none" stroke="#c9601a" stroke-width="${round(rx * 0.085)}" stroke-linecap="round" opacity="0.8">${ribs}</g><ellipse cx="${round(-rx * 0.46)}" cy="${round(-ry * 0.42)}" rx="${round(rx * 0.17)}" ry="${round(ry * 0.26)}" fill="#fff" opacity="0.6" transform="rotate(24 ${round(-rx * 0.46)} ${round(-ry * 0.42)})"/>
<path d="M${round(-rx * 0.2)} ${round(-ry * 0.8)}Q0 ${round(-ry * 0.62)} ${round(rx * 0.2)} ${round(-ry * 0.8)}L${round(rx * 0.13)} ${round(-ry * 1.04)}H${round(-rx * 0.1)}Z" fill="#6f9a3e" stroke="#41662a" stroke-width="5" stroke-linejoin="round"/>`;
}

/** 温泉たまごの殻。湯けむりの印がついている。 */
function eggShell(r: number): string {
  const id = uid('s');
  const steam = (x: number, k: number): string => `<path d="M${round(x)} ${round(r * 0.12 * k)}q${round(-r * 0.12)} ${round(-r * 0.14)} 0 ${round(-r * 0.28)}t0 ${round(-r * 0.28)}"/>`;
  return `<defs>${radial(id, [[0, '#ffffff', 0], [0.7, '#f3dcc0', 0.3], [1, '#d9b387', 0.9]], 'cx="0.38" cy="0.32" r="0.78"')}</defs><circle r="${r}" fill="url(#${id})"/><ellipse cx="${round(-r * 0.36)}" cy="${round(-r * 0.46)}" rx="${round(r * 0.2)}" ry="${round(r * 0.13)}" fill="#fff" transform="rotate(-30 ${round(-r * 0.36)} ${round(-r * 0.46)})"/>
<g fill="none" stroke="#ee6b5e" stroke-width="${round(r * 0.115)}" stroke-linecap="round"><path d="M${round(-r * 0.4)} ${round(r * 0.1)}C${round(-r * 0.62)} ${round(r * 0.62)} ${round(r * 0.62)} ${round(r * 0.62)} ${round(r * 0.4)} ${round(r * 0.1)}"/>${steam(-r * 0.2, 1)}${steam(0, 0.4)}${steam(r * 0.2, 1)}</g>`;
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
