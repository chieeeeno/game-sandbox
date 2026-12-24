/** 題名のロゴ。焼きたてのパンのような文字を、クリームの線でつなぐ。 */
import { INK } from '../art/svg';

const LETTERS = [
  { char: 'つ', x: 88, y: 170, angle: -8, top: '#ffb7a6', bottom: '#ff7f7f' },
  { char: 'な', x: 226, y: 154, angle: 5, top: '#ffb7a6', bottom: '#f96f78' },
  { char: 'パ', x: 372, y: 172, angle: -4, top: '#ffe29a', bottom: '#f0a13e' },
  { char: 'ン', x: 510, y: 154, angle: 6, top: '#ffe29a', bottom: '#eb9330' },
  { char: '！', x: 612, y: 168, angle: 9, top: '#c3efa2', bottom: '#79c653' },
] as const;

/** ロゴの SVG。 */
export function logoSvg(): string {
  const defs = LETTERS.map(({ top, bottom }, i) => `<linearGradient id="logo${i}" x1="0" y1="0" x2="0" y2="1"><stop offset=".12" stop-color="${top}"/><stop offset=".85" stop-color="${bottom}"/></linearGradient>`).join('');
  const layer = (attributes: (i: number) => string, dy = 0): string => LETTERS.map(({ char, x, y, angle }, i) => `<text x="${x}" y="${y + dy}" transform="rotate(${angle} ${x} ${y - 50})" ${attributes(i)}>${char}</text>`).join('');
  // 文字どうしをつなぐ、クリームの線
  const cream = 'M20 186Q120 214 226 188T440 190T640 176';
  return `<svg class="logo" viewBox="0 0 690 232" role="img" aria-label="つなパン！"><defs>${defs}</defs>
<g fill="none" stroke-linecap="round"><path d="${cream}" stroke="${INK}" stroke-width="30"/><path d="${cream}" stroke="#fff6d8" stroke-width="18"/><path d="${cream}" stroke="#ffd98a" stroke-width="6" stroke-dasharray="1 17"/></g>
<g font-family="'Mochiy Pop One', sans-serif" font-size="146" text-anchor="middle" stroke-linejoin="round">
${layer(() => `fill="${INK}" stroke="${INK}" stroke-width="34"`, 9)}${layer(() => 'fill="#fff" stroke="#fff" stroke-width="20"')}${layer((i) => `fill="url(#logo${i})" stroke="${INK}" stroke-width="5" paint-order="stroke"`)}</g></svg>`;
}
