/** 5 つめの世界「もみじの やまざと」の見た目。紅葉の山と、わらぶきの村。 */
import { createRandom, range } from '../../core/random';
import type { Random } from '../../core/random';
import { linear, round, uid } from '../svg';
import type { WorldLook } from './look';
import { cloud, hill, hillHeight, maple, scatter, sun, W } from './parts';

/** 紅葉の山里の見た目。 */
export const AUTUMN: WorldLook = {
  sky: [[0, '#f2a65e'], [0.38, '#fbc98a'], [0.75, '#ffe7c0'], [1, '#fff6e0']],
  stars: 0,
  celestial: () => sun('#fff3cf', '#ffd27a'),
  cloud: (variant) => cloud('#fff8ec', '#fbdcb4', variant),
  scenery: { far, middle, near },
  soil: { cap: '#e9b44c', capLight: '#ffdc86', capInk: '#a8711f', soil: '#c08a5c', soilDark: '#95633f', pebble: '#a87349', rock: ['#cdbfae', '#bfb09f', '#dccfbe'], rockInk: '#7a6752' },
  decor,
  weather: { kind: 'maple', count: 20, size: [14, 27], move: 'flutter', tints: [0xf2643d, 0xf8a13f, 0xf6c84f, 0xe84a3a] },
};

/** 紅葉した木の色。明るい所と、地の色。 */
const LEAVES = [['#ff9a62', '#e8623c'], ['#ffc766', '#f09a35'], ['#ffe07a', '#ecb83c'], ['#f58a5a', '#cf4a35']] as const;

/** 丸くこんもりした、紅葉の木。 */
function tree(x: number, y: number, s: number, random: Random): string {
  const [light, base] = LEAVES[Math.floor(random() * LEAVES.length)]!;
  return `<g transform="translate(${x} ${round(y)}) scale(${round(s)})"><path d="M-7 6Q-3 -28 -5 -52H6Q4 -26 9 6Z" fill="#8a5d43"/><g fill="${base}"><circle cx="-30" cy="-60" r="29"/><circle cx="30" cy="-62" r="30"/><circle cy="-92" r="35"/><circle cy="-56" r="31"/></g><g fill="${light}"><circle cx="-28" cy="-70" r="20"/><circle cx="18" cy="-76" r="22"/><circle cx="-4" cy="-101" r="24"/></g><g fill="#fff3cf" opacity="0.7"><circle cx="-34" cy="-78" r="4"/><circle cx="-8" cy="-112" r="5"/><circle cx="26" cy="-86" r="4"/></g></g>`;
}

function far(): string {
  const id = uid('q');
  const random = createRandom(61);
  // 奥の山は、色づいた木々がまだら模様に見える
  const peak = (x: number, w: number, h: number, top: string, bottom: string): string => {
    const g = uid('r');
    const outline = `M${round(Math.max(0, x - w))} 30C${round(x - w * 0.5)} ${round(-h * 0.35)} ${round(x - w * 0.28)} ${-h} ${x} ${-h}C${round(x + w * 0.28)} ${-h} ${round(x + w * 0.5)} ${round(-h * 0.35)} ${round(Math.min(W, x + w))} 30Z`;
    // 下へ行くほど広く、丸い木立のかたまりを散らす
    const patches = Array.from({ length: 30 }, (_, i) => {
      const t = (i + 1) / 31;
      const [px, py] = [round(x + range(random, -0.8, 0.8) * w * t), round(-h * (1 - t * 0.9) + 24)];
      return `<path d="M${px - 30} ${py}q3 -15 16 -13q9 -13 21 -3q15 -3 17 16z" fill="${['#ffcf73', '#e8683f', '#f3a144'][Math.floor(random() * 3)]}" opacity="0.55"/>`;
    }).join('');
    return `<defs>${linear(g, [[0, top], [1, bottom]])}<clipPath id="${g}c"><path d="${outline}"/></clipPath></defs><path d="${outline}" fill="url(#${g})"/><g clip-path="url(#${g}c)">${patches}</g>`;
  };
  return `<defs>${linear(id, [[0, '#d9a0a8'], [1, '#f3c9a8']])}</defs><path d="M0 30V-210Q240 -330 480 -250T980 -290T1500 -240T2020 -310T${W} -210V30Z" fill="url(#${id})"/>${peak(420, 420, 380, '#e88a55', '#f7bd74')}${peak(1260, 520, 450, '#de7a4e', '#f5b06a')}${peak(2000, 390, 350, '#ec955a', '#f9c67d')}${hill(118, [[26, 3, 0.9], [12, 8, 0.4]], '#f2b862')}`;
}

