/** スタンプカードの、できた印。赤いインクで押した、ねこのはんこ。 */
import { toDataUrl } from './svg';
import type { Art } from './svg';

const RED = '#ef4f62';

/** はんこの絵。半径 50 目盛りで描く。 */
export function stampArt(): Art {
  const line = `fill="none" stroke="${RED}" stroke-linecap="round" stroke-linejoin="round"`;
  return {
    body: `<g opacity="0.92"><circle r="45" fill="#fff" fill-opacity="0.5" stroke="${RED}" stroke-width="6"/><circle r="37" ${line} stroke-width="2.500" stroke-dasharray="5 5"/>
<path d="M-23 -6L-23 -27L-10 -19H10L23 -27V-6C28 14 15 25 0 25C-15 25 -28 14 -23 -6Z" fill="${RED}" fill-opacity="0.2" stroke="${RED}" stroke-width="5" stroke-linejoin="round"/>
<path d="M-15 0Q-10 -9 -5 0M5 0Q10 -9 15 0M-7 9Q-3.500 14 0 9Q3.500 14 7 9" ${line} stroke-width="4.500"/><path d="M-32 4L-24 5M-31 13L-23 11M32 4L24 5M31 13L23 11" ${line} stroke-width="3"/></g>`,
    box: { x: -50, y: -50, w: 100, h: 100 },
    unit: 100,
  };
}

let url: string | null = null;

/** はんこの絵を、img に渡せる URL にする。 */
export function stampImage(): string {
  return (url ??= toDataUrl(stampArt(), 160));
}
