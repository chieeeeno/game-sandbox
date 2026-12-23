/** ボタンのアイコン。白い形に焦げ茶のふちをつけて、シールのように見せる。 */
import { INK } from './svg';

/** アイコンの種類。 */
export type IconName =
  | 'pause' | 'play' | 'retry' | 'list' | 'next' | 'back' | 'home' | 'music' | 'musicOff' | 'sound' | 'soundOff' | 'vibration' | 'vibrationOff' | 'book' | 'lock' | 'star' | 'starEmpty' | 'close' | 'hand' | 'tap' | 'gear' | 'share' | 'check' | 'expand' | 'shrink' | 'addHome' | 'shake' | 'clock' | 'coin' | 'order' | 'crown' | 'help' | 'heart' | 'sweat' | 'bang' | 'paint' | 'link' | 'bolt' | 'spark' | 'flame' | 'stamp';

const STAR = 'M24 4.5l5.9 12.3 13.5 1.8-9.9 9.4 2.5 13.4L24 34.9l-12 6.5 2.5-13.4-9.9-9.4 13.5-1.8z';

/** 斜めに向き合う 2 本の矢印。線だけなので、ふちの分だけ太い線を先に引く。 */
function arrows(path: string): string {
  return `<path d="${path}" fill="none" stroke-width="13"/><path d="${path}" fill="none" stroke="#fff" stroke-width="6.500"/>`;
}