/** わらぶき屋根の家。軒に、干し柿をつるしている。 */
function cottage(x: number, y: number, s: number): string {
  const persimmon = [-52, -34, -16, 16, 34, 52].map((px, i) => `<path d="M${px} -46v${10 + (i % 2) * 7}" stroke="#7a5236" stroke-width="2.500"/><circle cx="${px}" cy="${-32 + (i % 2) * 7}" r="6" fill="#f2803a"/>`).join('');
  return `<g transform="translate(${x} ${round(y)}) scale(${s})"><rect x="-66" y="-50" width="132" height="54" fill="#f3dfbd"/><path d="M-66 -50H66M-66 -22H66M-34 -50V4M34 -50V4" stroke="#8a5d43" stroke-width="6"/><rect x="-22" y="-40" width="44" height="44" fill="#6d4a37"/><path d="M-22 -18H22M0 -40V4" stroke="#8f6549" stroke-width="4"/><g fill="#ffd98a"><rect x="-58" y="-44" width="18" height="16" rx="2"/><rect x="40" y="-44" width="18" height="16" rx="2"/></g><path d="M-98 -42C-70 -70 -48 -128 -36 -138H36C48 -128 70 -70 98 -42Q50 -52 0 -52T-98 -42Z" fill="#c9995a"/><path d="M-70 -62Q-46 -100 -32 -128M-34 -58Q-22 -96 -14 -130M0 -56V-132M34 -58Q22 -96 14 -130M70 -62Q46 -100 32 -128" fill="none" stroke="#a87a3f" stroke-width="4" stroke-linecap="round"/><rect x="-42" y="-146" width="84" height="14" rx="6" fill="#8d6437"/>${persimmon}</g>`;
}

function middle(): string {
  const waves = [[30, 3, 1.6], [13, 5, 0.7]] as const;
  const random = createRandom(67);
  const homes = [520, 1420, 2060];
  const houses = homes.map((x, i) => cottage(x, -hillHeight(x, 146, waves) + 12, [1.05, 1.2, 0.95][i]!)).join('');
  const trees = scatter(14, random, (x, r) => (homes.some((h) => Math.abs(h - x) < 118) ? '' : tree(x, -hillHeight(x, 146, waves) + 12, range(r, 0.85, 1.35), r)));
  // 刈り入れのすんだ田んぼに、稲を干している
  const rack = (x: number): string => {
    const y = -hillHeight(x, 146, waves) + 40;
    return `<g transform="translate(${x} ${round(y)})"><path d="M-62 4V-34M62 4V-34M-70 -30H70" stroke="#8a5d43" stroke-width="6" stroke-linecap="round"/><g fill="#f6d26a" stroke="#c9983a" stroke-width="3">${[-52, -31, -10, 11, 32, 53].map((px) => `<path d="M${px - 11} -34H${px + 11}L${px + 8} -4H${px - 8}Z"/>`).join('')}</g></g>`;
  };
  return `${trees}${hill(146, waves, '#f0c45c')}${houses}${rack(900)}${rack(1720)}${rack(210)}`;
}

/** 麦わら帽子のかかし。 */
function scarecrow(x: number, y: number): string {
  return `<g transform="translate(${x} ${round(y)})"><path d="M0 8V-86M-52 -66H52" stroke="#9a6a42" stroke-width="8" stroke-linecap="round"/><path d="M-46 -78H46V-56L24 -50L28 -14H-28L-24 -50L-46 -56Z" fill="#5f8fc4"/><path d="M-28 -34H28" stroke="#fff" stroke-width="5" opacity="0.7"/><circle cy="-98" r="23" fill="#fbe6c2"/><g stroke="#7a5236" stroke-width="3.500" fill="none" stroke-linecap="round"><path d="M-13 -102l7 4M13 -102l-7 4M0 -98v7M-8 -86q8 6 16 0"/></g><path d="M-44 -108Q0 -122 44 -108Q36 -100 0 -106Q-36 -100 -44 -108Z" fill="#e2ab4e"/><path d="M-22 -110Q-18 -134 0 -134Q18 -134 22 -110Q0 -118 -22 -110Z" fill="#f0c36a"/><path d="M-22 -112Q0 -120 22 -112" fill="none" stroke="#d9534a" stroke-width="5"/></g>`;
}

