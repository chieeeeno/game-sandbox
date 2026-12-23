/** 3 つめの世界「ゆきぐにの やま」の見た目。雪山と、合掌造りの村。 */
import { createRandom, range } from '../../core/random';
import { round } from '../svg';
import type { WorldLook } from './look';
import { cloud, hill, hillHeight, pine, scatter, sun, W } from './parts';

/** 雪国の山の見た目。 */
export const SNOW: WorldLook = {
  sky: [[0, '#7fb8e3'], [0.45, '#b4d9f1'], [0.8, '#e6f2fa'], [1, '#ffe9e3']],
  stars: 0,
  celestial: () => sun('#ffffff', '#ffe3d4'),
  cloud: (variant) => cloud('#ffffff', '#d9e8f4', variant),
  scenery: { far, middle, near },
  soil: { cap: '#fbfeff', capLight: '#ffffff', capInk: '#9fc3de', soil: '#a7bdd6', soilDark: '#839cbd', pebble: '#92abc9', rock: ['#b7c3d6', '#a8b5cb', '#c6d1e0'], rockInk: '#6f82a0' },
  decor,
  weather: { kind: 'flake', count: 54, size: [3, 9], move: 'snow' },
};

function far(): string {
  const random = createRandom(9);
  const peaks = scatter(5, random, (x, r) => {
    const h = range(r, 330, 520);
    const w = h * range(r, 0.72, 0.9);
    const [l, rgt] = [Math.max(0, x - w), Math.min(W, x + w)];
    const cut = 0.42;
    const zig = `L${round(x + w * cut * 0.62)} ${round(-h * (1 - cut) - 16)}L${round(x + w * cut * 0.3)} ${round(-h * (1 - cut) + 26)}L${round(x)} ${round(-h * (1 - cut) - 10)}L${round(x - w * cut * 0.32)} ${round(-h * (1 - cut) + 24)}L${round(x - w * cut * 0.64)} ${round(-h * (1 - cut) - 12)}`;
    return `<path d="M${round(l)} 30L${x} ${round(-h)}L${round(rgt)} 30Z" fill="#9dbfe0" stroke="#9dbfe0" stroke-width="14" stroke-linejoin="round"/><path d="M${x} ${round(-h)}L${round(rgt)} 30H${x}Z" fill="#8aafd4" opacity="0.6"/><path d="M${x} ${round(-h)}L${round(x + w * cut)} ${round(-h * (1 - cut))}${zig}L${round(x - w * cut)} ${round(-h * (1 - cut))}Z" fill="#fff" stroke="#fff" stroke-width="10" stroke-linejoin="round"/>`;
  });
  return peaks + hill(100, [[28, 4, 0.5], [12, 9, 1.1]], '#c9dff0');
}

/** 合掌造りの家。 */
function farmhouse(x: number, y: number, s: number): string {
  return `<g transform="translate(${x} ${round(y)}) scale(${s})"><rect x="-54" y="-42" width="108" height="44" fill="#8d6a58"/><path d="M-78 -34L0 -146L78 -34Z" fill="#a98468"/><path d="M-84 -36L0 -156L84 -36L66 -34Q58 -48 50 -40Q42 -56 32 -46Q22 -62 10 -52Q0 -66 -10 -52Q-22 -62 -32 -46Q-42 -56 -50 -40Q-58 -48 -66 -34Z" fill="#fff"/><g fill="#ffd27a"><rect x="-36" y="-30" width="20" height="18" rx="3"/><rect x="16" y="-30" width="20" height="18" rx="3"/><rect x="-9" y="-92" width="18" height="16" rx="3"/></g><rect x="-9" y="-30" width="18" height="32" fill="#6d4c40"/></g>`;
}

function middle(): string {
  const waves = [[30, 3, 2.1], [14, 5, 0.9]] as const;
  const random = createRandom(29);
  const houses = [420, 1290, 1980].map((x, i) => farmhouse(x, -hillHeight(x, 140, waves) + 10, [1.05, 0.9, 1.15][i]!)).join('');
  const trees = scatter(15, random, (x, r) => ([420, 1290, 1980].some((h) => Math.abs(h - x) < 95) ? '' : pine(x, -hillHeight(x, 140, waves) - 24, range(r, 0.9, 1.45), '#7fb0a8', '#ffffff')));
  return trees + hill(140, waves, '#eaf4fb') + houses;
}

function near(): string {
  const waves = [[20, 2, 1.2], [13, 5, 2.8]] as const;
  const y = -hillHeight(880, 62, waves);
  const snowman = `<g transform="translate(880 ${round(y)})"><circle cy="-34" r="42" fill="#fff"/><circle cy="-96" r="31" fill="#fff"/><path d="M-30 -84Q0 -66 30 -84" stroke="#e8707c" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M16 -78l8 28" stroke="#e8707c" stroke-width="12" stroke-linecap="round"/><g fill="#5b6b86"><circle cx="-11" cy="-102" r="4"/><circle cx="11" cy="-102" r="4"/><circle cx="0" cy="-44" r="4"/><circle cx="0" cy="-24" r="4"/></g><path d="M0 -94l20 5l-20 4z" fill="#ff9f5a"/><path d="M-22 -124h44l-8 -30h-28z" fill="#6f8fc4"/></g>`;
  const random = createRandom(41);
  const mounds = scatter(9, random, (x, r) => `<ellipse cx="${x}" cy="${round(-hillHeight(x, 62, waves) + 12)}" rx="${round(range(r, 60, 110))}" ry="${round(range(r, 22, 36))}" fill="#fff"/>`);
  return snowman + hill(62, waves, '#f8fcff') + mounds;
}

function decor(variant: number): string {
  const mound = (x: number, w: number, h: number): string => `<path d="M${x - w / 2} 6Q${x - w * 0.4} ${-h} ${x} ${-h}T${x + w / 2} 6Z" fill="#fff" stroke="#9fc3de" stroke-width="4"/><path d="M${x - w * 0.2} ${-h * 0.62}q${w * 0.14} ${-h * 0.2} ${w * 0.28} ${-h * 0.05}" stroke="#d5e9f7" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  const sprig = `<path d="M0 0V-46" stroke="#8a6a55" stroke-width="5"/><g fill="#6fa98d" stroke="#3f7a68" stroke-width="3"><path d="M0 -78L20 -44H-20Z"/><path d="M0 -58L26 -18H-26Z"/></g><path d="M0 -78L10 -61Q0 -55 -10 -61Z" fill="#fff"/><path d="M-19 -29q8 7 15 0q6 7 13 0q4 5 9 1L26 -18H-26Z" fill="#fff"/>`;
  return [mound(0, 74, 20), sprig + mound(14, 50, 14), mound(-18, 50, 16) + mound(20, 64, 24), mound(0, 60, 16) + '<g fill="#e8505b" stroke="#a33a48" stroke-width="2.5"><circle cx="-10" cy="-18" r="6"/><circle cx="3" cy="-23" r="6"/></g><path d="M8 -22q14 -14 24 -4q-8 12 -24 4z" fill="#6fa98d" stroke="#3f7a68" stroke-width="3"/>'][variant % 4]!;
}
