/** パチンコ・花火玉・鐘・太鼓の絵。 */
import { BALLOON_RADIUS, BELL, DRUM, FIREWORK_RADIUS } from '../game/stages/builder';
import { centered, INK, linear, radial, uid } from './svg';
import type { Art } from './svg';

const UNIT = 100;

/** 花火玉。 */
export function fireworkArt(): Art {
  const r = FIREWORK_RADIUS * UNIT - 3;
  const id = uid('f');
  const body = `<defs>${radial(`${id}s`, [[0, '#fff', 0.5], [0.4, '#fff', 0], [1, '#2a1a4a', 0.5]], 'cx="0.35" cy="0.3" r="0.8"')}<clipPath id="${id}c"><circle r="${r}"/></clipPath></defs>
<path d="M4 ${-r + 2}q-4 -14 6 -20" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M4 ${-r + 2}q-4 -14 6 -20" fill="none" stroke="#f3dcb0" stroke-width="3" stroke-linecap="round"/>
<circle r="${r}" fill="#5a4a9c"/>
<g clip-path="url(#${id}c)"><rect x="${-r}" y="-13" width="${r * 2}" height="26" fill="#ff6f91"/><rect x="${-r}" y="-13" width="${r * 2}" height="4" fill="#ffd166"/><rect x="${-r}" y="9" width="${r * 2}" height="4" fill="#ffd166"/>
<g fill="#ffd166"><circle cx="-22" cy="-24" r="3"/><circle cx="0" cy="-29" r="3"/><circle cx="22" cy="-24" r="3"/><circle cx="-22" cy="24" r="3"/><circle cx="0" cy="29" r="3"/><circle cx="22" cy="24" r="3"/></g></g>
<path d="M0 -9l2.7 5.7 6.2.8-4.5 4.3 1.1 6.2L0 4l-5.5 3 1.1-6.2-4.5-4.3 6.2-.8z" fill="#fff8e1"/>
<circle r="${r}" fill="url(#${id}s)"/><circle r="${r}" fill="none" stroke="${INK}" stroke-width="6"/>`;
  return { body, box: { x: -r - 8, y: -r - 30, w: r * 2 + 16, h: r * 2 + 38 }, unit: UNIT };
}

/** 風船の色。明るい所、地の色、暗い所。 */
export const BALLOON_COLORS = [
  { light: '#ffc3d0', base: '#ff7f9c', dark: '#dd5577', number: 0xff7f9c },
  { light: '#fff0ae', base: '#ffce45', dark: '#e2a126', number: 0xffce45 },
  { light: '#c4efff', base: '#66c9f2', dark: '#3a9dcc', number: 0x66c9f2 },
  { light: '#dcf7bd', base: '#97d96a', dark: '#66ae40', number: 0x97d96a },
] as const;

/** お祭りの風船。水玉としま模様が入っている。 */
export function balloonArt(hue: number): Art {
  const { light, base, dark } = BALLOON_COLORS[hue % BALLOON_COLORS.length]!;
  const r = BALLOON_RADIUS * UNIT;
  const id = uid('w');
  const shape = `M0 ${r - 6}C${-r * 0.5} ${r - 8} ${-r + 3} ${r * 0.34} ${-r + 3} ${-r * 0.12}C${-r + 3} ${-r * 0.66} ${-r * 0.56} ${-r + 3} 0 ${-r + 3}C${r * 0.56} ${-r + 3} ${r - 3} ${-r * 0.66} ${r - 3} ${-r * 0.12}C${r - 3} ${r * 0.34} ${r * 0.5} ${r - 8} 0 ${r - 6}Z`;
  const body = `<defs>${radial(`${id}g`, [[0, light], [0.55, base], [1, dark]], 'cx="0.36" cy="0.28" r="0.85"')}<clipPath id="${id}c"><path d="${shape}"/></clipPath></defs>
<path d="M-9 ${r + 5}L0 ${r - 9}L9 ${r + 5}Z" fill="${dark}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="${shape}" fill="url(#${id}g)"/>
<g clip-path="url(#${id}c)" fill="none" stroke="#fff" stroke-linecap="round"><path d="M${-r} ${r * 0.1}Q0 ${r * 0.44} ${r} ${r * 0.1}" stroke-width="6" opacity="0.8"/><path d="M${-r} ${r * 0.36}Q0 ${r * 0.72} ${r} ${r * 0.36}" stroke-width="3.500" opacity="0.7"/></g><g fill="#fff" opacity="0.85"><circle cx="16" cy="-16" r="4.500"/><circle cx="33" cy="-4" r="3.500"/><circle cx="2" cy="-4" r="3.500"/></g>
<path d="M${-r * 0.58} ${-r * 0.3}Q${-r * 0.5} ${-r * 0.62} ${-r * 0.2} ${-r * 0.74}" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity="0.9"/><path d="${shape}" fill="none" stroke="${INK}" stroke-width="6"/>`;
  return { body, box: { x: -r - 4, y: -r - 4, w: r * 2 + 8, h: r * 2 + 16 }, unit: UNIT };
}