const SHAPES: Readonly<Record<IconName, string>> = {
  pause: '<rect x="11" y="9" width="10" height="30" rx="4"/><rect x="27" y="9" width="10" height="30" rx="4"/>',
  play: '<path d="M14 9.5q0-4 3.6-2.2l22 14q3 2.7 0 5.4l-22 14q-3.6 1.8-3.6-2.200z"/>',
  retry: '<path d="M38.5 13V5.500l-4.8 4.400A17 17 0 1 0 41 25.500h-7.400a9.7 9.7 0 1 1-4.9-9.900L24.5 20H38.500z"/>',
  list: '<rect x="7" y="7" width="14.5" height="14.5" rx="4.5"/><rect x="26.5" y="7" width="14.5" height="14.5" rx="4.5"/><rect x="7" y="26.5" width="14.5" height="14.5" rx="4.5"/><rect x="26.5" y="26.5" width="14.5" height="14.5" rx="4.5"/>',
  next: '<path d="M8 18.500h14V10q0-3.5 3-1.200l15.5 13q2.6 2.2 0 4.400L25 39.200q-3 2.3-3-1.200v-8.500H8q-3 0-3-3v-5q0-3 3-3z"/>',
  back: '<path d="M40 18.500H26V10q0-3.5-3-1.200l-15.5 13q-2.6 2.2 0 4.400L23 39.200q3 2.3 3-1.200v-8.500h14q3 0 3-3v-5q0-3-3-3z"/>',
  home: '<path d="M22 6.500q2-1.7 4 0L42.5 21q2.2 3-1.5 3.500h-2V38q0 3.5-3.5 3.500H29V30.500q0-2-2-2h-6q-2 0-2 2v11h-6.500Q9 41.5 9 38V24.500H7q-3.7-.5-1.5-3.500z"/>',
  music: '<path d="M18 9.500q0-2.3 2.3-2.800L38 3.400q2.5-.3 2.5 2.200v26.200a6.8 5.9 0 1 1-6-5.900V14.700l-10.5 2V36a6.8 5.9 0 1 1-6-5.900z"/>',
  musicOff: '<path d="M18 9.500q0-2.3 2.3-2.800L38 3.400q2.5-.3 2.5 2.200v26.200a6.8 5.9 0 1 1-6-5.900V14.700l-10.5 2V36a6.8 5.9 0 1 1-6-5.900z" opacity=".55"/>',
  sound: '<path d="M6.5 18H14l9.5-8.700q3-2.3 3 1.200v27q0 3.5-3 1.200L14 30H6.500q-2.5 0-2.5-2.500v-7Q4 18 6.5 18z"/><path d="M31 16.500q6 7.5 0 15l3 2.700q9-10.2 0-20.400z"/><path d="M36.5 11.200q9.5 12.8 0 25.600l3 2.700q13-15.5 0-31z"/>',
  soundOff: '<path d="M6.5 18H14l9.5-8.700q3-2.3 3 1.200v27q0 3.5-3 1.200L14 30H6.500q-2.5 0-2.5-2.500v-7Q4 18 6.5 18z" opacity=".55"/>',
  vibration: '<rect x="15" y="5" width="18" height="38" rx="5"/><path d="M20.5 12h7" stroke-width="3"/><path d="M8 15v18M40 15v18M2.500 20v8M45.500 20v8" fill="none" stroke-width="9"/><path d="M8 15v18M40 15v18M2.500 20v8M45.500 20v8" fill="none" stroke="#fff" stroke-width="4"/>',
  vibrationOff: '<g opacity=".55"><rect x="15" y="5" width="18" height="38" rx="5"/><path d="M20.5 12h7" stroke-width="3"/></g>',
  book: '<path d="M22.3 11.500Q14 5.5 5.5 8q-1.5.5-1.5 2v26q0 2 2 1.6 8.5-2 16.3 3.400z"/><path d="M25.7 11.500Q34 5.5 42.5 8q1.5.5 1.5 2v26q0 2-2 1.6-8.5-2-16.3 3.400z"/>',
  lock: '<path d="M13 21v-5.500a11 11 0 0 1 22 0V21h1.500q3.5 0 3.5 3.500V37q0 4-4 4H12q-4 0-4-4V24.500Q8 21 11.5 21zm6.5 0h9v-5.300a4.5 4.5 0 0 0-9 0z"/>',
  star: `<path d="${STAR}" fill="#ffd13d"/><path d="M24 9.500l3.7 8.5 4 .8L24 20z" fill="#fff3b8" stroke="none"/>`,
  starEmpty: `<path d="${STAR}" fill="#d8c8b4"/>`,
  close: '<path d="M12.5 6.500L24 18 35.5 6.500l6 6L30 24l11.5 11.5-6 6L24 30 12.5 41.500l-6-6L18 24 6.5 12.500z"/>',
  gear: '<path d="M20.500 4.500h7l1.200 5 4 1.700 4.400-2.700 4.900 4.900-2.700 4.400 1.700 4 5 1.200v0l-5 1.200v5.800l-1.700 4 2.700 4.400-4.900 4.900-4.400-2.700-4 1.700-1.200 5h-7l-1.200-5-4-1.700-4.400 2.700L5.500 38.400l2.700-4.400-1.700-4-5-1.200v-7l5-1.200 1.700-4-2.700-4.400 4.900-4.900 4.400 2.700 4-1.700zM24 17a7.500 7.500 0 1 0 0 15 7.500 7.500 0 0 0 0-15z" fill-rule="evenodd" transform="translate(.5 -.5)"/>',
  share: '<path d="M24 4l10.500 11h-6.500v15h-8V15h-6.500z"/><path d="M12 21H8.500q-2.500 0-2.500 2.500V40q0 3 3 3h30q3 0 3-3V23.500Q42 21 39.500 21H36v6h.5v10.500h-25V27h.5z"/>',
  check: '<path d="M8 24.500L13.500 19l7 7L35 10.500l5.500 5.500L20.500 37z"/>',
  expand: arrows('M28 7.500h12.500V20M40 8L29 19M20 40.500H7.500V28M8 40L19 29'),
  shrink: arrows('M41 19.500H28.500V7M29 19L41 7M7 28.500h12.500V41M19 29L7 41'),
  addHome: '<rect x="6" y="6" width="36" height="36" rx="9"/><path d="M24 14.500v19M14.500 24h19" stroke-width="6"/>',
  shake: '<path d="M10 22H38L34 39Q33.500 42 30 42H18Q14.500 42 14 39Z"/><path d="M7 22H41" stroke-width="7"/><path d="M14 15Q24 3 34 15" fill="none" stroke-width="10"/><path d="M14 15Q24 3 34 15" fill="none" stroke="#fff" stroke-width="4"/><path d="M4 30Q0.500 35 4 40M44 30Q47.500 35 44 40" fill="none" stroke-width="9"/><path d="M4 30Q0.500 35 4 40M44 30Q47.500 35 44 40" fill="none" stroke="#fff" stroke-width="3.500"/>',
  clock: '<circle cx="24" cy="25" r="17"/><path d="M24 15V25.500L31 30" fill="none" stroke-width="4.500"/><path d="M12 6L6 12M36 6L42 12" fill="none" stroke-width="9"/><path d="M12 6L6 12M36 6L42 12" fill="none" stroke="#fff" stroke-width="3.500"/>',
  coin: '<circle cx="24" cy="24" r="18" fill="#ffc93c"/><circle cx="24" cy="24" r="12" fill="#ffe38a" stroke="none"/><path d="M17 27C15 18 20 16 24 16.500C28 16 33 18 31 27C30.500 30.500 17.500 30.500 17 27Z" fill="#e79a2c" stroke="none"/>',
  order: '<path d="M11 8H37Q40 8 40 11V41L34.500 37.500L29.300 41L24 37.500L18.700 41L13.500 37.500L8 41V11Q8 8 11 8Z"/><path d="M15.500 17.500H32.500M15.500 25H27" fill="none" stroke-width="4"/>',
  crown: '<path d="M6 36L4 14L15 22L24 8L33 22L44 14L42 36Z" fill="#ffd13d"/><path d="M8 40H40" stroke-width="8"/><path d="M8 40H40" stroke="#ffd13d" stroke-width="3"/>',
  help: '<path d="M15 17C15 3 35 3 34 17C33.500 25 24.500 24 24.500 31" fill="none" stroke-width="13"/><circle cx="24.500" cy="40" r="4.500" stroke-width="6"/><path d="M15 17C15 3 35 3 34 17C33.500 25 24.500 24 24.500 31" fill="none" stroke="#fff" stroke-width="6.500"/><circle cx="24.500" cy="40" r="4" stroke="none"/>',
  heart: '<path d="M24 42C-4 22 6 5 16 7Q22 8 24 16Q26 8 32 7C42 5 52 22 24 42Z" fill="#ff7f9c"/>',
  sweat: '<path d="M24 5Q42 28 36 37Q24 48 12 37Q6 28 24 5Z" fill="#8fdcff"/><path d="M18 32Q19 37 24 38" fill="none" stroke="#fff" stroke-width="4"/>',
  bang: '<path d="M18 6H30L27 28H21Z" fill="#ffd13d"/><circle cx="24" cy="39" r="4.500" fill="#ffd13d"/>',
  paint: '<path d="M10 6H34Q38 6 38 10V17Q38 21 34 21H10Q6 21 6 17V10Q6 6 10 6Z"/><path d="M38 12H41Q44 12 44 15V22Q44 26 40 26H24V32" fill="none" stroke-width="10"/><path d="M38 12H41Q44 12 44 15V22Q44 26 40 26H24V32" fill="none" stroke="#fff" stroke-width="4"/><rect x="19" y="30" width="10" height="14" rx="3" fill="#ffd13d"/>',
  link: '<path d="M11 33L24 15L37 32" fill="none" stroke-width="13"/><path d="M11 33L24 15L37 32" fill="none" stroke="#fff3b0" stroke-width="6"/><g fill="#ffd13d"><circle cx="11" cy="33" r="7"/><circle cx="24" cy="15" r="7"/><circle cx="37" cy="32" r="7"/></g>',
  bolt: '<path d="M29 4L9 27H21L17 44L39 19H26Z" fill="#ffd13d"/>',
  spark: '<path d="M24 3Q27 21 45 24Q27 27 24 45Q21 27 3 24Q21 21 24 3Z" fill="#9fdcff"/><path d="M39 4Q40 9 45 10Q40 11 39 16Q38 11 33 10Q38 9 39 4Z" fill="#fff" stroke-width="4"/>',
  flame: '<path d="M25 3C27 13 39 18 39 31C39 40 32 45 24 45C16 45 9 40 9 31C9 24 14 21 16 14C19 17 20 20 20 23C25 18 26 11 25 3Z" fill="#ff8a4c"/><path d="M24 27C29 32 31 34 31 38Q29 43 24 43Q19 43 17 38C17 34 21 32 24 27Z" fill="#ffe25c" stroke="none"/>',
  stamp: '<path d="M18 22C16 16 14 14 14 11Q14 4 24 4Q34 4 34 11C34 14 32 16 30 22V27H37Q41 27 41 31V35H7V31Q7 27 11 27H18Z"/><path d="M9 43H39" stroke-width="9"/><path d="M9 43H39" stroke="#ff6b7c" stroke-width="4"/>',
  hand: '<path d="M17 6q3.5 0 3.5 3.500V21l2-.500q1.8-2.5 4.5-.8 2-1.7 4.3.4 2.7-1 4.3 1.3 5 3 3.4 10.6-1.2 7.5-5 11H18Q8.5 33 6.5 28.500q0-3.5 3.7-2.300l3.3 2.800V9.500Q13.5 6 17 6z"/>',
  tap: '<path d="M20 14q3.4 0 3.4 3.400V26l1.8-.5q1.7-2.3 4.3-.7 1.9-1.6 4 .4 2.6-1 4 1.3 4.7 2.8 3.2 9.7-1.1 5-3.6 8.800H20.600Q12 37 10 33q0-3.3 3.5-2.200l3.1 2.600V17.400Q16.6 14 20 14z"/><path d="M9 8l4 4M20 3v6M31 8l-4 4M5 18h6" fill="none" stroke-width="4"/>',
};

/** 斜めの打ち消し線。切ってあることを表す。 */
const SLASH = '<path d="M7 7L41 41" stroke-width="9"/><path d="M7 7L41 41" stroke="#ff7b7b" stroke-width="4.5"/>';

/** アイコンの SVG。 */
export function icon(name: IconName): string {
  const slash = name.endsWith('Off') ? SLASH : '';
  return `<svg class="icon" viewBox="0 0 48 48" aria-hidden="true"><g fill="#fff" stroke="${INK}" stroke-width="6.5" stroke-linejoin="round" stroke-linecap="round" paint-order="stroke">${SHAPES[name]}${slash}</g></svg>`;
}
