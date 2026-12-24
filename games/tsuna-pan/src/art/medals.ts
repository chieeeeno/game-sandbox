/** ランクのメダル。上へ行くほど、色と飾りが豪華になる。半径 100 目盛りで描く。 */
import { linear, round, toDataUrl, uid } from './svg';
import type { Art } from './svg';

/** まんなかの絵。 */
type Emblem = 'pin' | 'loaf' | 'hat' | 'crown';

interface Medal {
  /** 上の色・下の色・ふち。 */
  readonly metal: readonly [string, string, string];
  readonly ribbon: readonly [string, string];
  readonly emblem: Emblem;
  /** 上に並ぶ星の数。 */
  readonly stars: number;
  /** 左右の月桂樹。 */
  readonly laurel: boolean;
}

/** ranks.ts の順と同じ。 */
const MEDALS: readonly Medal[] = [
  { metal: ['#f3d6ac', '#d9a870', '#8a5a34'], ribbon: ['#c9b39a', '#a58d74'], emblem: 'pin', stars: 0, laurel: false },
  { metal: ['#ffcf9e', '#e08f52', '#8a4a24'], ribbon: ['#9ad67e', '#68ad55'], emblem: 'pin', stars: 1, laurel: false },
  { metal: ['#ffc594', '#d97f45', '#83431f'], ribbon: ['#7fc4f5', '#4c97cf'], emblem: 'loaf', stars: 0, laurel: false },
  { metal: ['#ffb98a', '#cf6d3d', '#7a3a1c'], ribbon: ['#ff9a86', '#df6558'], emblem: 'loaf', stars: 1, laurel: false },
  { metal: ['#ffffff', '#b8c6d6', '#5d6c80'], ribbon: ['#7fc4f5', '#4c97cf'], emblem: 'loaf', stars: 2, laurel: false },
  { metal: ['#ffffff', '#a9c4e6', '#4e6a90'], ribbon: ['#ff8fae', '#dd5f85'], emblem: 'hat', stars: 1, laurel: false },
  { metal: ['#fff3b0', '#f6b92c', '#94600f'], ribbon: ['#ff7f86', '#d94e5a'], emblem: 'hat', stars: 2, laurel: false },
  { metal: ['#fff3b0', '#ffae1f', '#94560c'], ribbon: ['#b28cf0', '#8560c8'], emblem: 'hat', stars: 3, laurel: true },
  { metal: ['#ffffff', '#ffb3d1', '#a14a78'], ribbon: ['#ffd13d', '#e79a2c'], emblem: 'crown', stars: 2, laurel: true },
  { metal: ['#fffbe0', '#ffd13d', '#8a5a12'], ribbon: ['#ff7f86', '#7fc4f5'], emblem: 'crown', stars: 3, laurel: true },
];

/** クッキーのようにぎざぎざした、丸いふち。 */
const COOKIE = (() => {
  const count = 14;
  const p = (i: number, r: number): string => `${round(Math.cos((i / count) * Math.PI * 2) * r)} ${round(Math.sin((i / count) * Math.PI * 2) * r)}`;
  return `M${p(0, 62)}${Array.from({ length: count }, (_, i) => `Q${p(i + 0.5, 78)} ${p(i + 1, 62)}`).join('')}Z`;
})();

const STAR = 'M0 -15L4.400 -5L15 -4L7 3.200L9.500 14L0 8L-9.500 14L-7 3.200L-15 -4L-4.400 -5Z';