/** お寺の鐘。 */
export function bellArt(): Art {
  const w = BELL.w * UNIT;
  const h = BELL.h * UNIT;
  const id = uid('k');
  const shape = `M${-w * 0.22} ${-h / 2 + 4}Q0 ${-h / 2 - 5} ${w * 0.22} ${-h / 2 + 4}C${w * 0.42} ${-h * 0.34} ${w * 0.4} ${h * 0.1} ${w / 2 - 3} ${h / 2 - 12}Q${w / 2} ${h / 2 - 3} ${w / 2 - 10} ${h / 2 - 3}H${-w / 2 + 10}Q${-w / 2} ${h / 2 - 3} ${-w / 2 + 3} ${h / 2 - 12}C${-w * 0.4} ${h * 0.1} ${-w * 0.42} ${-h * 0.34} ${-w * 0.22} ${-h / 2 + 4}Z`;
  const bosses = [-30, -10, 10, 30].flatMap((x) => [-44, -28].map((y) => `<circle cx="${x * (y < -40 ? 0.86 : 1)}" cy="${y}" r="4.6"/>`)).join('');
  const body = `<defs>${linear(`${id}g`, [[0, '#4f8a74'], [0.3, '#8fc7ab'], [0.6, '#5f9d85'], [1, '#3d7362']], 'x1="0" y1="0" x2="1" y2="0"')}<clipPath id="${id}c"><path d="${shape}"/></clipPath></defs>
<path d="M-13 ${-h / 2 + 6}v-10a13 13 0 0 1 26 0v10" fill="none" stroke="#2f5648" stroke-width="13"/><path d="M-13 ${-h / 2 + 6}v-10a13 13 0 0 1 26 0v10" fill="none" stroke="#7fb89f" stroke-width="5"/>
<path d="${shape}" fill="url(#${id}g)"/>
<g clip-path="url(#${id}c)"><g fill="#a9d9c2" stroke="#3d7362" stroke-width="2">${bosses}</g>
<g fill="none" stroke="#3d7362" stroke-width="4"><path d="M${-w / 2} -14H${w / 2}M${-w / 2} -6H${w / 2}"/><path d="M0 -6V${h / 2 - 26}"/><path d="M${-w / 2} ${h / 2 - 26}H${w / 2}"/></g>
<rect x="${-w / 2}" y="${h / 2 - 18}" width="${w}" height="20" fill="#3d7362" opacity="0.35"/>
<circle cx="0" cy="20" r="14" fill="#a9d9c2" stroke="#3d7362" stroke-width="4"/><path d="M0 11v18M-9 20h18M-6.4 13.6l12.8 12.8M6.4 13.6L-6.4 26.4" stroke="#3d7362" stroke-width="2.5"/></g>
<path d="${shape}" fill="none" stroke="#2f5648" stroke-width="6"/>`;
  return { body, box: { x: -w / 2 - 6, y: -h / 2 - 28, w: w + 12, h: h + 34 }, unit: UNIT };
}

/** 太鼓。皮の面が上と下を向いている。 */
export function drumArt(): Art {
  const w = DRUM.w * UNIT;
  const h = DRUM.h * UNIT;
  const id = uid('d');
  const barrel = `M${-w * 0.43} ${-h / 2 + 8}Q${-w * 0.56} 0 ${-w * 0.43} ${h / 2 - 8}H${w * 0.43}Q${w * 0.56} 0 ${w * 0.43} ${-h / 2 + 8}Z`;
  const studs = Array.from({ length: 11 }, (_, i) => -w * 0.4 + (w * 0.8 * i) / 10);
  const row = (y: number): string => studs.map((x) => `<circle cx="${x}" cy="${y}" r="4.4"/>`).join('');
  const skin = (y: number): string => `<rect x="${-w * 0.45}" y="${y}" width="${w * 0.9}" height="13" rx="6.5" fill="#fff3d9" stroke="${INK}" stroke-width="6"/>`;
  const body = `<defs>${linear(`${id}g`, [[0, '#9c2f2a'], [0.35, '#e4574a'], [0.7, '#c9413a'], [1, '#8d2723']], 'x1="0" y1="0" x2="1" y2="0"')}</defs>
<path d="${barrel}" fill="url(#${id}g)" stroke="${INK}" stroke-width="6"/>
<g fill="#ffd166" stroke="${INK}" stroke-width="2">${row(-h / 2 + 23)}${row(h / 2 - 23)}</g>
<circle r="19" fill="#ffd166" stroke="${INK}" stroke-width="4"/><g fill="#c9413a"><path id="${id}t" d="M0 -13a8 8 0 1 1 -7 11q6 1 7 -11z"/><path d="M0 -13a8 8 0 1 1 -7 11q6 1 7 -11z" transform="rotate(120)"/><path d="M0 -13a8 8 0 1 1 -7 11q6 1 7 -11z" transform="rotate(240)"/></g>
${skin(-h / 2 + 2)}${skin(h / 2 - 15)}`;
  return { body, box: centered(w, h, 6), unit: UNIT };
}

