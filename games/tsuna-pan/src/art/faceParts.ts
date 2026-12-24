/** 目・口・ほっぺなど、キャラクターに共通する顔の部品。体の半径を 100 目盛りとして描く。 */
import { radial, uid } from './svg';

/** 顔の線の色。輪郭線より少し濃くして、目を引くようにする。 */
export const FACE_INK = '#43291f';

/** つやのある丸い目。lash を付けると、まつげが生える。 */
export function eye(x: number, y: number, { rx = 12, ry = 15, lash = 0, iris = '#8d5b48', look = 0 } = {}): string {
  const lashes = lash === 0 ? '' : `<path d="M${lash * (rx - 2)} ${-ry + 5}l${lash * 8} -5M${lash * (rx + 0.5)} ${-ry + 12}l${lash * 8.5} -1.5" fill="none" stroke="${FACE_INK}" stroke-width="4" stroke-linecap="round"/>`;
  return `<g transform="translate(${x} ${y})">${lashes}<ellipse rx="${rx}" ry="${ry}" fill="${FACE_INK}"/><ellipse cx="${look * 1.5}" cy="${ry * 0.42}" rx="${rx * 0.66}" ry="${ry * 0.44}" fill="${iris}"/>
<ellipse cx="${-rx * 0.24 + look * 2}" cy="${-ry * 0.38}" rx="${rx * 0.42}" ry="${ry * 0.38}" fill="#fff"/><circle cx="${rx * 0.36 + look * 2}" cy="${ry * 0.32}" r="${rx * 0.19}" fill="#fff"/></g>`;
}

/** 左右の目。 */
export function eyes(gap: number, y: number, options: { rx?: number; ry?: number; lash?: boolean; iris?: string; look?: number } = {}): string {
  const { lash, ...rest } = options;
  return eye(-gap, y, { ...rest, lash: lash ? -1 : 0 }) + eye(gap, y, { ...rest, lash: lash ? 1 : 0 });
}

/** あこがれの、キラキラした目。中に星がまたたく。 */
export function starEyes(gap: number, y: number, r = 17): string {
  const star = 'M0 -10L3 -3.500L10 -3L4.800 1.800L6.400 9L0 5.200L-6.400 9L-4.800 1.800L-10 -3L-3 -3.500Z';
  const one = (x: number): string => `<g transform="translate(${x} ${y}) scale(${r / 17})"><ellipse rx="17" ry="20" fill="${FACE_INK}"/><path d="${star}" transform="translate(0 -2) scale(1.150)" fill="#ffe25c"/><circle cx="-8" cy="11" r="3" fill="#fff"/><circle cx="9" cy="-12" r="2.400" fill="#fff"/></g>`;
  return one(-gap) + one(gap);
}

