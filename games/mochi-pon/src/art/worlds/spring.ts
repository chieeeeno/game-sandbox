/** 1 つめの世界「はるの はらっぱ」の見た目。富士山と桜と五重塔。 */
import { createRandom, range } from '../../core/random';
import { linear, round, uid } from '../svg';
import type { WorldLook } from './look';
import { blades, cloud, hill, hillHeight, scatter, sun } from './parts';

/** 春の原っぱの見た目。 */
export const SPRING: WorldLook = {
  sky: [[0, '#6ec6f0'], [0.45, '#a9e0f7'], [0.8, '#e3f6fb'], [1, '#fff4dc']],
  stars: 0,
  celestial: () => sun('#fff6d0', '#ffe48a'),
  cloud: (variant) => cloud('#ffffff', '#dff1fa', variant),
  scenery: { far, middle, near },
  soil: { cap: '#93d160', capLight: '#c0ec8b', capInk: '#5c9a3c', soil: '#d8a877', soilDark: '#b98355', pebble: '#c4925f', rock: ['#c9c3bd', '#bcb5b0', '#d6d0c8'], rockInk: '#7f756f' },
  decor,
  weather: { kind: 'petal', count: 20, size: [10, 19], move: 'flutter' },
};

function cherry(x: number, y: number, s: number): string {
  return `<g transform="translate(${x} ${round(y)}) scale(${round(s)})"><path d="M-7 4Q-3 -30 -4 -52H5Q4 -28 9 4Z" fill="#a5765c"/><g fill="#ffaec4"><circle cx="-32" cy="-62" r="30"/><circle cx="30" cy="-64" r="31"/><circle cx="0" cy="-92" r="36"/><circle cx="0" cy="-58" r="32"/></g><g fill="#ffcfdc"><circle cx="-30" cy="-72" r="21"/><circle cx="20" cy="-78" r="22"/><circle cx="-4" cy="-102" r="25"/></g><g fill="#fff" opacity="0.75"><circle cx="-36" cy="-80" r="4"/><circle cx="-8" cy="-114" r="5"/><circle cx="24" cy="-90" r="4"/><circle cx="6" cy="-70" r="4"/></g></g>`;
}

function far(): string {
  const id = uid('q');
  const fuji = `<defs>${linear(id, [[0, '#8fb8de'], [1, '#c4e0f0']])}</defs><path d="M560 30Q880 -230 1010 -470Q1040 -505 1080 -500Q1120 -505 1150 -470Q1280 -230 1600 30Z" fill="url(#${id})"/>
<path d="M1010 -470Q1040 -505 1080 -500Q1120 -505 1150 -470Q1180 -410 1212 -358L1180 -376L1158 -330L1122 -372L1086 -318L1050 -372L1012 -336L988 -374L950 -358Q982 -412 1010 -470Z" fill="#fff"/>`;
  return hill(150, [[36, 3, 0.4], [16, 7, 2]], '#bfe0ec') + fuji + hill(96, [[26, 4, 1.4], [12, 9, 0.3]], '#b6dfd0');
}

function middle(): string {
  const waves = [[34, 3, 0.8], [15, 5, 2.4]] as const;
  const random = createRandom(11);
  const pagoda = '<g transform="translate(1790 -190)"><g fill="#d9705f">' + [0, 1, 2].map((i) => `<path d="M${-56 + i * 10} ${-i * 48}Q${-34 + i * 8} ${-14 - i * 48} ${-24 + i * 4} ${-20 - i * 48}H${24 - i * 4}Q${34 - i * 8} ${-14 - i * 48} ${56 - i * 10} ${-i * 48}Z"/>`).join('') + '</g><g fill="#fff1dc">' + [0, 1, 2].map((i) => `<rect x="${-24 + i * 4}" y="${-i * 48}" width="${48 - i * 8}" height="30"/>`).join('') + '</g><path d="M0 -116V-158" stroke="#d9705f" stroke-width="6"/></g>';
  const trees = scatter(11, random, (x, r) => cherry(x, -hillHeight(x, 150, waves) + 14, range(r, 0.8, 1.25)));
  return pagoda + hill(150, waves, '#bce796') + trees;
}

function near(): string {
  const waves = [[22, 2, 2.2], [13, 5, 0.6]] as const;
  const random = createRandom(23);
  const bush = scatter(12, random, (x, r) => {
    const y = -hillHeight(x, 62, waves) + 12;
    const s = range(r, 0.8, 1.35);
    return `<g transform="translate(${x} ${round(y)}) scale(${round(s)})"><g fill="#7dc65c"><circle cx="-26" cy="-14" r="22"/><circle cx="26" cy="-14" r="22"/><circle cy="-28" r="29"/></g><g fill="#9ddb78"><circle cx="-28" cy="-20" r="13"/><circle cx="-4" cy="-38" r="18"/></g></g>`;
  });
  return hill(62, waves, '#a0da78') + bush;
}

function decor(variant: number): string {
  const grass = blades('#a8dd74', '#5c9a3c', [18, 28, 22]);
  const flower = (x: number, y: number, color: string): string => `<path d="M${x} 0Q${x + 3} ${y / 2} ${x} ${y}" stroke="#5c9a3c" stroke-width="4" fill="none"/>${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="${x}" cy="${y - 8}" rx="6.4" ry="8.5" fill="${color}" stroke="#d9778f" stroke-width="2" transform="rotate(${a} ${x} ${y})"/>`).join('')}<circle cx="${x}" cy="${y}" r="5" fill="#ffd166"/>`;
  const clover = (x: number): string => `<g transform="translate(${x} -16)" fill="#7cc653" stroke="#5c9a3c" stroke-width="2.5"><circle cx="-7" cy="0" r="7"/><circle cx="7" cy="0" r="7"/><circle cx="0" cy="-10" r="7"/></g><path d="M${x} -14V2" stroke="#5c9a3c" stroke-width="3.5"/>`;
  return [grass, grass + flower(24, -36, '#ffb3c7'), clover(-14) + clover(12) + grass, grass + flower(-22, -30, '#ffffff') + flower(20, -44, '#ffd9e4')][variant % 4]!;
}
