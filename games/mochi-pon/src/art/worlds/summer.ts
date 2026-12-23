/** 4 つめの世界「なつまつりの はま」の見た目。入道雲と、海の家。 */
import { createRandom, range } from '../../core/random';
import { linear, round, uid } from '../svg';
import type { WorldLook } from './look';
import { blades, cloud, hill, hillHeight, scatter, sun, W } from './parts';

/** 夏祭りの浜の見た目。 */
export const SUMMER: WorldLook = {
  sky: [[0, '#2e9be6'], [0.45, '#6ecbf7'], [0.8, '#c4eefc'], [1, '#f3fbff']],
  stars: 0,
  celestial: () => sun('#fffce8', '#ffee9c'),
  cloud: (variant) => cloud('#ffffff', '#d3edfa', variant),
  scenery: { far, middle, near },
  soil: { cap: '#ffe3a0', capLight: '#fff5cf', capInk: '#c99a52', soil: '#efc684', soilDark: '#cc9b5c', pebble: '#dcae6d', rock: ['#f3dcc2', '#e8ccae', '#fae9d6'], rockInk: '#a9835f' },
  decor,
  weather: { kind: 'bubble', count: 15, size: [12, 34], move: 'rise' },
};

/** 水平線の高さ。遠い景色と中ほどの景色で、海の色がつながるようにそろえる。 */
const SEA_LEVEL = 190;

/** もくもくと立ちのぼる入道雲。底は水平線に隠れる。 */
function thunderhead(x: number, s: number): string {
  const puffs = [[-150, -20, 62], [-96, -70, 74], [-30, -128, 80], [40, -196, 84], [104, -122, 78], [160, -52, 66], [20, -60, 110], [-60, -10, 90], [90, -16, 92]] as const;
  const layer = (dx: number, dy: number, shrink: number, color: string): string => `<g fill="${color}">${puffs.map(([cx, cy, r]) => `<circle cx="${cx + dx}" cy="${cy + dy}" r="${r - shrink}"/>`).join('')}</g>`;
  return `<g transform="translate(${x} ${-SEA_LEVEL}) scale(${s})">${layer(0, 0, 0, '#d8effb')}${layer(-7, -9, 12, '#ffffff')}</g>`;
}

function far(): string {
  const id = uid('s');
  const random = createRandom(13);
  const island = (x: number, w: number, h: number): string => `<path d="M${x - w} ${-SEA_LEVEL + 4}Q${x - w * 0.7} ${-SEA_LEVEL - h * 0.9} ${x - w * 0.2} ${-SEA_LEVEL - h}Q${x + w * 0.2} ${-SEA_LEVEL - h * 1.15} ${x + w * 0.5} ${-SEA_LEVEL - h * 0.55}T${x + w} ${-SEA_LEVEL + 4}Z" fill="#5fae9a"/><path d="M${x - w * 0.72} ${-SEA_LEVEL - h * 0.42}Q${x - w * 0.3} ${-SEA_LEVEL - h * 0.92} ${x + w * 0.05} ${-SEA_LEVEL - h * 0.96}" fill="none" stroke="#8fd0ae" stroke-width="7" stroke-linecap="round"/>`;
  const glints = Array.from({ length: 60 }, () => {
    const y = range(random, 0.05, 1);
    return `<path d="M${round(range(random, 20, W - 90))} ${round(-SEA_LEVEL + 10 + y * 150)}h${round(16 + y * 46)}"/>`;
  }).join('');
  return `<defs>${linear(id, [[0, '#2f9fd6'], [1, '#63cbe6']])}</defs>${thunderhead(420, 1.2)}${thunderhead(1130, 0.86)}${thunderhead(1830, 1.36)}<rect y="${-SEA_LEVEL}" width="${W}" height="${SEA_LEVEL + 30}" fill="url(#${id})"/><path d="M0 ${-SEA_LEVEL}H${W}" stroke="#c9f1fb" stroke-width="5"/>${island(820, 130, 54)}${island(1530, 90, 36)}<g stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.5">${glints}</g>`;
}

/** 海に立つ、赤い鳥居。 */
function seaTorii(x: number, y: number, s: number): string {
  return `<g transform="translate(${x} ${y}) scale(${s})"><g stroke="#e2574c" stroke-linecap="round"><path d="M-46 0V-112M46 0V-112" stroke-width="13"/><path d="M-58 -88H58" stroke-width="10"/></g><path d="M-80 -122Q0 -104 80 -122L76 -136Q0 -118 -76 -136Z" fill="#c9443c"/><path d="M-84 -134Q0 -116 84 -134L82 -142Q0 -126 -82 -142Z" fill="#7d3236"/><rect x="-9" y="-108" width="18" height="18" rx="2" fill="#ffd98a"/><g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.85"><path d="M-62 3h32M30 3h32"/></g></g>`;
}