/** 線だけの目。kind で形を選ぶ。 */
export function lineEyes(gap: number, y: number, kind: 'closed' | 'happy' | 'tight' | 'strain', width = 7.5): string {
  const left = {
    // まばたき。下向きの弧
    closed: 'M-13 -2Q0 8 13 -2',
    // にっこり。上向きの弧
    happy: 'M-14 6Q0 -13 14 6',
    // ぎゅっと閉じた目
    tight: 'M-12 -11L10 0L-12 11',
    // ふんばっている目
    strain: 'M-13 -7L12 2',
  }[kind];
  const stroke = `fill="none" stroke="${FACE_INK}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
  return `<g ${stroke}><path d="${left}" transform="translate(${-gap} ${y})"/><path d="${left}" transform="translate(${gap} ${y}) scale(-1 1)"/></g>`;
}

/** ほんのり赤いほっぺ。 */
export function cheeks(gap: number, y: number, color = '#ff7f9c', size = 1): string {
  const id = uid('c');
  const one = (x: number): string => `<ellipse cx="${x}" cy="${y}" rx="${19 * size}" ry="${12.5 * size}" fill="url(#${id})"/>`;
  const lines = (x: number): string => `M${x - 5 * size} ${y + 3}l${3.5 * size} -7M${x + 3 * size} ${y + 3}l${3.5 * size} -7`;
  return `<defs>${radial(id, [[0, color, 0.85], [0.55, color, 0.62], [1, color, 0]])}</defs>${one(-gap)}${one(gap)}<path d="${lines(-gap)}${lines(gap)}" stroke="${color}" stroke-width="3" stroke-linecap="round" opacity="0.9"/>`;
}

/** 小さな三角の鼻。 */
export function nose(y: number, color = '#ff8fa8'): string {
  return `<path d="M-6.5 ${y - 3.5}Q0 ${y - 7} 6.5 ${y - 3.5}Q6 ${y + 1.5} 0 ${y + 4.5}Q-6 ${y + 1.5} -6.5 ${y - 3.5}Z" fill="${color}"/>`;
}

/** 口の形。 */
export type MouthKind = 'cat' | 'smile' | 'open' | 'cheer' | 'grit' | 'wavy' | 'pout' | 'oh';

/** 口。 */
export function mouth(y: number, kind: MouthKind): string {
  const line = `fill="none" stroke="${FACE_INK}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"`;
  const opened = (d: string, tongueY: number): string => {
    const id = uid('m');
    return `<defs><clipPath id="${id}"><path d="${d}"/></clipPath></defs><path d="${d}" fill="#9c3b46"/><g clip-path="url(#${id})"><ellipse cx="0" cy="${tongueY}" rx="13" ry="10" fill="#ff8d9c"/></g><path d="${d}" ${line}/>`;
  };
  switch (kind) {
    case 'cat':
      return `<path d="M-13 ${y - 1}Q-7 ${y + 8} 0 ${y}Q7 ${y + 8} 13 ${y - 1}" ${line}/>`;
    case 'smile':
      return `<path d="M-14 ${y - 2}Q0 ${y + 13} 14 ${y - 2}" ${line}/>`;
    case 'open':
      return opened(`M-12 ${y - 3}Q0 ${y + 1} 12 ${y - 3}Q12 ${y + 17} 0 ${y + 17}Q-12 ${y + 17} -12 ${y - 3}Z`, y + 17);
    case 'cheer':
      return opened(`M-18 ${y - 5}Q0 ${y + 1} 18 ${y - 5}Q18 ${y + 22} 0 ${y + 22}Q-18 ${y + 22} -18 ${y - 5}Z`, y + 21);
    case 'grit':
      return `<path d="M-14 ${y - 3}q4.5 -5 9.5 0t9.5 0t9.5 0" ${line}/>`;
    case 'wavy':
      return `<path d="M-17 ${y + 2}q5.5 -8 11 0t11 0t11 0" ${line}/>`;
    case 'pout':
      return `<path d="M-9 ${y + 3}Q0 ${y - 7} 9 ${y + 3}" ${line}/>`;
    case 'oh':
      return `<ellipse cx="0" cy="${y + 5}" rx="8" ry="10" fill="#9c3b46" stroke="${FACE_INK}" stroke-width="5"/>`;
  }
}

/** まゆげ。tilt が正だと、きりっとつり上がる。 */
export function brows(gap: number, y: number, tilt: number, width = 7, color = FACE_INK): string {
  return `<path d="M${-gap - 12} ${y - tilt}Q${-gap} ${y - 5} ${-gap + 12} ${y + tilt}M${gap + 12} ${y - tilt}Q${gap} ${y - 5} ${gap - 12} ${y + tilt}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
}

/** しずくの形の汗。 */
export function sweat(x: number, y: number, size = 1): string {
  return `<path d="M${x} ${y - 13 * size}Q${x + 10 * size} ${y + 2 * size} ${x} ${y + 7 * size}Q${x - 10 * size} ${y + 2 * size} ${x} ${y - 13 * size}Z" fill="#9fe0fb" stroke="#4aa6cf" stroke-width="3"/>`;
}
