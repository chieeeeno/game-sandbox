/**
 * どうぶつパンのイラスト。
 *
 * どれも半径 100 目盛りの丸をもとにして、耳やトッピングだけを外へはみ出させる。
 * 小さく映しても見分けられるように、色・耳の形・頭に乗せた物を 1 種類ずつ変えている。
 */
import type { BreadKind } from '../game/breads';
import { brows, cheeks, eyes, FACE_INK, lineEyes, mouth, nose, starEyes, sweat } from './faceParts';
import { linear, radial, round, uid } from './svg';
import type { Art } from './svg';

/** かごの中で見せる表情。 */
export type BoardFace =
  /** ふだん。 */
  | 'idle'
  /** まばたき。 */
  | 'blink'
  /** つながれて、うれしい。 */
  | 'happy'
  /** 落ちたり、ゆすられたりして、びっくり。 */
  | 'wow';

/** 相棒になったときだけ見せる表情。 */
export type PartnerFace =
  /** きりっと、やる気まんまん。 */
  | 'kiri'
  /** 目をキラキラさせて、大よろこび。 */
  | 'star'
  /** しょんぼり。 */
  | 'sad';

/** すべての表情。 */
export type BreadFace = BoardFace | PartnerFace;

/** かごの中の表情。どれもテクスチャにしておく。 */
export const BOARD_FACES: readonly BoardFace[] = ['idle', 'blink', 'happy', 'wow'];

/** すべての表情の一覧。 */
export const BREAD_FACES: readonly BreadFace[] = [...BOARD_FACES, 'kiri', 'star', 'sad'];

/** 生地の色。 */
interface Crust {
  readonly light: string;
  readonly base: string;
  /** こんがり焼けた縁。 */
  readonly toast: string;
  readonly line: string;
}

/** 1 種類の描き方。 */
interface Design {
  /** 体より奥に描く物。耳など。 */
  readonly back: string;
  /** 体。 */
  readonly body: string;
  /** 顔の上に重ねる物。トッピングなど。 */
  readonly front: string;
  readonly faces: Readonly<Record<BreadFace, string>>;
}

/** 輪郭線の太さ。 */
const LINE = 8;

/** ふっくら焼けた、少し下ぶくれの丸。 */
const BUN = 'M0 -95C56 -95 96 -58 98 -6C101 46 72 95 0 95C-72 95 -101 46 -98 -6C-96 -58 -56 -95 0 -95Z';

/** 生地を描く。上から光が当たり、縁へ向かってこんがりする。 */
function dough(path: string, crust: Crust, inside = ''): string {
  const [g, c] = [uid('g'), uid('k')];
  return `<defs>${radial(g, [[0, crust.light], [0.52, crust.base], [0.86, crust.base], [1, crust.toast]], 'cx="0.42" cy="0.32" r="0.78"')}<clipPath id="${c}"><path d="${path}"/></clipPath></defs>
<path d="${path}" fill="url(#${g})"/><g clip-path="url(#${c})"><path d="M-112 30C-70 104 70 104 112 30V120H-112Z" fill="${crust.toast}" opacity="0.34"/>${inside}</g>
<path d="${path}" fill="none" stroke="${crust.line}" stroke-width="${LINE}" stroke-linejoin="round"/>`;
}

/** 左上のつや。 */
const shine = (x = -46, y = -58, rx = 20, ry = 11, angle = -34, opacity = 0.75): string => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${angle} ${x} ${y})" fill="#fff" opacity="${opacity}"/>`;

/** 左右で対になる物。右側は裏返す。グラデーションなどの名前が重ならないように、1 つずつ描く。 */
const pair = (draw: () => string): string => `${draw()}<g transform="scale(-1 1)">${draw()}</g>`;

/** とがった耳。根もとが (x, y)。 */
function pointedEar(x: number, y: number, tilt: number, size: number, crust: Crust, inner: string, tip = ''): string {
  const id = uid('e');
  const shape = 'M-33 22C-36 -14 -20 -52 -4 -58C8 -60 34 -22 36 20Z';
  return `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${size})"><defs><clipPath id="${id}"><path d="${shape}"/></clipPath></defs><path d="${shape}" fill="${crust.base}"/>${tip ? `<g clip-path="url(#${id})"><path d="M-40 -34Q0 -20 40 -34V-70H-40Z" fill="${tip}"/></g>` : ''}<path d="M-16 16C-18 -8 -10 -28 -3 -34C6 -34 18 -10 19 14Z" fill="${inner}"/><path d="${shape}" fill="none" stroke="${crust.line}" stroke-width="${LINE / size}" stroke-linejoin="round"/></g>`;
}

/** まるい耳。 */
function roundEar(x: number, y: number, r: number, fill: string, inner: string, line: string): string {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${line}" stroke-width="${LINE}"/><circle cx="${x * 0.97}" cy="${y + r * 0.14}" r="${r * 0.54}" fill="${inner}"/>`;
}

