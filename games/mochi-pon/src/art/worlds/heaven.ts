/** 9 つめの世界「くもの うえの みやこ」の見た目。雲の海と、虹と、赤い橋の都。 */
import { createRandom, range } from '../../core/random';
import { linear, round, uid } from '../svg';
import type { WorldLook } from './look';
import { cloud, hill, hillHeight, scatter, sun, W } from './parts';

/** 雲の上の都の見た目。 */
export const HEAVEN: WorldLook = {
  sky: [[0, '#5a9bf0'], [0.4, '#9ccbff'], [0.78, '#ffe3ef'], [1, '#fff4dc']],
  stars: 0,
  celestial: () => sun('#fffdf0', '#fff0a8'),
  cloud: (variant) => cloud('#ffffff', '#dbe6ff', variant),
  scenery: { far, middle, near },
  soil: { cap: '#ffffff', capLight: '#ffffff', capInk: '#a9b3e6', soil: '#e9e6ff', soilDark: '#b9b8ec', pebble: '#ffffff', rock: ['#ffffff', '#e4e6ff', '#f4f2ff'], rockInk: '#9aa4dc', build: 'cloud' },
  decor,
  weather: { kind: 'spark', count: 26, size: [8, 20], move: 'twinkle', tints: [0xffffff, 0xfff0a0, 0xffd3e8, 0xcfeaff] },
};

/** もくもくとつらなる雲の帯。左右がつながる。 */
function bank(base: number, waves: readonly (readonly [number, number, number])[], size: number, light: string, shade: string, seed: number): string {
  const random = createRandom(seed);
  const count = Math.round(W / (size * 1.15));
  const puffs = Array.from({ length: count }, (_, i) => {
    const x = (i / count) * W;
    return [x, -hillHeight(x, base, waves), size * range(random, 0.78, 1.16)] as const;
  });
  // 左右の端の雲は、反対側にも描いてつなげる
  const ring = [...puffs, ...puffs.filter(([x]) => x < size * 2).map(([x, y, r]) => [x + W, y, r] as const), ...puffs.filter(([x]) => x > W - size * 2).map(([x, y, r]) => [x - W, y, r] as const)];
  const layer = (dy: number, shrink: number, color: string): string => `<g fill="${color}">${ring.map(([x, y, r]) => `<circle cx="${round(x)}" cy="${round(y + dy)}" r="${round(r - shrink)}"/>`).join('')}</g>`;
  return `${layer(0, 0, shade)}${layer(-size * 0.12, size * 0.16, light)}${hill(base, waves, light)}`;
}

function far(): string {
  const colors = ['#ff9aa8', '#ffc08a', '#fff0a0', '#a8e6a8', '#9fd4ff', '#c9b3ff'];
  const rainbow = `<g fill="none" stroke-width="19" opacity="0.72">${colors.map((color, i) => `<path d="M${250 + i * 18} 30A${560 - i * 18} ${540 - i * 18} 0 0 1 ${1370 - i * 18} 30" stroke="${color}"/>`).join('')}</g>`;
  const id = uid('q');
  // 雲の海から頭を出した富士山
  const fuji = `<defs>${linear(id, [[0, '#8fb0ea'], [1, '#c9dcff']])}</defs><path d="M1540 30Q1700 -170 1800 -330Q1830 -356 1860 -350T1916 -330Q2020 -170 2180 30Z" fill="url(#${id})"/><path d="M1800 -330Q1830 -356 1860 -350T1916 -330L1956 -262L1930 -276L1908 -240L1880 -274L1852 -232L1824 -272L1796 -244L1762 -262Z" fill="#fff"/>`;
  return `${rainbow}${fuji}${bank(120, [[22, 3, 0.4], [10, 7, 1.1]], 74, '#fbf3ff', '#d3ddff', 137)}`;
}

/** 朱塗りの御殿。 */
function shrine(x: number, y: number, s: number): string {
  const pillars = [-88, -44, 44, 88].map((px) => `<rect x="${px - 6}" y="-62" width="12" height="66" fill="#e2574c"/>`).join('');
  return `<g transform="translate(${x} ${round(y)}) scale(${s})"><rect x="-104" y="-58" width="208" height="62" fill="#fff6e6"/>${pillars}<rect x="-26" y="-48" width="52" height="52" fill="#ffd98a"/><path d="M0 -48V4M-26 -24H26" stroke="#d99a4e" stroke-width="4"/><path d="M-154 -52Q-108 -66 -86 -104H86Q108 -66 154 -52Q80 -64 0 -64T-154 -52Z" fill="#5a6fc4"/><path d="M-142 -55Q-104 -68 -84 -104H84Q104 -68 142 -55" fill="none" stroke="#ffd45e" stroke-width="6"/><path d="M-86 -104Q0 -134 86 -104Z" fill="#6f84d8"/><path d="M-92 -106Q0 -136 92 -106" fill="none" stroke="#ffd45e" stroke-width="7" stroke-linecap="round"/><circle cy="-126" r="9" fill="#ffd45e"/></g>`;
}

