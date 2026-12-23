/**
 * お客さんのイラスト。
 *
 * パンと見間違えないように、頭と体を分けて描き、服を着せる。足もとが y = 116 で、頭の中心は y = -28。
 */
import type { GuestId } from '../game/guests';
import { brows, cheeks, eyes, FACE_INK, lineEyes, mouth, nose, sweat } from './faceParts';
import { linear, radial, round, toDataUrl, uid } from './svg';
import type { Art } from './svg';

/** お客さんの気持ち。 */
export type GuestMood =
  /** 注文を待っている。 */
  | 'wait'
  /** 注文がそろって、うれしい。 */
  | 'glad'
  /** 待ちくたびれた。 */
  | 'sad';

/** すべての気持ち。 */
export const GUEST_MOODS: readonly GuestMood[] = ['wait', 'glad', 'sad'];

/** 毛の色。 */
interface Fur {
  readonly light: string;
  readonly base: string;
  readonly shade: string;
  readonly line: string;
}

const LINE = 8;

const pair = (draw: () => string): string => `${draw()}<g transform="scale(-1 1)">${draw()}</g>`;
const outline = (fur: Fur, width = LINE): string => `stroke="${fur.line}" stroke-width="${width}" stroke-linejoin="round"`;

/** 頭。少し横に広い丸。 */
const HEAD = 'M0 -96C52 -96 82 -66 82 -28C82 12 50 36 0 36C-50 36 -82 12 -82 -28C-82 -66 -52 -96 0 -96Z';

function head(fur: Fur, inside = ''): string {
  const [g, c] = [uid('g'), uid('h')];
  return `<defs>${radial(g, [[0, fur.light], [0.55, fur.base], [1, fur.shade]], 'cx="0.42" cy="0.3" r="0.85"')}<clipPath id="${c}"><path d="${HEAD}"/></clipPath></defs><path d="${HEAD}" fill="url(#${g})"/><g clip-path="url(#${c})">${inside}</g><path d="${HEAD}" fill="none" ${outline(fur)}/><ellipse cx="-44" cy="-74" rx="17" ry="8" transform="rotate(-26 -44 -74)" fill="#fff" opacity="0.6"/>`;
}

/** 服を着た体と、手と足。front は服の上に重ねる飾り。 */
function body(fur: Fur, cloth: readonly [string, string], front = ''): string {
  const id = uid('c');
  const suit = 'M-40 26C-60 48 -66 86 -58 106Q0 118 58 106C66 86 60 48 40 26Z';
  const foot = `<ellipse cx="-27" cy="108" rx="21" ry="11" fill="${fur.base}" ${outline(fur, 7)}/>`;
  const arm = `<path d="M-44 44C-66 50 -80 72 -72 84C-62 92 -48 78 -40 62Z" fill="url(#${id})" ${outline(fur, 7)}/><circle cx="-70" cy="82" r="12" fill="${fur.base}" ${outline(fur, 7)}/>`;
  return `<defs>${linear(id, [[0, cloth[0]], [1, cloth[1]]])}</defs>${pair(() => foot)}<path d="${suit}" fill="url(#${id})" ${outline(fur)}/>${front}${pair(() => arm)}`;
}

/** 目と口。どの気持ちでも、同じ場所に描く。 */
function face(mood: GuestMood, { gap = 34, y = -30, mouthY = -4, iris = '#8d5b48', lash = false, muzzle = '' } = {}): string {
  const look = { rx: 12.5, ry: 16, iris, lash };
  switch (mood) {
    case 'wait':
      return `${muzzle}${eyes(gap, y, look)}${mouth(mouthY, 'smile')}`;
    case 'glad':
      return `${muzzle}${lineEyes(gap, y, 'happy', 8)}${mouth(mouthY, 'cheer')}`;
    case 'sad':
      return `${muzzle}${eyes(gap, y + 2, { ...look, ry: 14 })}${brows(gap, y - 22, -5, 6)}${mouth(mouthY + 4, 'wavy')}${sweat(64, y - 18, 1.1)}`;
  }
}