/** 相棒の表情。目の位置と、口の描き方だけを受け取る。 */
function feelings(base: string, { gap, y, iris, lash = false, size = 1, brow = FACE_INK }: { gap: number; y: number; iris?: string; lash?: boolean; size?: number; brow?: string }, mouths: Readonly<Record<PartnerFace, string>>): Pick<Design['faces'], PartnerFace> {
  const look = { lash, rx: 13.5 * size, ...(iris ? { iris } : {}) };
  return {
    kiri: `${base}${eyes(gap, y + 2, { ...look, ry: 15 * size })}${brows(gap, y - 18 * size, 6, 7.5, brow)}${mouths.kiri}`,
    star: `${base}${starEyes(gap, y, 17 * size)}${mouths.star}`,
    sad: `${base}${eyes(gap, y + 3, { ...look, ry: 14 * size })}${brows(gap, y - 17 * size, -5, 6.500, brow)}${mouths.sad}${sweat(gap + 30, y - 24, 1.200)}`,
  };
}

/** 目と口だけを変えた表情。 */
function faces(base: string, { gap = 38, y = 6, mouthY = 27, iris = '#8d5b48', lash = false, idle, blink }: { gap?: number; y?: number; mouthY?: number; iris?: string; lash?: boolean; idle?: string; blink?: string } = {}): Design['faces'] {
  const look = { iris, lash, rx: 13.5, ry: 17 };
  return {
    idle: `${base}${idle ?? `${eyes(gap, y, look)}${mouth(mouthY, 'cat')}`}`,
    blink: `${base}${blink ?? `${lineEyes(gap, y + 4, 'closed', 8)}${mouth(mouthY, 'cat')}`}`,
    happy: `${base}${lineEyes(gap, y + 1, 'happy', 8.5)}${mouth(mouthY, 'cheer')}`,
    wow: `${base}${eyes(gap, y - 2, { ...look, rx: 15, ry: 19 })}${mouth(mouthY + 2, 'oh')}`,
    ...feelings(base, { gap, y, iris, lash, size: gap < 30 ? 0.850 : 1 }, { kiri: mouth(mouthY, 'smile'), star: mouth(mouthY, 'cheer'), sad: mouth(mouthY + 4, 'wavy') }),
  };
}

/** とろりとかかった、アイシングやチョコ。上から垂れる形。 */
const drip = (fill: string, line: string, gloss = '#fff'): string => {
  const path = 'M-92 -34C-96 -80 -48 -100 0 -100C48 -100 96 -80 92 -34C90 -20 74 -20 72 -34C70 -48 56 -46 54 -30C52 -12 32 -12 30 -30C28 -44 14 -44 10 -32C6 -16 -14 -16 -18 -34C-22 -48 -36 -46 -38 -28C-40 -10 -60 -12 -62 -30C-64 -46 -76 -46 -78 -32C-80 -22 -91 -22 -92 -34Z';
  return `<path d="${path}" fill="${fill}" stroke="${line}" stroke-width="5.5" stroke-linejoin="round"/><path d="M-66 -62Q-48 -84 -20 -87" fill="none" stroke="${gloss}" stroke-width="8" stroke-linecap="round" opacity="0.7"/>`;
};

function tsuna(): Design {
  const crust: Crust = { light: '#ffe3a6', base: '#ffc063', toast: '#ee9138', line: '#6b3f24' };
  const stripe = '#e5822d';
  // おでこのツナマヨ。コーンとパセリをちらす
  const mayo = `<g transform="translate(0 -84)"><path d="M-34 12C-46 4 -40 -12 -26 -12C-24 -26 -4 -30 4 -20C16 -30 36 -20 32 -6C44 -2 42 14 30 14C20 22 -22 22 -34 12Z" fill="#fffbe8" stroke="${crust.line}" stroke-width="6" stroke-linejoin="round"/><path d="M-20 2Q-8 -10 4 0T26 0" fill="none" stroke="#ecd9a8" stroke-width="5" stroke-linecap="round"/><g stroke="${crust.line}" stroke-width="3"><rect x="-20" y="-12" width="12" height="10" rx="4" fill="#ffd23f" transform="rotate(-14 -14 -7)"/><rect x="8" y="-14" width="12" height="10" rx="4" fill="#ffd23f" transform="rotate(16 14 -9)"/><rect x="-4" y="5" width="11" height="9" rx="4" fill="#ffd23f"/></g><g fill="#7fbf4d"><circle cx="-2" cy="-8" r="3.200"/><circle cx="20" cy="6" r="3.200"/><circle cx="-26" cy="6" r="3"/></g></g>`;
  const marks = `<g fill="none" stroke="${stripe}" stroke-width="9" stroke-linecap="round"><path d="M-97 14L-74 18M-94 38L-74 36M97 14L74 18M94 38L74 36"/></g><ellipse cx="0" cy="34" rx="34" ry="24" fill="#fff6df"/>`;
  const whiskers = `<path d="M-62 24L-84 20M-61 33L-83 35M62 24L84 20M61 33L83 35" stroke="${crust.line}" stroke-width="3.500" stroke-linecap="round" opacity="0.7"/>`;
  return {
    back: pair(() => pointedEar(-60, -72, -24, 1, crust, '#ffa9a0')),
    body: `${dough(BUN, crust, marks)}${shine(-62, -44)}`,
    front: mayo,
    faces: faces(`${cheeks(64, 25, '#ff7f7a')}${whiskers}${nose(18, '#f2707f')}`, { mouthY: 27, iris: '#5f9d6a' }),
  };
}