function middle(): string {
  const waves = [[24, 3, 1.3], [12, 5, 0.2]] as const;
  const at = (x: number): number => -hillHeight(x, 138, waves);
  const homes = [[430, 1], [1230, 1.25], [2010, 0.92]] as const;
  const bridge = (from: number, to: number): string => {
    const [y0, y1] = [at(from) - 6, at(to) - 6];
    const mid = (from + to) / 2;
    const top = Math.min(y0, y1) - 74;
    const curve = (dy: number): string => `M${from} ${round(y0 + dy)}Q${mid} ${round(top + dy - 30)} ${to} ${round(y1 + dy)}`;
    const posts = [0.12, 0.3, 0.5, 0.7, 0.88].map((t) => {
      const x = from + (to - from) * t;
      const y = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * (top - 30) + t * t * y1;
      return `M${round(x)} ${round(y)}v-30`;
    }).join('');
    return `<path d="${curve(0)}" fill="none" stroke="#a8403c" stroke-width="16" stroke-linecap="round"/><path d="${curve(-4)}" fill="none" stroke="#f0776a" stroke-width="8" stroke-linecap="round"/><path d="${posts}" stroke="#e2574c" stroke-width="7"/><path d="${curve(-30)}" fill="none" stroke="#e2574c" stroke-width="6" stroke-linecap="round"/>`;
  };
  // 空に浮いた、小さな松の島
  const isle = (x: number, y: number, s: number): string => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-70 0Q-48 44 0 62Q48 44 70 0Z" fill="#b7a8dc"/><path d="M-76 2Q-56 -18 -34 -8Q-14 -24 8 -10Q30 -24 48 -8Q70 -14 76 2Q0 20 -76 2Z" fill="#a9dc8c"/><path d="M-6 -8Q-2 -36 12 -54" stroke="#8a5d43" stroke-width="8" fill="none" stroke-linecap="round"/><g fill="#5fae6e"><ellipse cx="16" cy="-62" rx="34" ry="15"/><ellipse cx="-16" cy="-42" rx="25" ry="12"/></g></g>`;
  return `${isle(800, -330, 0.9)}${isle(1660, -360, 1.1)}${bridge(560, 1080)}${bridge(1400, 1880)}${homes.map(([x, s]) => shrine(x, at(x) - 12, s)).join('')}${bank(138, waves, 58, '#eff3ff', '#c6d4fb', 139)}`;
}

/** 空を泳ぐ、こいのぼり。 */
function carp(x: number, y: number, s: number, color: string, light: string): string {
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-70 -15C-30 -26 30 -22 62 -12L92 -26L84 0L92 26L62 12C30 22 -30 26 -70 15Q-78 0 -70 -15Z" fill="${color}"/><g fill="none" stroke="${light}" stroke-width="5"><path d="M-24 -16a16 16 0 0 1 0 32M2 -16a16 16 0 0 1 0 32M28 -14a14 14 0 0 1 0 28"/></g><circle cx="-50" cy="-4" r="9" fill="#fff"/><circle cx="-51" cy="-4" r="4.500" fill="#33304a"/><ellipse cx="-71" cy="0" rx="5" ry="14" fill="#fff"/></g>`;
}

function near(): string {
  const waves = [[16, 2, 0.8], [9, 5, 2.2]] as const;
  const random = createRandom(149);
  const pole = (x: number): string => {
    const y = -hillHeight(x, 54, waves);
    return `<g><path d="M${x} ${round(y + 20)}V${round(y - 208)}" stroke="#b98a5e" stroke-width="8" stroke-linecap="round"/><circle cx="${x}" cy="${round(y - 212)}" r="9" fill="#ffd45e"/>${carp(x + 78, round(y - 182), 0.86, '#5f86d8', '#cfe0ff')}${carp(x + 70, round(y - 130), 0.72, '#f0726a', '#ffd6d0')}</g>`;
  };
  const stars = scatter(9, random, (x, r) => {
    const y = round(-hillHeight(x, 54, waves) - range(r, 6, 30));
    return `<path d="M${x} ${y - 16}l5 11 11 5 -11 5 -5 11 -5 -11 -11 -5 11 -5z" fill="#fff0a0" opacity="0.9"/>`;
  });
  return `${pole(330)}${pole(1500)}${bank(54, waves, 44, '#dfe8ff', '#bccbf8', 151)}${stars}`;
}

function decor(variant: number): string {
  const puff = (x: number, s: number): string => `<g transform="translate(${x} 0) scale(${s})"><g fill="#fff" stroke="#a9b3e6" stroke-width="5"><circle cx="-18" cy="-8" r="14"/><circle cx="18" cy="-8" r="14"/><circle cy="-18" r="18"/></g><g fill="#fff"><circle cx="-18" cy="-8" r="12"/><circle cx="18" cy="-8" r="12"/><circle cy="-18" r="16"/><rect x="-30" y="-8" width="60" height="16"/></g><path d="M-8 -16c-2 -10 12 -12 13 -3c0 7 -8 7 -8 1" fill="none" stroke="#c6cdf2" stroke-width="4" stroke-linecap="round"/></g>`;
  const star = '<path d="M0 -46L7 -31L24 -29L12 -17L15 0L0 -8L-15 0L-12 -17L-24 -29L-7 -31Z" fill="#ffe27a" stroke="#c9963a" stroke-width="3.500" stroke-linejoin="round"/><g fill="#43291f"><circle cx="-6" cy="-21" r="2.400"/><circle cx="6" cy="-21" r="2.400"/></g><path d="M-3.500 -15q3.500 3 7 0" fill="none" stroke="#43291f" stroke-width="2" stroke-linecap="round"/>';
  const pinwheel = `<path d="M0 6V-52" stroke="#a9764b" stroke-width="5" stroke-linecap="round"/><g transform="translate(0 -56)" stroke="#7a5a8c" stroke-width="3" stroke-linejoin="round">${[0, 90, 180, 270].map((a, i) => `<path d="M0 0C4 -18 20 -24 28 -18C24 -8 14 0 0 0Z" transform="rotate(${a})" fill="${['#ff9fb5', '#ffe27a', '#9fd8ff', '#b7e6a0'][i]}"/>`).join('')}<circle r="5" fill="#fff"/></g>`;
  return [puff(0, 1), `${puff(-14, 0.8)}${puff(20, 0.6)}`, star, pinwheel][variant % 4]!;
}