/** 帆かけ舟。 */
function sailboat(x: number, y: number, s: number, sail: string): string {
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -8V-92" stroke="#8a5a3c" stroke-width="5"/><path d="M5 -90Q48 -58 46 -18H5Z" fill="${sail}"/><path d="M-5 -78Q-34 -50 -34 -18H-5Z" fill="#fff"/><path d="M-46 -12H52Q46 14 30 14H-28Q-42 12 -46 -12Z" fill="#c9764a"/><path d="M-56 16h112" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.8"/></g>`;
}

function middle(): string {
  const id = uid('m');
  const random = createRandom(37);
  // 波打ち際。左右の端で高さがそろう
  const shore = (base: number, amplitude: number, shift: number): string => {
    let d = `M0 30V${round(-base - amplitude * Math.sin(shift))}`;
    for (let x = 40; x <= W; x += 40) d += `L${x} ${round(-base - amplitude * Math.sin((x / W) * Math.PI * 12 + shift))}`;
    return `${d}V30Z`;
  };
  const waves = Array.from({ length: 22 }, () => {
    const w = range(random, 40, 90);
    return `<path d="M${round(range(random, 40, W - 160))} ${round(range(random, -122, -78))}q${round(w / 4)} -9 ${round(w / 2)} 0t${round(w / 2)} 0"/>`;
  }).join('');
  return `<defs>${linear(id, [[0, '#63cbe6'], [1, '#a5ebea']])}</defs><rect y="-140" width="${W}" height="170" fill="url(#${id})"/><g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.7">${waves}</g>${seaTorii(980, -92, 1.1)}${sailboat(330, -118, 0.85, '#ff9f8a')}${sailboat(1640, -112, 1, '#ffd66e')}${sailboat(2110, -126, 0.62, '#9fd9a8')}
<path d="${shore(64, 7, 0.6)}" fill="#fff" opacity="0.9"/><path d="${shore(54, 7, 0.6)}" fill="#ffeebf"/>`;
}

/** 砂浜にさしたパラソル。 */
function parasol(x: number, y: number, s: number, color: string): string {
  return `<g transform="translate(${x} ${round(y)}) scale(${s}) rotate(-9)"><path d="M0 6V-136" stroke="#a9764b" stroke-width="7" stroke-linecap="round"/><path d="M-84 -92Q-66 -156 0 -160Q66 -156 84 -92Q70 -104 56 -94Q42 -106 28 -95Q14 -107 0 -96Q-14 -107 -28 -95Q-42 -106 -56 -94Q-70 -104 -84 -92Z" fill="#fff"/><path d="M-28 -95Q-26 -140 0 -160Q26 -140 28 -95Q14 -107 0 -96Q-14 -107 -28 -95ZM-84 -92Q-66 -156 0 -160Q-52 -140 -56 -94Q-70 -104 -84 -92ZM84 -92Q66 -156 0 -160Q52 -140 56 -94Q70 -104 84 -92Z" fill="${color}"/><circle cy="-162" r="6" fill="${color}"/></g>`;
}

/** 氷ののぼりと提灯がゆれる、海の家。 */
function beachHut(x: number, y: number, s: number): string {
  const lantern = (lx: number, ly: number): string => `<ellipse cx="${lx}" cy="${ly}" rx="11" ry="13" fill="#ff7a62"/><ellipse cx="${lx}" cy="${ly}" rx="5" ry="13" fill="#ffb08c"/><path d="M${lx - 5} ${ly - 13}h10M${lx - 5} ${ly + 13}h10" stroke="#5b4030" stroke-width="4"/>`;
  // 「氷」の字を、筆の線で描く
  const ice = '<g fill="none" stroke="#e8505b" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M0 -22V20q0 6 -8 3"/><path d="M-22 -8H-7L-22 14"/><path d="M22 -14L8 -2M6 -4L24 16"/><path d="M-20 -22l6 6"/></g>';
  return `<g transform="translate(${x} ${round(y)}) scale(${s})"><rect x="-118" y="-116" width="236" height="118" fill="#d9a572"/><path d="M-118 -78H118M-118 -40H118" stroke="#c08a56" stroke-width="5"/><rect x="-92" y="-84" width="118" height="60" rx="5" fill="#8a5d43"/><rect x="-92" y="-30" width="118" height="12" fill="#f1cf9b"/><rect x="48" y="-88" width="48" height="90" rx="4" fill="#8a5d43"/><path d="M-146 -108L-108 -164H108L146 -108Z" fill="#7cc4c9"/><path d="M-108 -164L-124 -108M-66 -164L-74 -108M-22 -164L-24 -108M22 -164L24 -108M66 -164L74 -108" stroke="#5fa8b0" stroke-width="6"/>
<path d="M-140 -106Q-70 -84 0 -98T140 -106" fill="none" stroke="#5b4030" stroke-width="3"/>${lantern(-104, -84)}${lantern(-56, -78)}${lantern(40, -86)}${lantern(108, -88)}
<path d="M168 6V-150" stroke="#a9764b" stroke-width="7" stroke-linecap="round"/><path d="M168 -148H232V-44Q200 -34 168 -44Z" fill="#fff"/><path d="M168 -66Q184 -80 200 -66T232 -66V-44Q200 -34 168 -44Z" fill="#5bb6e6"/><g transform="translate(200 -106) scale(1.05)">${ice}</g></g>`;
}