function moka(): Design {
  const crust: Crust = { light: '#d9a274', base: '#b97a4c', toast: '#8a522f', line: '#4b2a1a' };
  const chips = [[-28, -66, 20], [14, -74, -16], [46, -56, 34], [-58, -48, 70]].map(([x, y, a]) => `<path d="M-6 5L0 -8L7 5Z" transform="translate(${x} ${y}) rotate(${a})" fill="#8a5a40" stroke="#8a5a40" stroke-width="4" stroke-linejoin="round"/>`).join('');
  return {
    back: pair(() => roundEar(-64, -72, 31, crust.base, '#f0c79a', crust.line)),
    body: `${dough(BUN, crust)}${drip('#5f3423', crust.line, '#c99a7e')}${chips}`,
    front: '',
    faces: faces(`<ellipse cx="0" cy="33" rx="37" ry="27" fill="#f3d3aa"/>${cheeks(68, 28, '#ff8a70')}<path d="M-11 13Q0 7 11 13Q11 23 0 26Q-11 23 -11 13Z" fill="${FACE_INK}"/><ellipse cx="-3" cy="14" rx="4" ry="2.500" fill="#fff" opacity="0.8"/>`, { gap: 42, y: 4, mouthY: 34 }),
  };
}

function piyo(): Design {
  const crust: Crust = { light: '#fff6b8', base: '#ffe063', toast: '#f3b233', line: '#7a5222' };
  const beak = (open: number): string => `<path d="M-19 21Q0 7 19 21Q0 ${30 - open * 2} -19 21Z" fill="#ff9c3a" stroke="${crust.line}" stroke-width="5" stroke-linejoin="round"/><path d="M-14 24Q0 ${34 + open * 16} 14 24Q0 ${27 + open * 2} -14 24Z" fill="${open > 0 ? '#e0564f' : '#ef7f25'}" stroke="${crust.line}" stroke-width="5" stroke-linejoin="round"/>`;
  const tuft = `<path d="M-15 -84C-24 -116 -4 -140 18 -134C36 -128 34 -106 18 -106C10 -106 8 -114 13 -117C2 -114 4 -98 15 -84Z" fill="${crust.base}" stroke="${crust.line}" stroke-width="${LINE}" stroke-linejoin="round"/><path d="M-8 -86C-34 -90 -40 -108 -30 -116C-22 -104 -10 -102 0 -96Z" fill="${crust.base}" stroke="${crust.line}" stroke-width="${LINE}" stroke-linejoin="round"/>`;
  // 割れ目からのぞくカスタード
  const cream = `<path d="M-74 -52C-46 -74 46 -74 74 -52C58 -38 40 -56 22 -46C6 -38 -8 -56 -26 -46C-42 -38 -58 -40 -74 -52Z" fill="#fffdf0" stroke="${crust.line}" stroke-width="5" stroke-linejoin="round"/>`;
  const base = cheeks(62, 28, '#ff9d5c');
  const look = { rx: 13.5, ry: 17 };
  return {
    back: `${tuft}${pair(() => `<path d="M-90 14C-122 12 -128 44 -110 58C-98 60 -88 50 -84 40Z" fill="${crust.base}" stroke="${crust.line}" stroke-width="${LINE}" stroke-linejoin="round"/>`)}`,
    body: `${dough(BUN, crust)}${cream}${shine(-40, -78, 18, 6, -14, 0.85)}`,
    front: '',
    faces: {
      idle: `${base}${eyes(40, 4, look)}${beak(0)}`,
      blink: `${base}${lineEyes(40, 8, 'closed', 8)}${beak(0)}`,
      happy: `${base}${lineEyes(40, 5, 'happy', 8.5)}${beak(1)}`,
      wow: `${base}${eyes(40, 2, { rx: 15, ry: 19 })}${beak(0.7)}`,
      ...feelings(base, { gap: 40, y: 4 }, { kiri: beak(0), star: beak(1), sad: beak(0) }),
    },
  };
}