function risu(mood: GuestMood): string {
  const fur: Fur = { light: '#ffcf94', base: '#ec9f58', shade: '#c97434', line: '#6a3a1c' };
  // くるんと巻いた、大きなしっぽ
  const tail = `<path d="M36 106C98 118 134 72 130 8C128 -50 108 -96 76 -94C48 -90 46 -56 66 -48C84 -42 84 -6 76 20C70 44 56 62 34 74Z" fill="${fur.base}" ${outline(fur)}/><path d="M56 96C98 98 116 56 112 8C110 -36 98 -72 80 -76" fill="none" stroke="#ffe0b0" stroke-width="15" stroke-linecap="round"/>`;
  const ear = `<path d="M-68 -66C-78 -104 -64 -124 -52 -122C-38 -118 -28 -98 -28 -82Z" fill="${fur.base}" ${outline(fur)}/><path d="M-58 -76C-62 -96 -56 -108 -50 -106C-42 -102 -38 -92 -38 -84Z" fill="#ffb59a"/>`;
  const stripe = `<path d="M-13 -100Q0 -56 13 -100Z" fill="#b8662c"/><path d="M-44 -100Q-32 -70 -22 -98M44 -100Q32 -70 22 -98" fill="#b8662c"/>`;
  const muzzle = `<ellipse cx="-19" cy="-4" rx="27" ry="20" fill="#fff3dc"/><ellipse cx="19" cy="-4" rx="27" ry="20" fill="#fff3dc"/>${cheeks(58, -8, '#ff7f6a')}${nose(-16, '#7a4024')}`;
  // 前歯。口を結んでいるときだけ、ちょこんと見える
  const teeth = mood === 'wait' ? '<path d="M-7 0H7V11Q0 14 -7 11Z" fill="#fff" stroke="#43291f" stroke-width="4" stroke-linejoin="round"/><path d="M0 0V12" stroke="#43291f" stroke-width="3"/>' : '';
  const vest = '<path d="M-14 32L0 54L14 32" fill="#fff8e4" stroke="#6a3a1c" stroke-width="6" stroke-linejoin="round"/><path d="M0 54V110" stroke="#4d8f49" stroke-width="5"/><circle cx="10" cy="72" r="5" fill="#ffe28a" stroke="#6a3a1c" stroke-width="3.500"/><circle cx="10" cy="92" r="5" fill="#ffe28a" stroke="#6a3a1c" stroke-width="3.500"/>';
  return `${tail}${pair(() => ear)}${body(fur, ['#9ad67e', '#63ad58'], vest)}${head(fur, stripe)}${face(mood, { muzzle, mouthY: -8 })}${teeth}`;
}

