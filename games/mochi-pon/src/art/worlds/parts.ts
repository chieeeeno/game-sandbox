/** どの世界の景色にも使える、絵の部品。 */
import { range } from '../../core/random';
import type { Random } from '../../core/random';
import { radial, round, uid } from '../svg';
import type { Art } from '../svg';

/** 1 メートルの目盛り数。 */
export const UNIT = 100;

/** 景色 1 枚の横幅（目盛り）。左右がつながる。 */
export const W = 2400;

/** 光の輪に囲まれた太陽。 */
export function sun(core: string, glow: string): Art {
  const id = uid('m');
  const body = `<defs>${radial(`${id}h`, [[0, glow, 0.9], [0.35, glow, 0.42], [1, glow, 0]])}</defs><circle r="250" fill="url(#${id}h)"/><circle r="72" fill="${core}"/>`;
  return { body, box: { x: -250, y: -250, w: 500, h: 500 }, unit: UNIT };
}

/** ぽってりした雲。 */
export function cloud(light: string, shade: string, variant: number): Art {
  const puffs = [
    [[-90, 0, 46], [-40, -26, 58], [28, -34, 66], [90, -6, 50], [0, 6, 60]],
    [[-70, 0, 42], [-14, -30, 60], [54, -8, 48], [0, 6, 52]],
    [[-110, 4, 38], [-60, -14, 50], [0, -30, 54], [56, -16, 56], [112, 2, 40], [0, 8, 56]],
  ][variant % 3]!;
  const shape = (dy: number): string => puffs.map(([x, y, r]) => `<circle cx="${x}" cy="${y! + dy}" r="${r}"/>`).join('');
  const id = uid('c');
  // 下を平らに切りそろえて、ぽってりした雲にする
  const body = `<defs><clipPath id="${id}"><rect x="-190" y="-130" width="380" height="170" rx="30"/></clipPath></defs><g clip-path="url(#${id})"><g fill="${shade}">${shape(0)}</g><g fill="${light}">${shape(-13)}</g></g>`;
  return { body, box: { x: -170, y: -120, w: 340, h: 170 }, unit: UNIT };
}

/** 左右がつながる、なだらかな丘。waves は [高さ, 波の数, ずれ]。 */
export function hillHeight(x: number, base: number, waves: readonly (readonly [number, number, number])[]): number {
  return base + waves.reduce((sum, [amplitude, count, shift]) => sum + amplitude * Math.sin((x / W) * Math.PI * 2 * count + shift), 0);
}

/** なだらかな丘の形。 */
export function hill(base: number, waves: readonly (readonly [number, number, number])[], fill: string): string {
  let d = `M0 30V${round(-hillHeight(0, base, waves))}`;
  for (let x = 40; x <= W; x += 40) d += `L${x} ${round(-hillHeight(x, base, waves))}`;
  return `<path d="${d}V30Z" fill="${fill}"/>`;
}

/** 同じ絵を横に散らす。端で切れないように、内側だけに置く。 */
export function scatter(count: number, random: Random, draw: (x: number, random: Random) => string): string {
  return Array.from({ length: count }, (_, i) => draw(round(70 + ((W - 140) * (i + range(random, 0.15, 0.85))) / count), random)).join('');
}

/** もみの木。snow を渡すと、雪が積もる。 */
export function pine(x: number, y: number, s: number, leaf: string, snow: string | null): string {
  const tiers = [[-96, 24, 40], [-66, 34, 48], [-30, 44, 54]] as const;
  const layers = tiers.map(([top, half, h]) => `<path d="M0 ${top - 14}Q${half * 0.5} ${top + h * 0.55} ${half} ${top + h}Q0 ${top + h + 9} ${-half} ${top + h}Q${-half * 0.5} ${top + h * 0.55} 0 ${top - 14}Z" fill="${leaf}"/>${snow ? `<path d="M0 ${top - 14}Q${half * 0.32} ${top + h * 0.3} ${half * 0.52} ${top + h * 0.56}Q${half * 0.26} ${top + h * 0.38} 0 ${top + h * 0.6}Q${-half * 0.26} ${top + h * 0.38} ${-half * 0.52} ${top + h * 0.56}Q${-half * 0.32} ${top + h * 0.3} 0 ${top - 14}Z" fill="${snow}"/>` : ''}`).reverse().join('');
  return `<g transform="translate(${x} ${round(y)}) scale(${round(s)})"><rect x="-6" y="14" width="12" height="22" fill="#7a5b53"/>${layers}</g>`;
}

/** 草の葉。 */
export function blades(color: string, ink: string, heights: readonly number[]): string {
  return heights.map((h, i) => {
    const x = (i - (heights.length - 1) / 2) * 11;
    return `<path d="M${x - 6} 4Q${x + (x < 0 ? -9 : 9) * 0.6} ${-h * 0.5} ${x + (x < 0 ? -10 : 10)} ${-h}Q${x + 4} ${-h * 0.45} ${x + 6} 4Z" fill="${color}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>`;
  }).join('');
}

/** もみじの葉。原点は葉のまんなか。 */
export function maple(size: number, color: string, ink = '#9c3322'): string {
  const lobes = 'M0 46L-5 20L-26 30L-22 14L-48 8L-34 -4L-46 -26L-22 -20L-16 -34L-8 -24L0 -54L8 -24L16 -34L22 -20L46 -26L34 -4L48 8L22 14L26 30L5 20Z';
  return `<g transform="scale(${size})"><path d="${lobes}" fill="${color}" stroke="${ink}" stroke-width="${round(4.4 / Math.sqrt(size))}" stroke-linejoin="round"/><path d="M0 20V-34M0 6L-28 -10M0 6L28 -10M0 14L-22 14M0 14L22 14" fill="none" stroke="${ink}" stroke-width="${round(2.6 / Math.sqrt(size))}" stroke-linecap="round" opacity="0.7"/></g>`;
}