function miru(): Design {
  const crust: Crust = { light: '#fff0f3', base: '#ffc4d2', toast: '#f48ca9', line: '#7d3d4d' };
  const ear = (tilt: number, fold: boolean): string => `<g transform="translate(-40 -74) rotate(${tilt})"><path d="M-20 14C-34 -26 -30 -66 -4 -70C22 -68 28 -26 18 14Z" fill="${crust.base}" stroke="${crust.line}" stroke-width="${LINE}" stroke-linejoin="round"/><path d="M-10 6C-18 -22 -16 -48 -3 -52C10 -48 14 -22 8 6Z" fill="#ff94ad"/>${fold ? `<path d="M-27 -38C-24 -66 -2 -76 16 -58C30 -44 22 -18 2 -20C-12 -22 -20 -30 -27 -38Z" fill="${crust.light}" stroke="${crust.line}" stroke-width="7" stroke-linejoin="round"/>` : ''}</g>`;
  const berry = `<g transform="translate(6 -92) rotate(8)"><path d="M0 26C-28 14 -28 -12 -14 -16Q0 -20 14 -16C28 -12 28 14 0 26Z" fill="#f2505f" stroke="${crust.line}" stroke-width="6" stroke-linejoin="round"/><g fill="#ffd9a0"><ellipse cx="-8" cy="-2" rx="2" ry="3"/><ellipse cx="8" cy="-3" rx="2" ry="3"/><ellipse cx="0" cy="8" rx="2" ry="3"/></g><path d="M-18 -16Q-8 -28 0 -18Q8 -28 18 -16Q8 -8 0 -13Q-8 -8 -18 -16Z" fill="#7cc653" stroke="${crust.line}" stroke-width="5" stroke-linejoin="round"/></g>`;
  return {
    back: `${ear(-14, false)}<g transform="scale(-1 1)">${ear(-16, true)}</g>`,
    body: `${dough(BUN, crust)}${drip('#ffffff', crust.line, '#ffe1e9')}`,
    front: berry,
    faces: faces(`${cheeks(64, 28, '#ff5f86')}${nose(17, '#ee5b7d')}`, { lash: true, iris: '#b0526a', mouthY: 27 }),
  };
}

function kame(): Design {
  const crust: Crust = { light: '#eaf7c9', base: '#c4e294', toast: '#8fbd5a', line: '#46632c' };
  const id = uid('h');
  // メロンパンのこうら。かぶるように頭をおおう
  const shell = 'M-104 -8C-112 -70 -62 -108 0 -108C62 -108 112 -70 104 -8C102 8 88 10 76 4C28 -14 -28 -14 -76 4C-88 10 -102 8 -104 -8Z';
  const lines = [-78, -40, 0, 40, 78].map((x) => `M${x - 44} 20L${x + 34} -124M${x + 44} 20L${x - 34} -124`).join('');
  const sugar = [[-70, -40], [-34, -74], [4, -92], [36, -62], [66, -36], [-4, -48], [-46, -18], [48, -88], [22, -26]].map(([x, y]) => `<rect x="${x! - 3}" y="${y! - 3}" width="6" height="6" rx="1.500" transform="rotate(30 ${x} ${y})" fill="#fff" opacity="0.95"/>`).join('');
  const melon = `<defs>${radial(id, [[0, '#fff7b8'], [0.5, '#f0dd7c'], [1, '#d5a94a']], 'cx="0.4" cy="0.3" r="0.8"')}<clipPath id="${id}c"><path d="${shell}"/></clipPath></defs><path d="${shell}" fill="url(#${id})"/><g clip-path="url(#${id}c)"><path d="${lines}" fill="none" stroke="#cf9d3f" stroke-width="7"/>${sugar}</g><path d="${shell}" fill="none" stroke="#6b5322" stroke-width="${LINE}" stroke-linejoin="round"/>${shine(-52, -70, 22, 10, -34, 0.8)}`;
  const leg = `<ellipse cx="-74" cy="74" rx="26" ry="20" transform="rotate(-28 -74 74)" fill="${crust.base}" stroke="${crust.line}" stroke-width="${LINE}"/>`;
  const lid = `<path d="M-56 27C-54 6 -22 6 -20 27C-30 18 -46 18 -56 27Z" fill="${crust.base}"/><path d="M-55 27Q-38 13 -21 25" fill="none" stroke="${FACE_INK}" stroke-width="6.500" stroke-linecap="round"/>`;
  const sleepy = `${eyes(38, 30, { rx: 13.5, ry: 15 })}${pair(() => lid)}`;
  return {
    back: pair(() => leg),
    body: dough(BUN, crust),
    front: melon,
    faces: faces(cheeks(66, 48, '#ff9a86'), { gap: 38, y: 28, mouthY: 52, idle: `${sleepy}${mouth(52, 'smile')}`, blink: `${lineEyes(38, 30, 'closed', 8)}${mouth(52, 'smile')}` }),
  };
}