function near(): string {
  const waves = [[16, 2, 0.4], [9, 5, 1.7]] as const;
  const random = createRandom(53);
  const at = (x: number): number => -hillHeight(x, 48, waves) + 10;
  const taken = [360, 620, 1180, 1560, 2060];
  const bush = scatter(13, random, (x, r) => {
    if (taken.some((t) => Math.abs(t - x) < 130)) return '';
    const s = round(range(r, 0.7, 1.15));
    const flower = (fx: number, fy: number): string => `<g transform="translate(${fx} ${fy})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-8" rx="6.500" ry="9" fill="#ff6f7d" transform="rotate(${a})"/>`).join('')}<circle r="4" fill="#ffe08a"/></g>`;
    return `<g transform="translate(${x} ${round(at(x))}) scale(${s})"><g fill="#4fae74"><circle cx="-26" cy="-12" r="22"/><circle cx="26" cy="-12" r="22"/><circle cy="-26" r="28"/></g><g fill="#78cc8c"><circle cx="-28" cy="-18" r="13"/><circle cx="-4" cy="-36" r="17"/></g>${flower(-14, -34)}${flower(18, -16)}</g>`;
  });
  return `${beachHut(620, at(620), 0.95)}${parasol(360, at(360), 0.92, '#ff8d80')}${parasol(1180, at(1180), 1, '#5bb6e6')}${parasol(2060, at(2060), 0.94, '#ffc541')}${bush}${hill(48, waves, '#ffe2a0')}<g transform="translate(1560 ${round(at(1560) - 6)})"><circle cy="-30" r="32" fill="#fff"/><path d="M0 -62Q-34 -30 0 2Q-14 -30 0 -62ZM0 -62Q34 -30 0 2Q14 -30 0 -62Z" fill="#ff8d80"/><path d="M-32 -30Q0 -46 32 -30" fill="none" stroke="#5bb6e6" stroke-width="8"/></g>`;
}

function decor(variant: number): string {
  const grass = blades('#8fce7c', '#4f9a5c', [16, 26, 20]);
  const shell = (x: number, color: string, ink: string): string => `<g transform="translate(${x} -10)" stroke="${ink}" stroke-width="2.500" stroke-linejoin="round"><path d="M-16 6C-20 -14 -8 -22 0 -22C8 -22 20 -14 16 6Q0 14 -16 6Z" fill="${color}"/><path d="M0 8V-20M-8 7L-11 -14M8 7L11 -14" fill="none"/></g>`;
  const star = `<path d="M-20 -14L-13 -5L-22 3L-11 2L-6 11L-2 1L9 2L2 -6L5 -16L-5 -11Z" transform="translate(6 -4) scale(1.250)" fill="#ff9f6e" stroke="#c76a3f" stroke-width="2.500" stroke-linejoin="round"/>`;
  const crab = '<g stroke="#a83a35" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"><path d="M-17 -4l-9 6M-17 -8l-11 0M17 -4l9 6M17 -8l11 0" fill="none"/><path d="M-15 -16q-13 -4 -10 -15q6 3 7 -1q6 9 6 13zM15 -16q13 -4 10 -15q-6 3 -7 -1q-6 9 -6 13z" fill="#ff7a6b"/><ellipse cy="-9" rx="18" ry="12" fill="#ff7a6b"/><path d="M-6 -20v-6M6 -20v-6" fill="none"/></g><g fill="#43291f"><circle cx="-6" cy="-27" r="3.200"/><circle cx="6" cy="-27" r="3.200"/></g><path d="M-5 -7q5 4 10 0" fill="none" stroke="#7d2622" stroke-width="2.500" stroke-linecap="round"/>';
  return [`${grass}${shell(28, '#fff1dc', '#c79f70')}`, shell(0, '#ffd0d9', '#c97f92'), star, crab][variant % 4]!;
}