/** パチンコの大きさ。原点は根元の地面。 */
export const SLING_ART = {
  /** ゴムを結ぶ、手前と奥の枝の先。 */
  front: { x: -0.42, y: 2.78 },
  back: { x: 0.44, y: 2.9 },
} as const;

/** パチンコ。奥の枝と、手前の枝を別々に描く。間にもちうさとゴムが入る。 */
export function slingArt(part: 'front' | 'back'): Art {
  const id = uid('p');
  const branch = part === 'back' ? 'M-10 -120C2 -170 40 -200 44 -290' : 'M8 8C10 -60 6 -100 0 -130C-8 -172 -44 -200 -42 -278';
  const stroke = (color: string, width: number, extra = ''): string => `<path d="${branch}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  const tip = part === 'back' ? { x: 44, y: -284 } : { x: -42, y: -272 };
  const rings = part === 'front' ? '<g stroke="#a5683a" stroke-width="3" fill="none" stroke-linecap="round"><path d="M-2 -20q10 4 18 0"/><path d="M-4 -52q10 4 18 0"/><path d="M-6 -84q10 4 18 0"/></g><path d="M10 -96q16 -14 26 -6q-2 14 -24 12z" fill="#8bc66a" stroke="#4c7f3a" stroke-width="4"/>' : '';
  const body = `<defs>${linear(`${id}w`, [[0, '#d99b5f'], [0.5, '#e8b67a'], [1, '#b87642']], 'x1="0" y1="0" x2="1" y2="0"')}</defs>
${stroke(INK, 36)}${stroke(part === 'back' ? '#b87642' : '#d69a5e', 25)}${part === 'front' ? stroke('#efc48c', 7, 'transform="translate(-5 0)"') : ''}${rings}
<g transform="translate(${tip.x} ${tip.y}) rotate(${part === 'back' ? 6 : -4})"><rect x="-17" y="-8" width="34" height="20" rx="8" fill="#e8505b" stroke="${INK}" stroke-width="5"/><path d="M-11 -2h22" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g>`;
  return { body, box: { x: -75, y: -320, w: 150, h: 345 }, unit: UNIT };
}

/** 前に放した所の印。うさぎの耳がついた点線の輪。白く描いておき、重なったときに色をつける。 */
export function lastAimArt(): Art {
  const shape = 'M-26 -34C-34 -58 -30 -78 -20 -80C-10 -78 -8 -58 -9 -41M26 -34C34 -58 30 -78 20 -80C10 -78 8 -58 9 -41M0 -42A42 42 0 1 1 -0.1 -42Z';
  const line = (color: string, width: number, dash: string): string => `<path d="${shape}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="${dash}"/>`;
  return { body: `${line(INK, 9, '7 13')}${line('#fff', 5, '7 13')}`, box: { x: -52, y: -90, w: 104, h: 142 }, unit: UNIT };
}

/** お供えの台に積んだ、お月見のお団子。 */
export function dangoPileArt(): Art {
  const id = uid('g');
  const ball = (x: number, y: number): string => `<circle cx="${x}" cy="${y}" r="21" fill="url(#${id})" stroke="${INK}" stroke-width="5.5"/><path d="M${x - 11} ${y - 7}q4 -7 11 -7" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`;
  const rows = [[-54, -18, 18, 54], [-36, 0, 36], [-18, 18], [0]];
  const pile = rows.map((xs, i) => xs.map((x) => ball(x, -78 - i * 31)).join('')).join('');
  const body = `<defs>${radial(id, [[0, '#ffffff'], [0.6, '#fff6e6'], [1, '#f0d3ba']], 'cx="0.38" cy="0.3" r="0.85"')}</defs>
<path d="M-50 -46H50L58 0H-58Z" fill="#e0a562" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><circle cy="-22" r="11" fill="${INK}"/><rect x="-86" y="-62" width="172" height="20" rx="6" fill="#f3c78a" stroke="${INK}" stroke-width="6"/>${pile}`;
  return { body, box: { x: -94, y: -200, w: 188, h: 206 }, unit: UNIT };
}