function emblem(kind: Emblem, line: string): string {
  const stroke = `stroke="${line}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`;
  switch (kind) {
    case 'pin':
      return `<g transform="rotate(-38)"><path d="M-46 0H46" fill="none" stroke="${line}" stroke-width="16" stroke-linecap="round"/><path d="M-46 0H46" fill="none" stroke="#c98a48" stroke-width="6" stroke-linecap="round"/><rect x="-28" y="-13" width="56" height="26" rx="8" fill="#f0c48a" ${stroke}/><path d="M-18 -5H14" stroke="#fff3d6" stroke-width="5" stroke-linecap="round"/></g>`;
    case 'loaf':
      return `<path d="M-30 30V0C-46 -8 -40 -34 -20 -34H20C40 -34 46 -8 30 0V30Z" fill="#f3b86a" ${stroke}/><path d="M-20 22V-4C-32 -10 -26 -25 -14 -25H14C26 -25 32 -10 20 -4V22Z" fill="#ffe9bf"/><path d="M-9 4v5M9 4v5M-5 14q5 5 10 0" fill="none" stroke="${line}" stroke-width="4.500" stroke-linecap="round"/>`;
    case 'hat':
      return `<path d="M-26 6C-48 0 -46 -30 -24 -30C-20 -46 20 -46 24 -30C46 -30 48 0 26 6L24 30H-24Z" fill="#fffdf8" ${stroke}/><path d="M-24 16H24" stroke="#ff8f94" stroke-width="9"/><path d="M-10 4V-12M10 4V-12" stroke="#e3d3c0" stroke-width="5" stroke-linecap="round"/>`;
    case 'crown':
      return `<path d="M-36 26L-42 -18L-20 -2L0 -36L20 -2L42 -18L36 26Z" fill="#ffd13d" ${stroke}/><path d="M-32 16H32" stroke="#e79a2c" stroke-width="7"/><g fill="#ff5f73" stroke="${line}" stroke-width="3.500"><circle cx="0" cy="4" r="6"/><circle cx="-42" cy="-20" r="5"/><circle cx="42" cy="-20" r="5"/><circle cx="0" cy="-38" r="5"/></g>`;
  }
}

/** メダルの絵。rank は、下から何番目の称号か。 */
export function medalArt(rank: number): Art {
  const { metal: [light, dark, line], ribbon, emblem: kind, stars, laurel } = MEDALS[rank]!;
  const id = uid('m');
  const tail = (side: 1 | -1, fill: string): string => `<path d="M${side * 8} 40L${side * 50} 96L${side * 34} 94L${side * 26} 110L${side * -8} 58Z" fill="${fill}" stroke="${line}" stroke-width="6" stroke-linejoin="round"/>`;
  const leaves = [-32, -5, 22, 48].map((angle, i) => `<ellipse cx="${round(-Math.cos((angle * Math.PI) / 180) * 86)}" cy="${round(-Math.sin((angle * Math.PI) / 180) * -86)}" rx="${17 - i}" ry="8.500" transform="rotate(${-angle - 68} ${round(-Math.cos((angle * Math.PI) / 180) * 86)} ${round(-Math.sin((angle * Math.PI) / 180) * -86)})" fill="#8fd45f" stroke="#4f7d2e" stroke-width="5"/>`).join('');
  const top = Array.from({ length: stars }, (_, i) => {
    const angle = (i - (stars - 1) / 2) * 0.46;
    return `<g transform="translate(${round(Math.sin(angle) * 78)} ${round(-Math.cos(angle) * 78)}) rotate(${round(angle * 57)})"><path d="${STAR}" fill="#ffe66b" stroke="${line}" stroke-width="5" stroke-linejoin="round"/></g>`;
  }).join('');
  return {
    body: `<defs>${linear(id, [[0, light], [1, dark]])}</defs>${tail(1, ribbon[1])}${tail(-1, ribbon[0])}${laurel ? `${leaves}<g transform="scale(-1 1)">${leaves}</g>` : ''}<path d="${COOKIE}" fill="url(#${id})" stroke="${line}" stroke-width="7" stroke-linejoin="round"/><circle r="52" fill="none" stroke="#fff" stroke-width="5" opacity="0.65"/>${emblem(kind, line)}${top}`,
    box: { x: -112, y: -104, w: 224, h: 220 },
    unit: 100,
  };
}

const cache = new Map<number, string>();

/** メダルの絵を、img に渡せる URL にする。 */
export function medalImage(rank: number): string {
  let url = cache.get(rank);
  if (!url) cache.set(rank, (url = toDataUrl(medalArt(rank), 200)));
  return url;
}

/** 用意してあるメダルの数。 */
export const MEDAL_COUNT = MEDALS.length;