function hari(mood: GuestMood): string {
  const fur: Fur = { light: '#fff3e0', base: '#ffe3c2', shade: '#eebf92', line: '#5d4034' };
  // とげとげの背中
  const spikes = Array.from({ length: 34 }, (_, i) => {
    const angle = Math.PI * 0.93 + (i / 33) * Math.PI * 1.14;
    const far = i % 2 === 0 ? 92 : 122;
    return `${round(Math.cos(angle) * far)} ${round(-26 + Math.sin(angle) * far)}`;
  });
  const back = `<path d="M-84 20L${spikes.join('L')}L84 20Z" fill="#a27a62" ${outline(fur)}/><path d="M-70 -72l-10 -12M-44 -96l-6 -14M-14 -108l-2 -13M18 -108l4 -13M48 -94l8 -12M72 -70l11 -10" stroke="#d6b196" stroke-width="6" stroke-linecap="round"/>`;
  const bangs = '<path d="M-90 -40C-80 -76 -52 -84 -40 -62C-34 -82 -10 -88 0 -66C10 -88 34 -82 40 -62C52 -84 80 -76 90 -40V-110H-90Z" fill="#a27a62" stroke="#5d4034" stroke-width="6" stroke-linejoin="round"/>';
  const muzzle = `${cheeks(54, -4, '#ff8a78')}<ellipse cx="0" cy="-14" rx="11" ry="8.500" fill="${FACE_INK}"/><ellipse cx="-3" cy="-17" rx="4" ry="2.500" fill="#fff" opacity="0.85"/>`;
  const scarf = '<path d="M-46 28Q0 52 46 28L50 46Q0 72 -50 46Z" fill="#ff8a7a" stroke="#5d4034" stroke-width="6" stroke-linejoin="round"/><path d="M14 54L32 50L40 86L20 90Z" fill="#ff8a7a" stroke="#5d4034" stroke-width="6" stroke-linejoin="round"/><path d="M22 78l16 -3" stroke="#fff0dc" stroke-width="5"/>';
  return `${back}${body(fur, ['#8cc6f2', '#559bd4'], scarf)}${head(fur, bangs)}${face(mood, { muzzle, gap: 33, y: -30, mouthY: -1 })}`;
}

function buta(mood: GuestMood): string {
  const fur: Fur = { light: '#ffe2e6', base: '#ffbecb', shade: '#f390a6', line: '#80404f' };
  const ear = `<path d="M-74 -58C-88 -92 -84 -116 -72 -116C-54 -112 -34 -98 -28 -84Z" fill="${fur.base}" ${outline(fur)}/><path d="M-66 -70C-72 -88 -72 -100 -66 -100C-56 -98 -46 -90 -42 -84Z" fill="#ff93a8"/>`;
  const ribbon = '<g transform="translate(46 -88) rotate(18)"><path d="M0 0C-14 -22 -34 -18 -32 -2C-34 14 -14 18 0 0C14 -22 34 -18 32 -2C34 14 14 18 0 0Z" fill="#ff5f73" stroke="#80404f" stroke-width="6" stroke-linejoin="round"/><circle r="7.500" fill="#ff93a0" stroke="#80404f" stroke-width="5"/></g>';
  const muzzle = `${cheeks(58, -6, '#ff5f86')}<ellipse cx="0" cy="-16" rx="24" ry="16" fill="#ff9fb3" stroke="#80404f" stroke-width="5.500"/><ellipse cx="-8" cy="-16" rx="3.800" ry="6" fill="#80404f"/><ellipse cx="8" cy="-16" rx="3.800" ry="6" fill="#80404f"/>`;
  const apron = '<path d="M-24 34L-32 102Q0 112 32 102L24 34Q0 48 -24 34Z" fill="#fffaf0" stroke="#80404f" stroke-width="6" stroke-linejoin="round"/><path d="M-14 74H14V84Q0 94 -14 84Z" fill="#ffe3a0" stroke="#80404f" stroke-width="4" stroke-linejoin="round"/>';
  return `${pair(() => ear)}${body(fur, ['#ffe27c', '#f5b83c'], apron)}${head(fur)}${ribbon}${face(mood, { muzzle, gap: 38, y: -36, mouthY: 9, lash: true, iris: '#b0526a' })}`;
}