function berry(): Design {
  const crust: Crust = { light: '#b9c5ff', base: '#8193ea', toast: '#5a67bf', line: '#2f3671' };
  const mask = '<path d="M0 -26C16 -56 70 -50 74 -6C78 46 44 78 0 80C-44 78 -78 46 -74 -6C-70 -50 -16 -56 0 -26Z" fill="#fffaf2"/>';
  const fruit = (x: number, y: number, r: number): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="#4a55b5" stroke="${crust.line}" stroke-width="6"/><path d="M${x - 6} ${y - 5}l5 4l4 -6l3 6l6 -1l-4 5l4 5l-7 0l-3 6l-3 -6l-7 1l4 -6z" fill="#2f3671" transform="rotate(12 ${x} ${y}) scale(1)"/><ellipse cx="${x - r * 0.42}" cy="${y - r * 0.44}" rx="5" ry="3" fill="#fff" opacity="0.7" transform="rotate(-30 ${x - r * 0.42} ${y - r * 0.44})"/>`;
  const topping = `<path d="M10 -98C22 -122 48 -124 58 -112C48 -94 26 -90 10 -98Z" fill="#8fd05e" stroke="${crust.line}" stroke-width="5.500" stroke-linejoin="round"/>${fruit(-22, -94, 20)}${fruit(12, -100, 22)}`;
  const beak = (open: number): string => `<path d="M-17 23Q0 9 17 23Q0 ${34 - open * 3} -17 23Z" fill="#ffb02e" stroke="${crust.line}" stroke-width="5" stroke-linejoin="round"/>${open > 0 ? `<path d="M-12 27Q0 ${32 + open * 18} 12 27Q0 31 -12 27Z" fill="#e0564f" stroke="${crust.line}" stroke-width="5" stroke-linejoin="round"/>` : ''}`;
  const base = cheeks(56, 32, '#ff86a3');
  const look = { rx: 13.5, ry: 17, iris: '#5a67bf' };
  return {
    back: pair(() => `<path d="M-86 4C-118 14 -128 52 -112 66C-98 64 -86 50 -82 36Z" fill="${crust.toast}" stroke="${crust.line}" stroke-width="${LINE}" stroke-linejoin="round"/>`),
    body: `${dough(BUN, crust, mask)}${shine(-64, -56, 14, 8, -44, 0.6)}`,
    front: topping,
    faces: {
      idle: `${base}${eyes(36, 4, look)}${beak(0)}`,
      blink: `${base}${lineEyes(36, 8, 'closed', 8)}${beak(0)}`,
      happy: `${base}${lineEyes(36, 5, 'happy', 8.5)}${beak(1)}`,
      wow: `${base}${eyes(36, 2, { ...look, rx: 15, ry: 19 })}${beak(0.7)}`,
      ...feelings(base, { gap: 36, y: 4, iris: '#5a67bf' }, { kiri: beak(0), star: beak(1), sad: beak(0) }),
    },
  };
}

function panta(): Design {
  const crust: Crust = { light: '#ffffff', base: '#fff8ec', toast: '#ecd2b0', line: '#4c3a33' };
  const dark = '#52433e';
  const sesame = [[-30, -72, 20], [-8, -82, -10], [16, -76, 30], [38, -64, -24], [-48, -54, 50], [2, -62, 8], [26, -54, 60], [-20, -52, -40]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="3.800" transform="rotate(${a} ${x} ${y})" fill="${dark}"/>`).join('');
  const patch = pair(() => `<ellipse cx="-39" cy="7" rx="27" ry="31" transform="rotate(24 -39 7)" fill="${dark}"/>`);
  const white = (rx: number, ry: number, y: number): string => pair(() => `<ellipse cx="-37" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff"/><ellipse cx="-36" cy="${y + 1}" rx="${rx * 0.72}" ry="${ry * 0.78}" fill="#2d211d"/><circle cx="-40" cy="${y - 5}" r="${rx * 0.34}" fill="#fff"/>`);
  const arc = (d: string): string => pair(() => `<path d="${d}" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" transform="translate(-37 6)"/>`);
  const base = `${patch}${cheeks(66, 38, '#ff8f9f')}<path d="M-10 20Q0 14 10 20Q10 29 0 32Q-10 29 -10 20Z" fill="${dark}"/>`;
  return {
    back: pair(() => roundEar(-64, -72, 31, dark, '#6d5b55', crust.line)),
    body: `${dough(BUN, crust, sesame)}`,
    front: '',
    faces: {
      idle: `${base}${white(13, 15, 5)}${mouth(38, 'cat')}`,
      blink: `${base}${arc('M-12 0Q0 9 12 0')}${mouth(38, 'cat')}`,
      happy: `${base}${arc('M-13 6Q0 -12 13 6')}${mouth(38, 'cheer')}`,
      wow: `${base}${white(15, 18, 3)}${mouth(40, 'oh')}`,
      // 目のまわりが黒いので、まゆげはその上に描き、星は目の黒い所に浮かべる
      kiri: `${base}${white(13, 13, 7)}${brows(39, -36, 7, 8, dark)}${mouth(38, 'smile')}`,
      star: `${base}${starEyes(37, 5, 16)}${mouth(38, 'cheer')}`,
      sad: `${base}${white(13, 12, 9)}${brows(39, -36, -6, 7, dark)}${mouth(43, 'wavy')}${sweat(72, -14, 1.200)}`,
    },
  };
}

