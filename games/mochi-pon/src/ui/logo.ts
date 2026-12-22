/** 題名のロゴ。1 文字ずつ色と傾きを変え、うさぎの耳を生やす。 */
import { INK } from '../art/svg';

const LETTERS = [
  { char: 'も', x: 92, y: 168, angle: -7, top: '#ffb3c6', bottom: '#ff7d9d' },
  { char: 'ち', x: 226, y: 152, angle: 4, top: '#ffe08a', bottom: '#ffb52e' },
  { char: 'ぽ', x: 364, y: 172, angle: -4, top: '#ffb3c6', bottom: '#ff6f93' },
  { char: 'ん', x: 502, y: 154, angle: 5, top: '#c5ec9b', bottom: '#7fcb52' },
  { char: '！', x: 606, y: 166, angle: 9, top: '#a5e3fb', bottom: '#4cb9ea' },
] as const;

/** ロゴの SVG。 */
export function logoSvg(): string {
  const defs = LETTERS.map(({ top, bottom }, i) => `<linearGradient id="logo${i}" x1="0" y1="0" x2="0" y2="1"><stop offset=".15" stop-color="${top}"/><stop offset=".85" stop-color="${bottom}"/></linearGradient>`).join('');
  const layer = (attributes: (i: number) => string, dy = 0): string => LETTERS.map(({ char, x, y, angle }, i) => `<text x="${x}" y="${y + dy}" transform="rotate(${angle} ${x} ${y - 50})" ${attributes(i)}>${char}</text>`).join('');
  const ear = (x: number, angle: number): string => `<g transform="translate(${x} 62) rotate(${angle})"><ellipse cy="-26" rx="15" ry="36" fill="#fffaf3" stroke="${INK}" stroke-width="7"/><ellipse cy="-25" rx="6.500" ry="23" fill="#ffb3c7"/></g>`;
  return `<svg class="logo" viewBox="0 0 680 226" role="img" aria-label="もちぽん！"><defs>${defs}</defs>
<g class="logo-ears">${ear(334, -13)}${ear(378, 11)}</g>
<g font-family="'Mochiy Pop One', sans-serif" font-size="142" text-anchor="middle" stroke-linejoin="round">
${layer(() => `fill="${INK}" stroke="${INK}" stroke-width="34"`, 9)}${layer(() => 'fill="#fff" stroke="#fff" stroke-width="20"')}${layer((i) => `fill="url(#logo${i})" stroke="${INK}" stroke-width="5" paint-order="stroke"`)}</g></svg>`;
}