function kaeru(mood: GuestMood): string {
  const fur: Fur = { light: '#cdf2a4', base: '#94d868', shade: '#5fae42', line: '#2f5f2b' };
  const bump = `<circle cx="-40" cy="-88" r="29" fill="${fur.base}" ${outline(fur)}/>`;
  const white = pair(() => '<circle cx="-40" cy="-88" r="20" fill="#fff"/>');
  const look = { rx: 12, ry: 14, iris: '#4f8a3a' };
  const gaze = {
    wait: `${white}${eyes(39, -87, look)}`,
    glad: lineEyes(40, -88, 'happy', 8),
    sad: `${white}${eyes(39, -85, { ...look, ry: 12 })}${brows(40, -116, -5, 6)}`,
  }[mood];
  const grin = `fill="none" stroke="${FACE_INK}" stroke-width="6" stroke-linecap="round"`;
  const smile = {
    wait: `<path d="M-40 -26Q0 8 40 -26" ${grin}/>`,
    glad: `<path d="M-40 -34Q0 -24 40 -34Q36 14 0 14Q-36 14 -40 -34Z" fill="#9c3b46" stroke="${FACE_INK}" stroke-width="6" stroke-linejoin="round"/><ellipse cx="0" cy="4" rx="20" ry="8" fill="#ff8d9c"/>`,
    sad: `<path d="M-30 -10q10 -14 20 0t20 0t20 0" ${grin}/>${sweat(66, -56, 1.1)}`,
  }[mood];
  const coat = '<path d="M-26 32Q0 54 26 32" fill="#fff8e4" stroke="#2f5f2b" stroke-width="6" stroke-linejoin="round"/><path d="M0 48V110" stroke="#c98f1e" stroke-width="5"/><g fill="#fff8e4" stroke="#2f5f2b" stroke-width="3.500"><circle cx="11" cy="66" r="5.500"/><circle cx="11" cy="88" r="5.500"/></g>';
  const belly = '<ellipse cx="0" cy="26" rx="66" ry="42" fill="#eefad2"/>';
  return `${body(fur, ['#ffe27c', '#f2b63a'], coat)}${head(fur, belly)}${pair(() => bump)}${gaze}${cheeks(60, -32, '#ff8a86')}<path d="M-9 -52v5M9 -52v5" stroke="${FACE_INK}" stroke-width="5" stroke-linecap="round"/>${smile}`;
}

function tanuki(mood: GuestMood): string {
  const fur: Fur = { light: '#dcb48a', base: '#b98a61', shade: '#8f6442', line: '#4b3022' };
  const dark = '#6a4836';
  const tail = `<path d="M46 98C90 112 120 84 112 56C104 36 74 44 62 64Z" fill="${fur.base}" ${outline(fur)}/><path d="M96 100C116 92 116 66 108 52C96 58 88 80 96 100Z" fill="${dark}"/>`;
  const ear = `<circle cx="-56" cy="-88" r="25" fill="${fur.base}" ${outline(fur)}/><circle cx="-54" cy="-86" r="13" fill="${dark}"/>`;
  const patch = pair(() => `<path d="M-10 -40C-18 -60 -52 -60 -64 -36C-76 -10 -52 2 -36 -10C-22 -18 -8 -24 -10 -40Z" fill="${dark}"/>`);
  const muzzle = `${pair(() => '<circle cx="-34" cy="-30" r="19" fill="#fff6e6"/>')}<ellipse cx="0" cy="2" rx="34" ry="23" fill="#ffeed3"/>${cheeks(62, -2, '#ff8a70')}<ellipse cx="0" cy="-12" rx="11" ry="8" fill="${FACE_INK}"/><ellipse cx="-3" cy="-15" rx="4" ry="2.500" fill="#fff" opacity="0.8"/>`;
  const leaf = '<g transform="translate(4 -96) rotate(-12)"><path d="M0 4C-30 -4 -34 -34 -10 -48C18 -44 26 -14 0 4Z" fill="#8fd45f" stroke="#3f6b2a" stroke-width="6" stroke-linejoin="round"/><path d="M0 6Q-6 -18 -10 -36" fill="none" stroke="#3f6b2a" stroke-width="4.500" stroke-linecap="round"/></g>';
  const coat = '<path d="M-20 30L0 62L20 30" fill="#fff8e4" stroke="#4b3022" stroke-width="6" stroke-linejoin="round"/><path d="M0 60V110" stroke="#4b3022" stroke-width="5"/><path d="M-60 78Q0 92 60 78V92Q0 106 -60 92Z" fill="#fff3d0" stroke="#4b3022" stroke-width="5" stroke-linejoin="round"/>';
  return `${tail}${pair(() => ear)}${body(fur, ['#ff9a86', '#e25f55'], coat)}${head(fur, patch)}${leaf}${face(mood, { muzzle, gap: 34, y: -30, mouthY: 2 })}`;
}