function hot(): Design {
  const crust: Crust = { light: '#ffe9bd', base: '#f5c781', toast: '#d98f45', line: '#6b3a22' };
  const id = uid('s');
  // ソーセージの、たれ耳
  const ear = `<g transform="translate(-82 -52) rotate(16)"><path d="M-6 -24C16 -30 28 -14 24 12C22 40 18 74 -4 78C-28 78 -32 44 -28 14C-26 -8 -22 -20 -6 -24Z" fill="url(#${id})" stroke="${crust.line}" stroke-width="${LINE}" stroke-linejoin="round"/><path d="M-20 14L14 4M-22 34L14 24M-20 54L10 46" stroke="#a83a26" stroke-width="6" stroke-linecap="round" opacity="0.75"/><path d="M-16 -4Q-14 -12 -6 -14" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity="0.7"/></g>`;
  const mustard = '<path d="M-56 -56L-38 -80L-20 -56L0 -84L20 -56L38 -80L56 -56" fill="none" stroke="#6b3a22" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/><path d="M-56 -56L-38 -80L-20 -56L0 -84L20 -56L38 -80L56 -56" fill="none" stroke="#e8412f" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M-37 -76L-23 -58M1 -80L15 -62" fill="none" stroke="#ff9d8a" stroke-width="4" stroke-linecap="round"/>';
  const snout = `<ellipse cx="0" cy="36" rx="39" ry="28" fill="#fff5e0"/>${cheeks(68, 28, '#ff8a70')}<path d="M-13 15Q0 7 13 15Q13 27 0 31Q-13 27 -13 15Z" fill="${FACE_INK}"/><ellipse cx="-4" cy="16" rx="4.500" ry="2.800" fill="#fff" opacity="0.8"/>`;
  return {
    back: `<defs>${linear(id, [[0, '#f28a5c'], [1, '#cf4f33']])}</defs>`,
    body: `${dough(BUN, crust)}${shine(-72, -34, 13, 8, -56, 0.7)}`,
    front: `${mustard}${pair(() => ear)}`,
    faces: faces(snout, { gap: 40, y: 0, mouthY: 38 }),
  };
}

function kon(): Design {
  const crust: Crust = { light: '#ffcf80', base: '#f5a13c', toast: '#c96f1f', line: '#6a3817' };
  // 食パンのような、少し四角い丸
  const slice = 'M-60 -88C-34 -98 34 -98 60 -88C94 -82 100 -44 95 -8C102 48 78 95 0 95C-78 95 -102 48 -95 -8C-100 -44 -94 -82 -60 -88Z';
  const mask = '<path d="M-110 22C-78 -2 -48 2 -30 16C-14 28 14 28 30 16C48 2 78 -2 110 22V110H-110Z" fill="#fff6e2"/>';
  const honey = `<path d="M-50 -92C-20 -102 20 -102 50 -92C54 -76 44 -72 40 -80C36 -60 22 -62 20 -78C14 -66 2 -68 -2 -80C-8 -52 -26 -54 -28 -78C-34 -70 -52 -74 -50 -92Z" fill="#ffc93c" stroke="${crust.line}" stroke-width="5" stroke-linejoin="round"/>`;
  const butter = `<g transform="translate(2 -100) rotate(-7)"><path d="M-26 -10L18 -14Q26 -14 27 -7L28 8Q28 15 20 16L-20 18Q-28 18 -29 10L-31 -2Q-31 -9 -26 -10Z" fill="#fff3a3" stroke="${crust.line}" stroke-width="6" stroke-linejoin="round"/><path d="M-20 -3L16 -6" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>`;
  return {
    back: pair(() => pointedEar(-60, -74, -20, 1.12, crust, '#fff0d6', '#7a4526')),
    body: `${dough(slice, crust, mask)}${shine(-70, -48, 14, 8, -50, 0.65)}`,
    front: `${honey}${butter}`,
    faces: faces(`${cheeks(66, 32, '#ff8a5c')}${nose(20, FACE_INK)}`, { gap: 40, y: 2, mouthY: 29, iris: '#a8682e' }),
  };
}

