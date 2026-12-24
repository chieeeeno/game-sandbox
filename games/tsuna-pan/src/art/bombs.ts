/** ボムのイラスト。ポップコーンの入った、まるい入れ物。半径 100 目盛りで描く。 */
import type { BombKind } from '../game/board';
import { eyes, mouth } from './faceParts';
import { INK, uid } from './svg';
import type { Art } from './svg';

/** 入れ物の色。しましまの濃い方。 */
const STRIPE: Readonly<Record<BombKind, string>> = { corn: '#f2505f', clock: '#3fa3e0', coin: '#f0a21c', star: '#a06be0' };

const puff = (x: number, y: number, r: number, turn: number): string => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${r / 40})"><path d="M-8 34C-40 38 -48 8 -26 -4C-40 -34 -6 -48 6 -28C28 -46 50 -18 32 0C50 18 28 44 8 28Z" fill="#fffbe6" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/><path d="M-14 2Q-4 -8 4 2Q12 -6 18 4" fill="none" stroke="#f2c94c" stroke-width="7" stroke-linecap="round"/></g>`;

/** 胸につける、中身の印。 */
function badge(kind: BombKind): string {
  const plate = `<circle cx="0" cy="64" r="25" fill="#fff" stroke="${INK}" stroke-width="6"/>`;
  switch (kind) {
    case 'corn':
      return '';
    case 'clock':
      return `${plate}<path d="M0 50V65L10 72" fill="none" stroke="#2f86c4" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'coin':
      return `<circle cx="0" cy="64" r="25" fill="#ffd24a" stroke="${INK}" stroke-width="6"/><path d="M-11 68C-14 54 -6 50 0 51C6 50 14 54 11 68C10 74 -10 74 -11 68Z" fill="#c97f1a"/>`;
    case 'star':
      return `${plate}<path d="M0 47L5.500 58.500L18 59.500L8.500 68L11.500 80L0 73.500L-11.500 80L-8.500 68L-18 59.500L-5.500 58.500Z" fill="#ffd13d" stroke="#c98a1e" stroke-width="3" stroke-linejoin="round"/>`;
  }
}

/** ボムの絵。r は、盤面での半径。 */
export function bombArt(kind: BombKind, r = 0.6): Art {
  const id = uid('b');
  const cup = 'M-97 -8C-80 4 80 4 97 -8C104 46 72 95 0 95C-72 95 -104 46 -97 -8Z';
  const face = kind === 'corn' ? `${eyes(30, 34, { rx: 12, ry: 15 })}${mouth(54, 'smile')}` : `${eyes(34, 22, { rx: 11, ry: 14 })}`;
  return {
    body: `${puff(-58, -40, 36, -20)}${puff(58, -40, 36, 40)}${puff(-26, -72, 38, 15)}${puff(28, -72, 38, -30)}${puff(0, -44, 42, 70)}
<defs><clipPath id="${id}"><path d="${cup}"/></clipPath></defs><path d="${cup}" fill="#fff8ec"/><g clip-path="url(#${id})" fill="${STRIPE[kind]}"><path d="M-110 -20H-66L-46 100H-110ZM-34 -20H-2L-2 100H-18ZM32 -20H62L42 100H18Z" opacity="0"/><path d="M-104 -20H-70L-46 104H-90ZM-38 -20H-12L-8 104H-24ZM14 -20H40L26 104H10ZM72 -20H106L92 104H48Z"/></g>
<path d="M-92 8C-70 18 70 18 92 8" fill="none" stroke="#000" stroke-opacity="0.08" stroke-width="10"/><path d="${cup}" fill="none" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
<ellipse cx="0" cy="${kind === 'corn' ? 42 : 24}" rx="${kind === 'corn' ? 58 : 56}" ry="${kind === 'corn' ? 34 : 24}" fill="#fff8ec" stroke="${INK}" stroke-width="5"/>${face}${badge(kind)}`,
    box: { x: -112, y: -122, w: 224, h: 226 },
    unit: 100 / r,
  };
}
