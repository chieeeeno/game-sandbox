/** 「きょうの おだい」のスタンプ。朱色のはんこで、うさぎの顔が押される。 */
import type { Art } from './svg';

const RED = '#e8505b';

/** はんこの絵。原点は中心。 */
export function stampArt(): Art {
  const line = `fill="none" stroke="${RED}" stroke-linecap="round" stroke-linejoin="round"`;
  const body = `<g transform="rotate(-9)"><circle r="54" ${line} stroke-width="7"/><circle r="44" ${line} stroke-width="2.500" stroke-dasharray="1 7"/>
<path d="M-13 -13C-22 -36 -16 -43 -11 -42C-5 -41 -4 -30 -5 -16M13 -13C22 -36 16 -43 11 -42C5 -41 4 -30 5 -16" ${line} stroke-width="5.500"/><path d="M0 -16C19 -16 30 -4 30 9C30 24 18 31 0 31C-18 31 -30 24 -30 9C-30 -4 -19 -16 0 -16Z" ${line} stroke-width="5.500"/>
<g fill="${RED}"><circle cx="-11" cy="7" r="3.600"/><circle cx="11" cy="7" r="3.600"/></g><path d="M-6 14Q-3 18 0 14Q3 18 6 14" ${line} stroke-width="3.500"/></g>`;
  return { body, box: { x: -60, y: -60, w: 120, h: 120 }, unit: 100 };
}