function korone(): Design {
  const crust: Crust = { light: '#fbf7ff', base: '#e3d6fb', toast: '#b9a3e6', line: '#574480' };
  // もこもこの毛
  const bumps = 13;
  const wool = `M${Array.from({ length: bumps }, (_, i) => {
    const [a, b] = [i, i + 1].map((k) => (k / bumps) * Math.PI * 2 - Math.PI / 2) as [number, number];
    const m = (a + b) / 2;
    const p = (angle: number, r: number): string => `${round(Math.cos(angle) * r)} ${round(Math.sin(angle) * r)}`;
    return `${i === 0 ? `${p(a, 90)}` : ''}Q${p(m, 124)} ${p(b, 90)}`;
  }).join('')}Z`;
  const id = uid('c');
  // チョココロネのつの
  const horn = `<g transform="translate(-86 -28) rotate(-16)"><path d="M26 -30C6 -46 -30 -36 -36 -4C-40 22 -24 42 -8 44C-2 38 -6 30 -10 22C-16 6 -4 -4 14 0C30 2 36 -20 26 -30Z" fill="url(#${id})" stroke="#6b3f24" stroke-width="${LINE}" stroke-linejoin="round"/><path d="M8 -36Q-4 -20 0 -4M-14 -34Q-16 -18 -12 0M-32 -16Q-22 -4 -14 10M-36 8Q-24 14 -12 20" fill="none" stroke="#a5622c" stroke-width="5" stroke-linecap="round"/><ellipse cx="22" cy="-15" rx="10" ry="14" transform="rotate(16 22 -15)" fill="#5f3423" stroke="#6b3f24" stroke-width="5"/></g>`;
  const curl = '<g fill="none" stroke="#b9a3e6" stroke-width="6" stroke-linecap="round"><path d="M-22 -80q10 -12 20 0q4 10 -8 10"/><path d="M14 -74q10 -12 20 0q4 10 -8 10"/><path d="M-84 34q-4 12 8 14"/><path d="M84 34q4 12 -8 14"/></g>';
  const face = '<path d="M0 -44C40 -46 62 -20 60 14C58 50 36 72 0 72C-36 72 -58 50 -60 14C-62 -20 -40 -46 0 -44Z" fill="#fff1dd" stroke="#574480" stroke-width="6"/>';
  const lids = `${lineEyes(29, 12, 'closed', 8)}<path d="M-44 14l-7 5M44 14l7 5" stroke="${FACE_INK}" stroke-width="4" stroke-linecap="round"/>`;
  const zzz = `${lids}${mouth(36, 'smile')}`;
  return {
    back: '',
    body: `${dough(wool, crust)}${curl}${face}`,
    front: `<defs>${linear(id, [[0, '#f7c981'], [1, '#d98c3f']])}</defs>${pair(() => horn)}`,
    faces: faces(`${cheeks(44, 32, '#ff8fa8', 0.85)}${nose(25, '#c08a6a')}`, { gap: 28, y: 8, mouthY: 36, idle: zzz, blink: `${eyes(28, 8, { rx: 11, ry: 14 })}${mouth(36, 'smile')}` }),
  };
}

function leo(): Design {
  const crust: Crust = { light: '#ffeeb0', base: '#ffd673', toast: '#eda63c', line: '#70401c' };
  const id = uid('b');
  // ちぎりパンのたてがみ
  const buns = Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * Math.PI * 2 - Math.PI / 2;
    const [x, y] = [round(Math.cos(a) * 80), round(Math.sin(a) * 80)];
    return `<circle cx="${x}" cy="${y}" r="32" fill="url(#${id})" stroke="${crust.line}" stroke-width="${LINE}"/><ellipse cx="${x - 8}" cy="${y - 12}" rx="10" ry="5.500" transform="rotate(-24 ${x - 8} ${y - 12})" fill="#fff" opacity="0.6"/>`;
  }).join('');
  const head = 'M0 -72C46 -72 74 -44 74 -2C74 46 46 74 0 74C-46 74 -74 46 -74 -2C-74 -44 -46 -72 0 -72Z';
  return {
    back: `<defs>${radial(id, [[0, '#f7b45c'], [0.6, '#e08a34'], [1, '#b8611c']], 'cx="0.4" cy="0.32" r="0.8"')}</defs>${buns}`,
    body: `${dough(head, crust)}${shine(-42, -46, 15, 8, -34, 0.8)}`,
    front: '',
    faces: faces(`<ellipse cx="0" cy="34" rx="33" ry="23" fill="#fff7e0"/>${cheeks(50, 26, '#ff8a5c', 0.9)}<path d="M-12 14Q0 7 12 14Q11 25 0 29Q-11 25 -12 14Z" fill="#7a4526"/><g fill="#d9a04e"><circle cx="-20" cy="34" r="2.600"/><circle cx="-15" cy="41" r="2.600"/><circle cx="20" cy="34" r="2.600"/><circle cx="15" cy="41" r="2.600"/></g>`, { gap: 32, y: -4, mouthY: 35, iris: '#a8682e' }),
  };
}