function near(): string {
  const waves = [[18, 2, 1.1], [11, 5, 2.1]] as const;
  const random = createRandom(71);
  const at = (x: number): number => -hillHeight(x, 58, waves);
  const taken = [760, 1640];
  const piles = scatter(11, random, (x, r) => {
    if (taken.some((t) => Math.abs(t - x) < 110)) return '';
    const s = range(r, 0.8, 1.25);
    const leaf = (lx: number, ly: number, a: number, i: number): string => `<g transform="translate(${lx} ${ly}) rotate(${a})">${maple(0.3, ['#f2643d', '#f8a13f', '#e84a3a', '#f6c84f'][i % 4]!)}</g>`;
    return `<g transform="translate(${x} ${round(at(x) + 12)}) scale(${round(s)})"><path d="M-62 6Q-46 -30 0 -36T62 6Z" fill="#e8893f"/><path d="M-40 2Q-20 -22 14 -24T52 4Z" fill="#f5ad4e"/>${leaf(-30, -14, -20, 0)}${leaf(4, -30, 14, 1)}${leaf(32, -14, 40, 2)}${leaf(-6, -8, 70, 3)}</g>`;
  });
  // 穂の出たすすき
  const grass = scatter(22, random, (x, r) => {
    const y = round(at(x) + 8);
    const lean = range(r, 8, 24);
    const h = range(r, 54, 88);
    return `<path d="M${x} ${y}q${round(lean * 0.3)} ${round(-h * 0.6)} ${round(lean)} ${round(-h)}" stroke="#c4913f" stroke-width="4" fill="none"/><path d="M${round(x + lean)} ${round(y - h)}q${round(lean * 0.5)} 8 ${round(lean * 0.9)} 26" stroke="#fff1cd" stroke-width="8" fill="none" stroke-linecap="round" opacity="0.95"/>`;
  });
  return `${grass}${scarecrow(760, at(760) + 10)}${scarecrow(1640, at(1640) + 10)}${hill(58, waves, '#dd9b45')}${piles}`;
}

function decor(variant: number): string {
  const leaf = (x: number, y: number, a: number, s: number, color: string): string => `<g transform="translate(${x} ${y}) rotate(${a})">${maple(s, color)}</g>`;
  const grass = [[-14, 24, -10], [0, 34, 4], [13, 26, 12]].map(([x, h, lean]) => `<path d="M${x! - 5} 4Q${x! + lean! * 0.3} ${-h! * 0.5} ${x! + lean!} ${-h!}Q${x! + 6} ${-h! * 0.4} ${x! + 5} 4Z" fill="#f1c662" stroke="#a8711f" stroke-width="3" stroke-linejoin="round"/>`).join('');
  const acorn = (x: number, a: number): string => `<g transform="translate(${x} -12) rotate(${a})" stroke="#6b4122" stroke-width="3" stroke-linejoin="round"><path d="M-10 -2Q-10 14 0 18Q10 14 10 -2Z" fill="#d18a45"/><path d="M-13 -2Q-12 -13 0 -14Q12 -13 13 -2Z" fill="#8a5a35"/><path d="M0 -14v-6"/></g>`;
  const shroom = (x: number, s: number, cap: string): string => `<g transform="translate(${x} 0) scale(${s})" stroke="#6b4122" stroke-width="3.500" stroke-linejoin="round"><path d="M-9 4Q-6 -14 -7 -26H7Q6 -14 9 4Z" fill="#fff3da"/><path d="M-26 -24Q-24 -48 0 -50Q24 -48 26 -24Q0 -16 -26 -24Z" fill="${cap}"/></g><g fill="#fff6e0"><circle cx="${x - 8 * s}" cy="${-34 * s}" r="${4 * s}"/><circle cx="${x + 9 * s}" cy="${-38 * s}" r="${3.4 * s}"/></g>`;
  return [`${grass}${leaf(24, -8, 20, 0.26, '#f2643d')}`, `${leaf(-18, -10, -16, 0.34, '#f8a13f')}${leaf(14, -8, 24, 0.3, '#e84a3a')}`, `${acorn(-12, -24)}${acorn(14, 18)}${grass}`, `${shroom(-10, 1, '#e8694a')}${shroom(20, 0.66, '#f0a04a')}`][variant % 4]!;
}