function zou(mood: GuestMood): string {
  const fur: Fur = { light: '#dbe9f7', base: '#adc8e4', shade: '#7ba0c6', line: '#3c5878' };
  const ear = `<path d="M-64 -70C-104 -96 -132 -64 -126 -26C-122 8 -92 20 -66 4Z" fill="${fur.base}" ${outline(fur)}/><path d="M-72 -56C-96 -70 -112 -50 -108 -26C-106 -6 -88 0 -74 -8Z" fill="#ffc0cc"/>`;
  // うれしいと、鼻が上がる
  const trunk = mood === 'glad'
    ? 'M-15 -18C-18 14 6 34 32 20C48 10 50 -12 40 -20C32 -22 24 -16 26 -8C26 2 14 4 14 -18Z'
    : 'M-15 -18C-20 18 -10 42 14 42C32 42 40 26 32 18C26 14 20 18 16 22C8 22 12 2 14 -18Z';
  const nosed = `<path d="${trunk}" fill="${fur.base}" ${outline(fur, 7)}/><path d="M-10 0q9 5 19 1M-8 13q9 5 17 1" fill="none" stroke="${fur.shade}" stroke-width="4.500" stroke-linecap="round"/>`;
  const flower = `<g transform="translate(-34 -94)">${[0, 72, 144, 216, 288].map((a) => `<circle cx="0" cy="-12" r="10" transform="rotate(${a})" fill="#ff9fb8" stroke="#8a4560" stroke-width="4.500"/>`).join('')}<circle r="8" fill="#ffe27c" stroke="#8a4560" stroke-width="4"/></g>`;
  const look = { rx: 12, ry: 15, iris: '#5479a4', lash: true };
  const gaze = {
    wait: eyes(38, -36, look),
    glad: `${lineEyes(38, -36, 'happy', 8)}<path d="M-34 0Q-24 22 -6 20" fill="none" stroke="${FACE_INK}" stroke-width="6" stroke-linecap="round"/>`,
    sad: `${eyes(38, -34, { ...look, ry: 13 })}${brows(38, -58, -5, 6)}${sweat(66, -56, 1.1)}`,
  }[mood];
  const dress = '<path d="M-30 30Q0 52 30 30L36 46Q0 70 -36 46Z" fill="#fffaf0" stroke="#3c5878" stroke-width="6" stroke-linejoin="round"/><g fill="#fffaf0"><circle cx="-28" cy="86" r="5"/><circle cx="0" cy="92" r="5"/><circle cx="28" cy="86" r="5"/></g>';
  return `${pair(() => ear)}${body(fur, ['#ffb3c7', '#f0809d'], dress)}${head(fur)}${flower}${cheeks(58, -8, '#ff8fa6')}${gaze}${nosed}`;
}

const DRAW: Readonly<Record<GuestId, (mood: GuestMood) => string>> = { risu, hari, buta, kaeru, tanuki, zou };

/** お客さんの絵。 */
export function guestArt(id: GuestId, mood: GuestMood): Art {
  return { body: DRAW[id](mood), box: { x: -136, y: -158, w: 272, h: 280 }, unit: 100 };
}

const cache = new Map<string, string>();

/** お客さんの絵を、img に渡せる URL にする。 */
export function guestImage(id: GuestId, mood: GuestMood): string {
  const key = `${id}/${mood}`;
  let url = cache.get(key);
  if (!url) cache.set(key, (url = toDataUrl(guestArt(id, mood), 300)));
  return url;
}