function wani(): Design {
  const crust: Crust = { light: '#c0f3e6', base: '#7ad8c6', toast: '#43a896', line: '#1f5f59' };
  const id = uid('w');
  // クロワッサンの、しましまのずきん
  const roll = (x: number, w: number, h: number): string => `<path d="M${x - w} -52C${x - w - 4} ${-52 - h} ${x + w + 4} ${-52 - h} ${x + w} -52C${x + w * 0.6} -40 ${x - w * 0.6} -40 ${x - w} -52Z" fill="url(#${id})" stroke="#70401c" stroke-width="${LINE}" stroke-linejoin="round"/><path d="M${x - w * 0.4} ${-58 - h * 0.42}Q${x - w * 0.1} ${-62 - h * 0.56} ${x + w * 0.3} ${-60 - h * 0.5}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.65"/>`;
  const croissant = `<defs>${linear(id, [[0, '#fbd08a'], [0.6, '#eda24a'], [1, '#c9742a']])}</defs>${roll(-76, 24, 34)}${roll(76, 24, 34)}${roll(-42, 30, 62)}${roll(42, 30, 62)}${roll(0, 34, 80)}`;
  const snout = `<path d="M-62 34C-64 14 -30 8 0 8C30 8 64 14 62 34C64 58 34 70 0 70C-34 70 -64 58 -62 34Z" fill="#d6f8ec" stroke="${crust.toast}" stroke-width="5"/><g fill="${crust.line}"><ellipse cx="-13" cy="20" rx="4.500" ry="3.500"/><ellipse cx="13" cy="20" rx="4.500" ry="3.500"/></g>`;
  const teeth = (y: number): string => [-34, -12, 12, 34].map((x) => `<path d="M${x - 7} ${y - Math.abs(x) * 0.1}L${x} ${y + 13 - Math.abs(x) * 0.1}L${x + 7} ${y - Math.abs(x) * 0.1}Z" fill="#fff" stroke="${crust.line}" stroke-width="3.500" stroke-linejoin="round"/>`).join('');
  const grin = `<path d="M-46 36Q0 52 46 36" fill="none" stroke="${FACE_INK}" stroke-width="6" stroke-linecap="round"/>${teeth(43)}`;
  const jaw = `<path d="M-46 32Q0 44 46 32Q44 70 0 72Q-44 70 -46 32Z" fill="#9c3b46" stroke="${FACE_INK}" stroke-width="6" stroke-linejoin="round"/><ellipse cx="0" cy="62" rx="20" ry="8" fill="#ff8d9c"/>${teeth(38)}`;
  const base = `${snout}${cheeks(72, 18, '#ff9a86', 0.9)}`;
  const look = { rx: 13.5, ry: 17, iris: '#3f8f84' };
  return {
    back: '',
    body: dough(BUN, crust),
    front: croissant,
    faces: {
      idle: `${base}${eyes(38, -14, look)}${grin}`,
      blink: `${base}${lineEyes(38, -10, 'closed', 8)}${grin}`,
      happy: `${base}${lineEyes(38, -12, 'happy', 8.5)}${jaw}`,
      wow: `${base}${eyes(38, -16, { ...look, rx: 15, ry: 19 })}${jaw}`,
      ...feelings(base, { gap: 38, y: -13, iris: '#3f8f84' }, { kiri: grin, star: jaw, sad: `<path d="M-40 48Q0 32 40 48" fill="none" stroke="${FACE_INK}" stroke-width="6" stroke-linecap="round"/>` }),
    },
  };
}

const DESIGNS: Readonly<Record<BreadKind, () => Design>> = { tsuna, moka, piyo, miru, kame, berry, panta, hot, kon, korone, leo, wani };

const cache = new Map<BreadKind, Design>();

/** 描く範囲。耳やトッピングまで入る広さ。 */
const BOX = { x: -140, y: -156, w: 280, h: 280 };

/** パンの絵。r は、盤面での半径。 */
export function breadArt(kind: BreadKind, face: BreadFace = 'idle', r = 0.6): Art {
  let design = cache.get(kind);
  if (!design) cache.set(kind, (design = DESIGNS[kind]()));
  // 食べ物を頭に乗せているパンでも、顔が隠れないように、顔はトッピングのあとに描く
  return { body: `${design.back}${design.body}${design.front}${design.faces[face]}`, box: BOX, unit: 100 / r };
}
