/**
 * まめだぬきのイラスト。
 *
 * お団子を持っていってしまった、にくめないいたずらっ子たち。
 * 体の半径を 100 目盛りとして描き、前足は表情の側に入れてポーズを変える。
 */
import { TANUKI } from '../game/tanuki';
import type { TanukiKind } from '../game/tanuki';
import type { TanukiFace, TanukiRig } from './characters';
import { cheeks, FACE_INK, lineEyes, mouth, sweat } from './faceParts';
import { linear, radial, round, uid } from './svg';
import type { Art } from './svg';
import { maple } from './worlds/parts';

/** 毛の色。 */
interface Fur {
  readonly light: string;
  readonly base: string;
  readonly shade: string;
  /** 目のまわりと手足。 */
  readonly dark: string;
  readonly cream: string;
}

/** 輪郭線の色と太さ。 */
const LINE = '#4b2d22';
const WIDTH = 8;

const BROWN: Fur = { light: '#dcac7c', base: '#c08a5a', shade: '#94603d', dark: '#76503a', cream: '#fbecd3' };
const BABY: Fur = { light: '#efc79a', base: '#dba878', shade: '#b57f55', dark: '#93674a', cream: '#fff4e0' };
const ROSE: Fur = { light: '#edbd97', base: '#cf9670', shade: '#a2684a', dark: '#7f5343', cream: '#fff1de' };
const DEEP: Fur = { light: '#c4946b', base: '#a3714b', shade: '#784b31', dark: '#5d3c2c', cream: '#f8e6ca' };

/** 赤鬼に化けたときの毛。 */
const RED: Fur = { light: '#ff9d86', base: '#ec6552', shade: '#b43c37', dark: '#7e2b2d', cream: '#ffe9d8' };
/** 大王の、つやのある金茶色の毛。 */
const GOLD: Fur = { light: '#f0c078', base: '#d2964a', shade: '#97622a', dark: '#6d4526', cream: '#fff3d8' };

/** 頭が小さく、おなかがまるい体。 */
const BODY = 'M0 -90C47 -90 81 -68 88 -32C92 -12 101 8 101 36C101 77 66 97 0 97C-66 97 -101 77 -101 36C-101 8 -92 -12 -88 -32C-81 -68 -47 -90 0 -90Z';

/** 葉っぱ。化けるときに頭に乗せる。 */
export function leaf(x: number, y: number, angle: number, size: number): string {
  const id = uid('l');
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})"><defs>${linear(id, [[0, '#b2e67d'], [1, '#6dbb45']])}</defs><path d="M-44 6C-34 -34 20 -42 48 -12C26 22 -18 28 -44 6Z" fill="url(#${id})" stroke="#3f7030" stroke-width="7" stroke-linejoin="round"/><path d="M-58 14Q-20 2 24 -8M-22 4Q-14 -10 -10 -17M-4 0Q6 -10 10 -19M-12 6Q-2 12 6 14" fill="none" stroke="#3f7030" stroke-width="5" stroke-linecap="round"/></g>`;
}

/** 三色団子の串。 */
function dango(x: number, y: number, angle: number, size = 1): string {
  const ball = (cy: number, color: string): string => `<circle cy="${cy}" r="16" fill="${color}" stroke="${LINE}" stroke-width="5.5"/><path d="M-8 ${cy - 6}q3 -5 8 -5" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`;
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})"><path d="M0 46V-62" stroke="${LINE}" stroke-width="10" stroke-linecap="round"/><path d="M0 46V-62" stroke="#efc98d" stroke-width="4" stroke-linecap="round"/>${ball(8, '#a5d977')}${ball(-20, '#fffaf0')}${ball(-48, '#ffa9bd')}</g>`;
}

/** 前足。 */
function arm(x: number, y: number, angle: number, fur: Fur): string {
  return `<ellipse rx="15" ry="25" transform="translate(${x} ${y}) rotate(${angle})" fill="${fur.dark}" stroke="${LINE}" stroke-width="6.5"/>`;
}

/** 白目のある、くりくりした目。pupil を小さくすると、びっくりした目になる。 */
function roundEyes(y: number, size: number, pupil: number, look = 0): string {
  const one = (x: number): string => `<g transform="translate(${x} ${y})"><ellipse rx="${size}" ry="${size * 1.1}" fill="#fff" stroke="${FACE_INK}" stroke-width="4"/><ellipse cx="${look}" cy="1.5" rx="${pupil}" ry="${pupil * 1.12}" fill="${FACE_INK}"/><circle cx="${look - pupil * 0.3}" cy="${-pupil * 0.36}" r="${pupil * 0.36}" fill="#fff"/><circle cx="${look + pupil * 0.36}" cy="${pupil * 0.5}" r="${pupil * 0.17}" fill="#fff"/></g>`;
  return one(-36) + one(36);
}

/** 牙がのぞく、にやりとした口。 */
function smirk(y: number): string {
  return `<path d="M-17 ${y - 1}Q-8 ${y + 8} 0 ${y}Q8 ${y + 8} 17 ${y - 1}" fill="none" stroke="${FACE_INK}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 ${y + 5}l4.5 8.5 4 -9.500z" fill="#fff" stroke="${FACE_INK}" stroke-width="3" stroke-linejoin="round"/>`;
}

/** 種類ごとに変えられる、顔の部分。 */
interface FaceParts {
  readonly idleArms?: string;
  readonly brows?: string;
  /** ふだんの口。 */
  readonly mouth?: string;
  readonly nose?: string;
  /** どの表情でも消えない、ひげなど。under は口の奥、over は口の手前に描く。 */
  readonly under?: string;
  readonly over?: string;
  /** 口の高さ。ひげがあるときは、下へずらす。 */
  readonly mouthY?: number;
}

/** 顔の表情。どのたぬきにも共通の部分。 */
function faceOf(fur: Fur, extra: FaceParts = {}): Record<TanukiFace, string> {
  const blush = cheeks(63, 10, '#ff7a72', 0.86);
  const nose = extra.nose ?? `<ellipse cy="-2" rx="11" ry="8" fill="${FACE_INK}"/><ellipse cx="-3.5" cy="-4.5" rx="3.6" ry="2.2" fill="#fff" opacity="0.85"/>`;
  const down = arm(-72, 50, 28, fur) + arm(72, 50, -28, fur);
  const drum = arm(-50, 54, 58, fur) + arm(50, 54, -58, fur);
  const up = arm(-80, 14, -30, fur) + arm(80, 14, 30, fur);
  const lids = extra.brows ?? '';
  const { under = '', over = '', mouthY = 16 } = extra;
  const lips = (shape: string): string => `${under}${shape}${over}`;
  const calm = lips(extra.mouth ?? smirk(mouthY - 2));
  const plaster = `<g transform="translate(44 -58) rotate(24)"><rect x="-19" y="-8" width="38" height="16" rx="7" fill="#ffd9a8" stroke="${LINE}" stroke-width="4"/><path d="M-5 -3v6M0 -3v6M5 -3v6" stroke="#d99a5e" stroke-width="2.5" stroke-linecap="round"/></g>`;
  return {
    idle: `${blush}${nose}${roundEyes(-22, 14.5, 10, 0)}${lids}${calm}${extra.idleArms ?? down}`,
    blink: `${blush}${nose}${lineEyes(36, -20, 'closed')}${lids}${calm}${extra.idleArms ?? down}`,
    scared: `${nose}${roundEyes(-24, 19, 5.5)}${lips(mouth(mouthY, 'wavy'))}${up}${sweat(-84, -42)}${sweat(88, -52, 0.85)}`,
    hurt: `${blush}${nose}${lineEyes(36, -22, 'tight')}${lips(mouth(mouthY, 'wavy'))}${plaster}${down}${sweat(-58, -6, 0.75)}`,
    laugh: `${blush}${nose}${lineEyes(36, -21, 'happy')}${lips(mouth(mouthY, 'cheer'))}${drum}`,
  };
}

/** 種類ごとの描き方。 */
interface Design {
  readonly fur: Fur;
  /** 体の後ろに描く物。 */
  readonly behind?: string;
  /** 体の上に重ねる物。顔よりは奥。 */
  readonly wear?: string;
  readonly hat: string;
  readonly faces: Record<TanukiFace, string>;
}

function chibi(): Design {
  // 赤い前かけの赤ちゃん
  const bib = `<path d="M-52 26Q0 48 52 26Q58 74 0 84Q-58 74 -52 26Z" fill="#f0626b" stroke="${LINE}" stroke-width="6.5" stroke-linejoin="round"/><path d="M-40 38Q0 55 40 38" fill="none" stroke="#ff9aa0" stroke-width="5" stroke-linecap="round"/><circle cy="65" r="8" fill="#ffe08a"/>`;
  return { fur: BABY, wear: bib, hat: leaf(4, -96, -8, 0.92), faces: faceOf(BABY) };
}

function mame(): Design {
  return { fur: BROWN, hat: leaf(2, -97, -6, 1.1), faces: faceOf(BROWN, { idleArms: arm(-72, 50, 28, BROWN) + dango(94, 14, 14, 1.02) + arm(78, 46, 24, BROWN) }) };
}

function kasa(): Design {
  // 唐草模様の風呂敷に、お団子をどっさり包んでいる
  const curl = (x: number, y: number, s: number): string => `<path d="M${x} ${y}c${-9 * s} ${-3 * s} ${-9 * s} ${-15 * s} ${1 * s} ${-14 * s}c${7 * s} ${1 * s} ${6 * s} ${10 * s} ${-1 * s} ${8 * s}"/>`;
  const bundle = `<g transform="translate(-84 -4)"><circle r="46" fill="#4a9a63" stroke="${LINE}" stroke-width="${WIDTH}"/><g fill="none" stroke="#e8f7d8" stroke-width="4.5" stroke-linecap="round">${curl(-14, -8, 1.1)}${curl(-20, 26, 1)}${curl(-2, 34, 0.9)}${curl(-32, 6, 0.8)}</g></g>`;
  const knot = `<g stroke="${LINE}" stroke-width="6.5" stroke-linejoin="round" fill="#4a9a63"><path d="M-92 4Q-40 40 0 38Q40 40 92 4L90 22Q44 56 0 52Q-44 56 -90 22Z"/><path d="M0 44C-14 30 -36 40 -34 54C-32 64 -10 60 0 48Z"/><path d="M0 44C14 30 36 40 34 54C32 64 10 60 0 48Z"/><circle cy="46" r="9"/></g>`;
  const id = uid('k');
  const hat = `<defs>${linear(id, [[0, '#f7dc9c'], [1, '#d9ab5f']])}</defs><path d="M0 -146Q12 -146 24 -132L112 -56Q122 -44 104 -42Q0 -66 -104 -42Q-122 -44 -112 -56L-24 -132Q-12 -146 0 -146Z" fill="url(#${id})" stroke="${LINE}" stroke-width="${WIDTH}" stroke-linejoin="round"/>
<g fill="none" stroke="#b98440" stroke-width="4.5" stroke-linecap="round"><path d="M-28 -122Q0 -130 28 -122M-52 -101Q0 -114 52 -101M-77 -79Q0 -95 77 -79"/><path d="M-8 -138L-52 -58M8 -138L52 -58M0 -138V-62"/></g><path d="M-44 -112Q-24 -132 -12 -138" stroke="#fff3cf" stroke-width="6" stroke-linecap="round" fill="none"/>`;
  return { fur: BROWN, behind: bundle, wear: knot, hat, faces: faceOf(BROWN) };
}

function kabuto(): Design {
  const id = uid('h');
  // 金の鍬形がついた、紺色のかぶと
  const horns = `<path d="M-9 -84C-46 -98 -74 -134 -66 -172C-46 -140 -24 -122 0 -116C24 -122 46 -140 66 -172C74 -134 46 -98 9 -84Z" fill="#ffd24a" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><path d="M-56 -146Q-44 -120 -18 -106" fill="none" stroke="#fff2b0" stroke-width="5" stroke-linecap="round"/>`;
  const bowl = `<defs>${linear(id, [[0, '#7486c9'], [1, '#3c4a86']])}</defs><g stroke="${LINE}" stroke-linejoin="round"><path d="M-88 -52Q-122 -58 -116 -22Q-112 -2 -92 -8Q-82 -26 -88 -52Z" fill="#e8505b" stroke-width="7"/><path d="M88 -52Q122 -58 116 -22Q112 -2 92 -8Q82 -26 88 -52Z" fill="#e8505b" stroke-width="7"/>
<path d="M-94 -46C-96 -122 96 -122 94 -46Q0 -72 -94 -46Z" fill="url(#${id})" stroke-width="${WIDTH}"/></g><g fill="none" stroke="#2c3765" stroke-width="4" stroke-linecap="round"><path d="M-54 -62Q-50 -88 -30 -98M54 -62Q50 -88 30 -98"/></g><path d="M-98 -44Q0 -74 98 -44L94 -30Q0 -58 -94 -30Z" fill="#ffd24a" stroke="${LINE}" stroke-width="6.5" stroke-linejoin="round"/><g fill="${LINE}"><circle cx="-60" cy="-45" r="3"/><circle cx="-20" cy="-53" r="3"/><circle cx="20" cy="-53" r="3"/><circle cx="60" cy="-45" r="3"/></g><path d="M-74 -70Q-62 -90 -44 -98" stroke="#b9c5f2" stroke-width="6.5" stroke-linecap="round" fill="none"/>`;
  // 胸当て
  const plate = `<path d="M-64 30Q0 46 64 30L70 78Q0 96 -70 78Z" fill="#4f5f9f" stroke="${LINE}" stroke-width="6.5" stroke-linejoin="round"/><g stroke="#ff8088" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="3 12"><path d="M-54 48Q0 62 54 48M-56 64Q0 79 56 64" fill="none"/></g>`;
  return { fur: BROWN, wear: plate, hat: bowl + horns, faces: faceOf(BROWN) };
}

function oyabun(): Design {
  // お団子を独り占めして、王さま気どり
  const cape = `<path d="M-70 -6C-118 10 -142 60 -132 100C-90 112 90 112 132 100C142 60 118 10 70 -6Z" fill="#d8434f" stroke="${LINE}" stroke-width="${WIDTH}" stroke-linejoin="round"/><path d="M-122 88Q-120 50 -100 26M122 88Q120 50 100 26" fill="none" stroke="#a82f3c" stroke-width="6" stroke-linecap="round"/>`;
  const collar = `<path d="M-96 6Q-108 24 -96 36Q-86 48 -70 42Q-58 56 -40 48Q-24 62 0 52Q24 62 40 48Q58 56 70 42Q86 48 96 36Q108 24 96 6Q50 36 0 34Q-50 36 -96 6Z" fill="#fffaf2" stroke="${LINE}" stroke-width="6.5" stroke-linejoin="round"/><g fill="${LINE}"><ellipse cx="-80" cy="27" rx="3" ry="5"/><ellipse cx="-50" cy="38" rx="3" ry="5"/><ellipse cx="-24" cy="43" rx="3" ry="5"/><ellipse cx="24" cy="43" rx="3" ry="5"/><ellipse cx="50" cy="38" rx="3" ry="5"/><ellipse cx="80" cy="27" rx="3" ry="5"/></g><circle cy="48" r="12" fill="#ffd24a" stroke="${LINE}" stroke-width="5.5"/>`;
  const ball = (x: number, y: number, color: string): string => `<circle cx="${x}" cy="${y}" r="15" fill="${color}" stroke="${LINE}" stroke-width="6"/><path d="M${x - 7} ${y - 5}q3 -4 7 -4" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>`;
  const id = uid('q');
  const crown = `<defs>${linear(id, [[0, '#ffe58a'], [1, '#f5b52e']])}</defs><path d="M-56 -76L-66 -134L-30 -110L0 -148L30 -110L66 -134L56 -76Q0 -94 -56 -76Z" fill="url(#${id})" stroke="${LINE}" stroke-width="${WIDTH}" stroke-linejoin="round"/><path d="M-52 -88Q0 -106 52 -88" fill="none" stroke="#d9902a" stroke-width="5"/><g stroke="${LINE}" stroke-width="4"><circle cy="-108" r="8" fill="#f0626b"/><circle cx="-30" cy="-101" r="5.5" fill="#7fd0f0"/><circle cx="30" cy="-101" r="5.5" fill="#7fd0f0"/></g>${ball(-66, -142, '#ffa9bd')}${ball(0, -158, '#fffaf0')}${ball(66, -142, '#a5d977')}`;
  const thick = `<path d="M-60 -52Q-40 -58 -18 -42M60 -52Q40 -58 18 -42" fill="none" stroke="${FACE_INK}" stroke-width="12" stroke-linecap="round"/>`;
  return { fur: DEEP, behind: cape, wear: collar, hat: crown, faces: faceOf(DEEP, { brows: thick }) };
}

function ukiwa(): Design {
  const id = uid('u');
  // あひるの浮き輪。奥の半分は体の後ろに描く
  const back = `<ellipse cy="46" rx="121" ry="34" fill="#f0b72f" stroke="${LINE}" stroke-width="${WIDTH}"/>`;
  const front = `<defs>${linear(id, [[0, '#ffe680'], [1, '#f7bd35']])}</defs><path d="M-124 44C-126 82 -68 101 0 101C68 101 126 82 124 44C122 32 108 33 99 42C82 58 42 65 0 65C-42 65 -82 58 -99 42C-108 33 -122 32 -124 44Z" fill="url(#${id})" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><path d="M-60 88Q-20 95 26 93" fill="none" stroke="#fff6c8" stroke-width="6" stroke-linecap="round" opacity="0.9"/>`;
  const duck = `<g transform="translate(-101 24)"><path d="M-22 6C-46 4 -48 18 -34 22C-28 24 -20 22 -16 18Z" fill="#ff9a3d" stroke="${LINE}" stroke-width="5.5" stroke-linejoin="round"/><circle r="26" fill="#ffe373" stroke="${LINE}" stroke-width="7"/><path d="M2 -26q0 -12 10 -13M-3 -26q-6 -9 -1 -15" fill="none" stroke="${LINE}" stroke-width="5" stroke-linecap="round"/><ellipse cx="-9" cy="-4" rx="4.5" ry="6" fill="${LINE}"/><circle cx="-10.500" cy="-6.500" r="1.700" fill="#fff"/><ellipse cx="4" cy="8" rx="6.500" ry="4" fill="#ff9f7a" opacity="0.85"/></g>`;
  // 水中めがねを、おでこに上げている
  const lens = uid('g');
  const goggles = `<defs>${linear(lens, [[0, '#d5f5ff'], [1, '#77c9ee']])}</defs><path d="M-92 -44Q-80 -66 -58 -70M92 -44Q80 -66 58 -70" fill="none" stroke="${LINE}" stroke-width="17" stroke-linecap="round"/><path d="M-92 -44Q-80 -66 -58 -70M92 -44Q80 -66 58 -70" fill="none" stroke="#3f5f8f" stroke-width="7" stroke-linecap="round"/><path d="M88 -30Q116 -34 113 -74V-140" fill="none" stroke="${LINE}" stroke-width="24" stroke-linecap="round"/><path d="M88 -30Q116 -34 113 -74V-140" fill="none" stroke="#ff7a6b" stroke-width="12" stroke-linecap="round"/><path d="M113 -130V-142" stroke="#fff" stroke-width="12" stroke-linecap="round"/>
<path d="M-58 -76Q0 -94 58 -76Q68 -58 54 -46Q34 -38 20 -47Q10 -56 0 -56Q-10 -56 -20 -47Q-34 -38 -54 -46Q-68 -58 -58 -76Z" fill="url(#${lens})" stroke="${LINE}" stroke-width="13" stroke-linejoin="round"/><path d="M-58 -76Q0 -94 58 -76Q68 -58 54 -46Q34 -38 20 -47Q10 -56 0 -56Q-10 -56 -20 -47Q-34 -38 -54 -46Q-68 -58 -58 -76Z" fill="none" stroke="#ff7a6b" stroke-width="5" stroke-linejoin="round"/><path d="M-44 -70l-8 12M-32 -73l-9 16" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`;
  return { fur: BROWN, behind: back, wear: front + duck, hat: leaf(-14, -100, -14, 0.72) + goggles, faces: faceOf(BROWN, { idleArms: arm(-62, 34, 46, BROWN) + arm(62, 34, -46, BROWN) }) };
}

function okami(): Design {
  // 朝顔の浴衣に、お団子のかんざし。きりっとした浜の女将さん
  const asagao = (x: number, y: number, s: number, color: string): string => `<g transform="translate(${x} ${y}) scale(${s})"><circle r="13" fill="${color}"/><path d="M0 -13V13M-12.400 -4L12.400 4M-7.600 10.500L7.600 -10.500" stroke="#fff" stroke-width="3" opacity="0.85"/><circle r="4" fill="#fff"/></g>`;
  const robe = 'M-94 12Q-112 44 -100 72Q-78 100 0 100Q78 100 100 72Q112 44 94 12Q54 34 0 36Q-54 34 -94 12Z';
  const id = uid('y');
  const yukata = `<defs><clipPath id="${id}"><path d="${robe}"/></clipPath></defs><path d="${robe}" fill="#3d4d92"/><g clip-path="url(#${id})">${asagao(-78, 44, 1, '#ff9fc0')}${asagao(-46, 90, 0.85, '#9fd6f5')}${asagao(76, 40, 0.95, '#9fd6f5')}${asagao(50, 92, 1, '#ff9fc0')}${asagao(-96, 78, 0.7, '#cdb6ff')}${asagao(98, 72, 0.75, '#cdb6ff')}<path d="M-120 58Q0 86 120 58V80Q0 110 -120 80Z" fill="#f0626b" stroke="${LINE}" stroke-width="6"/><path d="M-120 69Q0 97 120 69" fill="none" stroke="#ffe08a" stroke-width="6"/></g>
<path d="M-56 24L8 70L18 58L-34 27Z" fill="#fffaf2" stroke="${LINE}" stroke-width="5" stroke-linejoin="round"/><path d="M56 24L-10 72L-22 60L34 27Z" fill="#fffaf2" stroke="${LINE}" stroke-width="5" stroke-linejoin="round"/><path d="${robe}" fill="none" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><circle cy="84" r="9" fill="#ffe08a" stroke="${LINE}" stroke-width="5"/>`;
  const hair = '#4b2b2b';
  const bangs = `<path d="M-84 -40C-88 -92 -46 -108 0 -108C46 -108 88 -92 84 -40C74 -58 56 -70 30 -74Q10 -62 -14 -76C-46 -74 -74 -60 -84 -40Z" fill="${hair}" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><path d="M-60 -74Q-40 -92 -12 -96" fill="none" stroke="#8a5a55" stroke-width="6" stroke-linecap="round"/>`;
  const bun = `<circle cy="-128" r="34" fill="${hair}" stroke="${LINE}" stroke-width="7"/><path d="M-20 -136Q-10 -152 8 -152M-22 -122Q0 -108 22 -124" fill="none" stroke="#8a5a55" stroke-width="5" stroke-linecap="round"/><path d="M-26 -104Q0 -92 26 -104" fill="none" stroke="#f0626b" stroke-width="10" stroke-linecap="round"/>`;
  const ball = (x: number, y: number, color: string): string => `<circle cx="${x}" cy="${y}" r="12" fill="${color}" stroke="${LINE}" stroke-width="5"/><path d="M${x - 6} ${y - 4}q3 -4 6 -4" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`;
  const kanzashi = `<path d="M-52 -108L72 -158" stroke="${LINE}" stroke-width="9" stroke-linecap="round"/><path d="M-52 -108L72 -158" stroke="#ffd24a" stroke-width="4" stroke-linecap="round"/>${bun}${ball(46, -148, '#a5d977')}${ball(66, -156, '#fffaf0')}${ball(86, -164, '#ffa9bd')}`;
  // まつげと、下がり気味のまゆ、口もとのほくろ
  const lashes = `<path d="M50 -34l10 -7M53 -26l11 -3M-50 -34l-10 -7M-53 -26l-11 -3" stroke="${FACE_INK}" stroke-width="4.500" stroke-linecap="round"/><path d="M-50 -50Q-36 -58 -24 -50M50 -50Q36 -58 24 -50" fill="none" stroke="${FACE_INK}" stroke-width="6" stroke-linecap="round"/><circle cx="24" cy="22" r="2.800" fill="${FACE_INK}"/>`;
  const lips = `<path d="M-12 13Q-5 7 0 11Q5 7 12 13Q6 24 0 24Q-6 24 -12 13Z" fill="#ee5570" stroke="${FACE_INK}" stroke-width="3.500" stroke-linejoin="round"/><path d="M-9 14Q0 17 9 14" fill="none" stroke="${FACE_INK}" stroke-width="2.500"/>`;
  // 金魚のうちわ
  const uchiwa = `<g transform="translate(108 4) rotate(14)"><path d="M0 30V78" stroke="${LINE}" stroke-width="13" stroke-linecap="round"/><path d="M0 30V78" stroke="#efc98d" stroke-width="6" stroke-linecap="round"/><ellipse rx="40" ry="36" fill="#fffaf2" stroke="${LINE}" stroke-width="6.500"/><path d="M0 34V6M-14 32L-6 6M14 32L6 6" stroke="#e8d3ae" stroke-width="3.500"/><g transform="translate(-3 -6)"><path d="M14 0Q28 -14 30 -2Q30 10 14 2Z" fill="#ff8d80"/><ellipse rx="17" ry="11" fill="#f0525f"/><circle cx="-8" cy="-2" r="2.600" fill="#fff"/><path d="M0 -10q6 -8 11 -2z" fill="#ff8d80"/></g></g>`;
  return { fur: ROSE, wear: yukata, hat: bangs + kanzashi, faces: faceOf(ROSE, { brows: lashes, mouth: lips, idleArms: arm(-72, 50, 28, ROSE) + uchiwa + arm(80, 46, 22, ROSE) }) };
}

function mino(): Design {
  // 落ち葉と小枝を集めた、みのむしの袋にもぐりこんでいる
  const bag = 'M-100 10C-116 44 -106 88 -72 98C-40 108 40 108 72 98C106 88 116 44 100 10C74 34 40 40 0 40C-40 40 -74 34 -100 10Z';
  const id = uid('m');
  const patch = (x: number, y: number, a: number, s: number, color: string, ink?: string): string => `<g transform="translate(${x} ${y}) rotate(${a})">${maple(s, color, ink)}</g>`;
  const twig = (x: number, y: number, a: number, w: number): string => `<path d="M${-w / 2} 0H${w / 2}" transform="translate(${x} ${y}) rotate(${a})" stroke="${LINE}" stroke-width="12" stroke-linecap="round"/><path d="M${-w / 2} 0H${w / 2}" transform="translate(${x} ${y}) rotate(${a})" stroke="#a9794f" stroke-width="5" stroke-linecap="round"/>`;
  const wear = `<defs>${linear(id, [[0, '#c99a62'], [1, '#8d6238']])}<clipPath id="${id}c"><path d="${bag}"/></clipPath></defs><path d="${bag}" fill="url(#${id})"/><g clip-path="url(#${id}c)">${patch(-66, 50, -24, 0.62, '#f2a03c', '#a35a1c')}${patch(-20, 66, 12, 0.6, '#e9573f')}${patch(34, 60, -10, 0.64, '#f6c04a', '#a8701e')}${patch(78, 48, 30, 0.56, '#e9573f')}${patch(4, 96, 40, 0.5, '#f2a03c', '#a35a1c')}${patch(-88, 86, 60, 0.5, '#d9812f', '#8f4c17')}${patch(74, 92, -40, 0.5, '#d9812f', '#8f4c17')}</g>${twig(-40, 88, -14, 56)}${twig(50, 82, 20, 50)}<path d="${bag}" fill="none" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/>`;
  const hood = `<path d="M-90 -40C-92 -92 -46 -116 0 -118C46 -116 92 -92 90 -40C72 -62 40 -74 0 -74C-40 -74 -72 -62 -90 -40Z" fill="#b98450" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><g fill="none" stroke="#8d5f34" stroke-width="4.500" stroke-linecap="round"><path d="M-62 -66Q-50 -92 -28 -104M-30 -76Q-24 -96 -10 -110M0 -76V-112M30 -76Q24 -96 10 -110M62 -66Q50 -92 28 -104"/></g><path d="M-10 -114Q0 -138 10 -114" fill="none" stroke="${LINE}" stroke-width="9" stroke-linecap="round"/><path d="M-10 -114Q0 -138 10 -114" fill="none" stroke="#e8d2ac" stroke-width="4" stroke-linecap="round"/><g transform="translate(-34 -106) rotate(-24)">${maple(0.4, '#e9573f')}</g>`;
  return { fur: BABY, wear, hat: hood, faces: faceOf(BABY, { idleArms: '' }) };
}

function kinoko(): Design {
  const id = uid('k');
  const cap = 'M-134 -44C-140 -108 -78 -164 0 -164C78 -164 140 -108 134 -44C122 -28 76 -46 0 -46C-76 -46 -122 -28 -134 -44Z';
  const dot = (x: number, y: number, rx: number, ry: number, a = 0): string => `<ellipse rx="${rx}" ry="${ry}" transform="translate(${x} ${y}) rotate(${a})" fill="#fff3da"/>`;
  const hat = `<defs>${radial(id, [[0, '#f5b26b'], [0.6, '#dd8440'], [1, '#a9572a']], 'cx="0.4" cy="0.18" r="0.95"')}<clipPath id="${id}c"><path d="${cap}"/></clipPath></defs><path d="M-96 -48Q0 -14 96 -48Z" fill="#ffe9c9" stroke="${LINE}" stroke-width="6.500" stroke-linejoin="round"/><path d="${cap}" fill="url(#${id})"/><g clip-path="url(#${id}c)">${dot(-72, -88, 22, 16, -24)}${dot(-14, -128, 24, 14)}${dot(52, -100, 26, 18, 14)}${dot(110, -66, 16, 14, 30)}${dot(-22, -72, 14, 9)}${dot(-122, -52, 12, 12)}</g><path d="M-92 -104Q-70 -136 -34 -148" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity="0.6"/><path d="${cap}" fill="none" stroke="${LINE}" stroke-width="${WIDTH}" stroke-linejoin="round"/>`;
  // 首に巻いた、草のマフラー
  const scarf = `<path d="M-88 14Q0 58 88 14Q96 32 84 42Q0 78 -84 42Q-96 32 -88 14Z" fill="#8cc152" stroke="${LINE}" stroke-width="6.500" stroke-linejoin="round"/><path d="M-70 32Q0 60 70 32" fill="none" stroke="#c5e88c" stroke-width="5" stroke-linecap="round"/><path d="M-46 48L-58 82L-38 76L-28 88L-22 54Z" fill="#76ab40" stroke="${LINE}" stroke-width="5.500" stroke-linejoin="round"/>`;
  return { fur: BROWN, wear: scarf, hat, faces: faceOf(BROWN) };
}

/** 青白い人魂。 */
function wisp(x: number, y: number, s: number, flip = 1): string {
  return `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})"><path d="M-14 18C-30 2 -18 -18 -6 -24C-8 -12 4 -12 4 -30C20 -20 28 4 14 18C6 26 -6 26 -14 18Z" fill="#9fe8f5" stroke="#3f7fa8" stroke-width="5.500" stroke-linejoin="round"/><path d="M-6 14C-12 6 -6 0 0 -6C4 2 10 6 6 14C2 18 -2 18 -6 14Z" fill="#fff"/></g>`;
}

function obake(): Design {
  // 白い布をかぶって、足をかくしている。すそはゆらゆら
  const sheet = 'M-92 -34C-112 10 -118 58 -108 104C-94 92 -84 88 -72 98C-58 108 -46 90 -32 96C-18 106 -10 108 4 98C18 88 30 108 44 98C58 88 70 106 84 98C94 92 102 96 110 104C118 58 112 10 92 -34C96 26 52 44 0 44C-52 44 -96 26 -92 -34Z';
  const hood = 'M-94 -20C-104 -84 -56 -120 0 -120C56 -120 104 -84 94 -20C84 -58 56 -78 30 -80C16 -80 8 -72 0 -72C-8 -72 -16 -80 -30 -80C-56 -78 -84 -58 -94 -20Z';
  // 体と頭巾は別々の絵になるので、色もそれぞれに用意する
  const cloth = (id: string): string => `<defs>${linear(id, [[0, '#ffffff'], [1, '#cfdcf4']])}</defs>`;
  const [id, hoodId] = [uid('o'), uid('o')];
  const wear = `${cloth(id)}<path d="${sheet}" fill="url(#${id})" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><path d="M-84 24Q-92 56 -86 82M84 24Q92 56 86 82M-40 54Q-44 72 -40 84M40 54Q44 72 40 84" fill="none" stroke="#a9bfe2" stroke-width="5" stroke-linecap="round"/>`;
  const hat = `${cloth(hoodId)}<path d="${hood}" fill="url(#${hoodId})" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><path d="M-64 -80Q-44 -100 -14 -106" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="M-92 -56Q0 -112 92 -56" fill="none" stroke="${LINE}" stroke-width="10" stroke-linecap="round"/><path d="M-92 -56Q0 -112 92 -56" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M-26 -80L0 -134L26 -80Q0 -90 -26 -80Z" fill="#fff" stroke="${LINE}" stroke-width="6.500" stroke-linejoin="round"/><path d="M-8 -92q8 8 14 -2t-6 -12t-8 8" fill="none" stroke="#6d8fd0" stroke-width="4.500" stroke-linecap="round"/>`;
  // うらめしやのポーズ
  const limp = (x: number, side: number): string => `<g transform="translate(${x} 34) rotate(${side * 14})"><path d="M-14 -20C-16 0 -20 18 -10 30C0 38 14 32 14 18C16 4 14 -8 13 -20Z" fill="${BABY.dark}" stroke="${LINE}" stroke-width="6.500" stroke-linejoin="round"/></g>`;
  return { fur: BABY, behind: wisp(-126, -52, 0.95) + wisp(130, -78, 0.8, -1), wear, hat, faces: faceOf(BABY, { idleArms: limp(-44, 1) + limp(44, -1), mouth: mouth(16, 'oh') }) };
}

function karakasa(): Design {
  // 番傘をかぶって化けている。傘の目玉がぎょろり、舌がべろん
  const cone = 'M0 -178C10 -178 16 -172 20 -164L128 -50Q104 -66 84 -44Q62 -64 42 -40Q22 -60 0 -38Q-22 -60 -42 -40Q-62 -64 -84 -44Q-104 -66 -128 -50L-20 -164C-16 -172 -10 -178 0 -178Z';
  const id = uid('u');
  const ribs = '<path d="M0 -176L-128 -50M0 -176L-84 -44M0 -176L-42 -40M0 -176V-38M0 -176L42 -40M0 -176L84 -44M0 -176L128 -50"/>';
  const tongue = `<path d="M78 -48C78 -18 84 8 100 14C120 18 126 -2 120 -20C116 -32 116 -40 118 -50Q98 -64 78 -48Z" fill="#ff7f8f" stroke="${LINE}" stroke-width="6.500" stroke-linejoin="round"/><path d="M98 -40Q97 -16 103 0" fill="none" stroke="#d94f66" stroke-width="5" stroke-linecap="round"/>`;
  const eye = `<ellipse cx="-6" cy="-96" rx="37" ry="31" fill="#fff" stroke="${LINE}" stroke-width="7"/><circle cx="0" cy="-94" r="18" fill="#f2b73a"/><circle cx="1" cy="-93" r="11" fill="${FACE_INK}"/><circle cx="-4" cy="-99" r="5" fill="#fff"/><path d="M-42 -120Q-10 -142 30 -120" fill="none" stroke="${LINE}" stroke-width="8" stroke-linecap="round"/>`;
  const hat = `<defs><clipPath id="${id}"><path d="${cone}"/></clipPath></defs>${tongue}<path d="${cone}" fill="#7d5ac0"/><g clip-path="url(#${id})"><path d="M0 -176L-84 -30L-42 -30ZM0 -176L0 -30L42 -30ZM0 -176L84 -30L130 -30ZM0 -176L-170 -30L-128 -30Z" fill="#9b7ae0"/><path d="M-140 -70Q0 -96 140 -70" fill="none" stroke="#fff3d6" stroke-width="11" opacity="0.85"/><g fill="none" stroke="#4d3486" stroke-width="4">${ribs}</g></g><path d="${cone}" fill="none" stroke="${LINE}" stroke-width="${WIDTH}" stroke-linejoin="round"/>${eye}<path d="M-6 -176H6V-186" fill="none" stroke="${LINE}" stroke-width="9" stroke-linecap="round"/>`;
  // つぎはぎの羽織
  const coat = 'M-92 10Q-114 44 -104 76Q-78 100 0 100Q78 100 104 76Q114 44 92 10Q54 34 0 36Q-54 34 -92 10Z';
  const wear = `<path d="${coat}" fill="#4a4f8c" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><path d="M0 36L-26 98M0 36L26 98" stroke="${LINE}" stroke-width="6"/><path d="M-26 96Q0 104 26 96L6 40H-6Z" fill="#f0626b"/><g stroke-linejoin="round" stroke="${LINE}" stroke-width="4.500"><path d="M-86 52l22 -5 5 21 -22 5z" fill="#f2c14e"/><path d="M58 60l20 3 -3 19 -20 -3z" fill="#7fc9a0"/></g><g fill="#fff" opacity="0.9"><circle cx="-52" cy="38" r="6"/><circle cx="54" cy="38" r="6"/></g>`;
  return { fur: DEEP, wear, hat, faces: faceOf(DEEP) };
}

function sakana(): Design {
  // 鯛の着ぐるみ。頭のかぶりものから顔を出している
  const skin = (id: string): string => `<defs>${linear(id, [[0, '#ff9a80'], [1, '#e85f58']])}</defs>`;
  const [id, hoodId] = [uid('s'), uid('s')];
  const suit = 'M-96 0C-112 34 -108 80 -70 96C-40 104 40 104 70 96C108 80 112 34 96 0C84 30 46 42 0 42C-46 42 -84 30 -96 0Z';
  const scale = (x: number, y: number): string => `<path d="M${x - 13} ${y}a13 13 0 0 0 26 0"/>`;
  const scales = [[-74, 40], [-48, 48], [48, 48], [74, 40], [-86, 58], [-60, 62], [60, 62], [86, 58], [-74, 78], [74, 78]].map(([x, y]) => scale(x!, y!)).join('');
  const wear = `${skin(id)}<path d="${suit}" fill="url(#${id})" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><path d="M-40 46Q0 54 40 46Q52 74 36 98Q0 102 -36 98Q-52 74 -40 46Z" fill="#fff0e2"/><g fill="none" stroke="#c9453f" stroke-width="4.500" stroke-linecap="round">${scales}</g><path d="${suit}" fill="none" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/>`;
  const fin = (side: -1 | 1): string => `<path d="M${side * 88} 22C${side * 118} 0 ${side * 146} 12 ${side * 142} 34C${side * 138} 40 ${side * 128} 40 ${side * 124} 48C${side * 114} 62 ${side * 100} 58 ${side * 90} 50Z" fill="#ffb09a" stroke="${LINE}" stroke-width="6.500" stroke-linejoin="round"/><path d="M${side * 102} 30L${side * 128} 22M${side * 102} 40L${side * 126} 38" stroke="#d9605a" stroke-width="4" stroke-linecap="round"/>`;
  const hood = 'M-98 -20C-108 -92 -58 -126 0 -126C58 -126 108 -92 98 -20C88 -52 62 -72 36 -76C20 -78 12 -66 0 -66C-12 -66 -20 -78 -36 -76C-62 -72 -88 -52 -98 -20Z';
  const fishEye = (x: number): string => `<circle cx="${x}" cy="-88" r="15" fill="#fff" stroke="${LINE}" stroke-width="6"/><circle cx="${x + (x < 0 ? -2 : 2)}" cy="-86" r="7" fill="${FACE_INK}"/><circle cx="${x - 3}" cy="-90" r="2.600" fill="#fff"/>`;
  const hat = `${skin(hoodId)}<path d="M-30 -118C-26 -156 4 -170 26 -168C22 -156 30 -140 40 -116Z" fill="#ffb09a" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><path d="M-8 -126L4 -152M14 -126L20 -148" stroke="#d9605a" stroke-width="4.500" stroke-linecap="round"/><path d="${hood}" fill="url(#${hoodId})" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><path d="M-50 -110Q-30 -118 -8 -118" fill="none" stroke="#ffd9cb" stroke-width="7" stroke-linecap="round"/>${fishEye(-66)}${fishEye(66)}`;
  return { fur: BROWN, behind: fin(-1) + fin(1), wear, hat, faces: faceOf(BROWN) };
}

function otohime(): Design {
  // 羽衣をまとった、竜宮の姫
  const veil = (color: string, width: number): string => `<path d="M-96 40C-150 30 -150 -40 -112 -70C-84 -146 84 -146 112 -70C150 -40 150 30 96 40" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
  const behind = `${veil(LINE, 30)}${veil('#ffb9d6', 18)}<path d="M-120 -46C-92 -124 92 -124 120 -46" fill="none" stroke="#ffe3ef" stroke-width="6" stroke-linecap="round"/>`;
  const robe = 'M-94 12Q-114 44 -102 74Q-78 100 0 100Q78 100 102 74Q114 44 94 12Q54 34 0 36Q-54 34 -94 12Z';
  const id = uid('y');
  const wave = (y: number): string => `<path d="M-120 ${y}${'q10 -11 20 0t20 0'.repeat(6)}"/>`;
  const wear = `<defs>${linear(id, [[0, '#8fe3df'], [1, '#3fa9c4']])}<clipPath id="${id}c"><path d="${robe}"/></clipPath></defs><path d="${robe}" fill="url(#${id})"/><g clip-path="url(#${id}c)"><g fill="none" stroke="#fff" stroke-width="4" opacity="0.7">${wave(56)}${wave(92)}</g><path d="M-120 60Q0 88 120 60V80Q0 108 -120 80Z" fill="#ffd65c" stroke="${LINE}" stroke-width="5.500"/></g><path d="M-58 22L8 68L18 56L-34 26Z" fill="#ff9fc4" stroke="${LINE}" stroke-width="5" stroke-linejoin="round"/><path d="M58 22L-10 70L-22 58L34 26Z" fill="#fff" stroke="${LINE}" stroke-width="5" stroke-linejoin="round"/><path d="${robe}" fill="none" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><circle cy="84" r="11" fill="#ff8f9f" stroke="${LINE}" stroke-width="5"/><circle cx="-3" cy="81" r="3.500" fill="#fff"/>`;
  const hair = '#3d2b4a';
  const loop = (side: -1 | 1): string => `<path d="M${side * 12} -104C${side * 10} -164 ${side * 74} -172 ${side * 76} -128C${side * 76} -100 ${side * 42} -92 ${side * 24} -96" fill="none" stroke="${LINE}" stroke-width="27" stroke-linecap="round"/><path d="M${side * 12} -104C${side * 10} -164 ${side * 74} -172 ${side * 76} -128C${side * 76} -100 ${side * 42} -92 ${side * 24} -96" fill="none" stroke="${hair}" stroke-width="15" stroke-linecap="round"/><path d="M${side * 28} -140Q${side * 44} -156 ${side * 60} -146" fill="none" stroke="#7d6396" stroke-width="5" stroke-linecap="round"/>`;
  const bangs = `<path d="M-86 -36C-92 -92 -48 -110 0 -110C48 -110 92 -92 86 -36C78 -60 52 -72 28 -74Q0 -64 -28 -74C-52 -72 -78 -60 -86 -36Z" fill="${hair}" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><path d="M-62 -74Q-42 -92 -14 -96" fill="none" stroke="#7d6396" stroke-width="6" stroke-linecap="round"/>`;
  // さんごと真珠の冠
  const tiara = `<g stroke="${LINE}" stroke-linejoin="round"><path d="M-44 -94L-52 -118L-26 -106L0 -142L26 -106L52 -118L44 -94Q0 -108 -44 -94Z" fill="#ffd65c" stroke-width="6.500"/></g><g stroke="${LINE}" stroke-width="4"><circle cy="-112" r="8" fill="#ff7f8f"/><circle cx="-52" cy="-121" r="7" fill="#fff"/><circle cx="52" cy="-121" r="7" fill="#fff"/><circle cy="-146" r="8" fill="#fff"/></g>`;
  const lashes = `<path d="M50 -34l10 -7M53 -26l11 -3M-50 -34l-10 -7M-53 -26l-11 -3" stroke="${FACE_INK}" stroke-width="4.500" stroke-linecap="round"/><path d="M-50 -48Q-36 -56 -24 -48M50 -48Q36 -56 24 -48" fill="none" stroke="${FACE_INK}" stroke-width="5" stroke-linecap="round"/><path d="M0 -66l5 8 -5 8 -5 -8z" fill="#ff7f8f"/>`;
  const lips = `<path d="M-12 13Q-5 7 0 11Q5 7 12 13Q6 24 0 24Q-6 24 -12 13Z" fill="#ff7fa0" stroke="${FACE_INK}" stroke-width="3.500" stroke-linejoin="round"/><path d="M-9 14Q0 17 9 14" fill="none" stroke="${FACE_INK}" stroke-width="2.500"/>`;
  // 玉手箱をかかえている
  const chest = `<g transform="translate(0 66)"><rect x="-31" y="-22" width="62" height="40" rx="7" fill="#3c2c3a" stroke="${LINE}" stroke-width="6"/><path d="M-31 -6H31" stroke="#ffd65c" stroke-width="4"/><path d="M-8 -22V18M8 -22V18" stroke="#ff7f8f" stroke-width="5"/><circle cy="-8" r="7" fill="#ff7f8f" stroke="${LINE}" stroke-width="3.500"/></g>`;
  return { fur: ROSE, behind, wear, hat: loop(-1) + loop(1) + bangs + tiara, faces: faceOf(ROSE, { brows: lashes, mouth: lips, idleArms: chest + arm(-42, 64, 64, ROSE) + arm(42, 64, -64, ROSE) }) };
}

function oke(): Design {
  // 湯おけに入って、頭に手ぬぐいをのせた湯治客
  const tub = 'M-112 26Q0 54 112 26L98 92Q0 116 -98 92Z';
  const id = uid('b');
  const staves = [-74, -38, 0, 38, 74].map((x) => `<path d="M${x} ${round(42 - Math.abs(x) * 0.13)}L${round(x * 0.88)} ${round(106 - Math.abs(x) * 0.12)}"/>`).join('');
  const wear = `<path d="M-108 26Q0 -2 108 26Q0 54 -108 26Z" fill="#bdeef7" stroke="${LINE}" stroke-width="6"/><path d="M-70 28q14 -6 28 0M36 32q14 -6 28 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><defs>${linear(id, [[0, '#f0c48a'], [1, '#c98e52']])}<clipPath id="${id}c"><path d="${tub}"/></clipPath></defs><path d="${tub}" fill="url(#${id})"/><g clip-path="url(#${id}c)"><g stroke="#a86f3a" stroke-width="4.500">${staves}</g><path d="M-120 50Q0 80 120 50M-116 82Q0 112 116 82" fill="none" stroke="${LINE}" stroke-width="15"/><path d="M-120 50Q0 80 120 50M-116 82Q0 112 116 82" fill="none" stroke="#e9d08a" stroke-width="7"/></g><path d="${tub}" fill="none" stroke="${LINE}" stroke-width="${WIDTH}" stroke-linejoin="round"/>`;
  const towel = `<g transform="translate(0 -96) rotate(-4)" stroke="${LINE}" stroke-linejoin="round"><path d="M-54 -6Q-58 -30 -46 -34Q0 -44 48 -34Q58 -28 54 -4Q0 12 -54 -6Z" fill="#fff" stroke-width="7"/><path d="M-54 -14Q0 2 54 -14" fill="none" stroke="#7fc4e8" stroke-width="5"/><path d="M-50 -24Q0 -10 50 -24" fill="none" stroke="#ff8f9c" stroke-width="4"/></g><g fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="0.9"><path d="M-20 -140q-9 -8 0 -17t0 -17"/><path d="M14 -144q-8 -8 0 -15t0 -15"/></g>`;
  // ふちに前足をかけて、ほっこりしている
  const relaxed = arm(-64, 34, 78, BROWN) + arm(64, 34, -78, BROWN);
  return { fur: BROWN, wear, hat: towel, faces: { ...faceOf(BROWN, { idleArms: relaxed, mouth: mouth(15, 'cat') }) } };
}

function oni(): Design {
  // とらじまのパンツと金棒。化けた鬼
  const id = uid('p');
  const pants = 'M-104 46Q0 74 104 46Q110 78 84 96Q0 110 -84 96Q-110 78 -104 46Z';
  const stripe = (x: number, y: number, a: number): string => `<path d="M-16 0Q0 -8 16 0Q0 7 -16 0Z" transform="translate(${x} ${y}) rotate(${a})" fill="${FACE_INK}"/>`;
  const wear = `<defs><clipPath id="${id}"><path d="${pants}"/></clipPath></defs><path d="${pants}" fill="#ffd24a"/><g clip-path="url(#${id})">${stripe(-80, 66, 20)}${stripe(-44, 72, -12)}${stripe(-8, 84, 6)}${stripe(30, 74, 14)}${stripe(68, 70, -20)}${stripe(-62, 92, 10)}${stripe(52, 94, -8)}${stripe(92, 58, 30)}</g><path d="${pants}" fill="none" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><path d="M-104 46Q0 74 104 46" fill="none" stroke="${LINE}" stroke-width="11" stroke-linecap="round"/><path d="M-104 46Q0 74 104 46" fill="none" stroke="#f08a3c" stroke-width="4.500" stroke-linecap="round"/>`;
  const curl = (x: number, y: number, r: number): string => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
  const locks = [[-84, -44, 21], [-70, -72, 24], [-42, -92, 26], [-6, -100, 27], [32, -96, 26], [64, -78, 24], [84, -48, 21]] as const;
  const horn = (x: number, a: number): string => `<g transform="translate(${x} -108) rotate(${a})"><path d="M-18 10C-16 -22 -8 -46 2 -60C12 -44 18 -20 18 10Q0 18 -18 10Z" fill="#ffd95e" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><path d="M-14 -8Q0 -2 15 -8M-9 -28Q1 -23 11 -28" fill="none" stroke="#d99a2a" stroke-width="5" stroke-linecap="round"/></g>`;
  const hat = `${horn(-44, -16)}${horn(44, 16)}<g fill="${LINE}">${locks.map(([x, y, r]) => curl(x, y, r + 5)).join('')}</g><g fill="#3f5a3c">${locks.map(([x, y, r]) => curl(x, y, r - 2)).join('')}</g><g fill="none" stroke="#7fa574" stroke-width="5" stroke-linecap="round">${locks.map(([x, y]) => `<path d="M${x - 8} ${y - 5}q8 -9 15 0t-8 9"/>`).join('')}</g>`;
  const thick = `<path d="M-62 -50Q-40 -58 -18 -40M62 -50Q40 -58 18 -40" fill="none" stroke="${FACE_INK}" stroke-width="12" stroke-linecap="round"/>`;
  const fangs = `<path d="M-20 12Q0 22 20 12" fill="none" stroke="${FACE_INK}" stroke-width="6" stroke-linecap="round"/><path d="M-15 14l4 -13 7 13zM15 14l-4 -13 -7 13z" fill="#fff" stroke="${FACE_INK}" stroke-width="3" stroke-linejoin="round"/>`;
  // とげのついた金棒
  const club = `<g transform="translate(112 -6) rotate(12)"><path d="M0 74V34" stroke="${LINE}" stroke-width="19" stroke-linecap="round"/><path d="M0 74V34" stroke="#a9764b" stroke-width="9" stroke-linecap="round"/><path d="M-13 36L-23 -50Q0 -66 23 -50L13 36Z" fill="#7a7f96" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><g fill="#d6d9e6" stroke="${LINE}" stroke-width="3.500"><circle cx="-9" cy="-38" r="5"/><circle cx="10" cy="-32" r="5"/><circle cx="-7" cy="-14" r="5"/><circle cx="9" cy="-6" r="5"/><circle cx="-5" cy="12" r="5"/></g></g>`;
  return { fur: RED, wear, hat, faces: faceOf(RED, { brows: thick, mouth: fangs, idleArms: arm(-74, 48, 30, RED) + club + arm(88, 50, 26, RED) }) };
}

function raijin(): Design {
  // 背中に太鼓の輪、足もとに小さな雲
  const drum = (deg: number): string => {
    const a = (deg * Math.PI) / 180;
    const [x, y] = [round(Math.cos(a) * 118), round(-18 + Math.sin(a) * 118)];
    return `<g transform="translate(${x} ${y})"><circle r="22" fill="#e4574a" stroke="${LINE}" stroke-width="6.500"/><circle r="14" fill="#fff3d9"/><path d="M0 -8a5.500 5.500 0 1 1 -5 7.500q4 .7 5 -7.500z" fill="#c9413a"/></g>`;
  };
  const behind = `<circle cy="-18" r="118" fill="none" stroke="${LINE}" stroke-width="14"/><circle cy="-18" r="118" fill="none" stroke="#f2c14e" stroke-width="6"/>${[-160, -125, -90, -55, -20].map(drum).join('')}`;
  const puffs = [[-84, 74, 26], [-48, 80, 28], [-6, 82, 29], [38, 80, 28], [80, 74, 26]] as const;
  const cloudlet = `<g fill="${LINE}">${puffs.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g><g fill="#fff">${puffs.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r - 7}"/>`).join('')}<rect x="-84" y="68" width="166" height="20"/></g><g fill="none" stroke="#c6c3ec" stroke-width="5" stroke-linecap="round"><path d="M-66 80q10 -12 18 -2t-10 8M20 84q10 -12 18 -2t-10 8"/></g>`;
  const sash = `<path d="M-86 16Q0 62 86 16Q92 30 82 40Q0 82 -82 40Q-92 30 -86 16Z" fill="#6fb7e8" stroke="${LINE}" stroke-width="6.500" stroke-linejoin="round"/>`;
  const hair = [[-74, -50, 22], [-58, -78, 25], [-26, -98, 28], [12, -102, 28], [46, -88, 26], [72, -60, 23]] as const;
  const hat = `<g fill="${LINE}">${hair.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 5}"/>`).join('')}</g><g fill="#ffe066">${hair.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r - 2}"/>`).join('')}</g><g fill="none" stroke="#e9ab2c" stroke-width="5" stroke-linecap="round">${hair.map(([x, y]) => `<path d="M${x - 8} ${y - 4}q8 -10 16 0t-8 9"/>`).join('')}</g><path d="M14 -150L-10 -112H8L-4 -84L32 -122H14L28 -150Z" fill="#fff3a8" stroke="${LINE}" stroke-width="6" stroke-linejoin="round"/>`;
  const stick = (x: number, a: number): string => `<g transform="translate(${x} 22) rotate(${a})"><path d="M0 28V-26" stroke="${LINE}" stroke-width="12" stroke-linecap="round"/><path d="M0 28V-26" stroke="#f0cf96" stroke-width="5" stroke-linecap="round"/><circle cy="-28" r="8" fill="#f0626b" stroke="${LINE}" stroke-width="4.500"/></g>`;
  return { fur: BROWN, behind, wear: sash + cloudlet, hat, faces: faceOf(BROWN, { idleArms: stick(-94, -24) + stick(94, 24) + arm(-80, 38, 38, BROWN) + arm(80, 38, -38, BROWN) }) };
}

function tengu(): Design {
  // 黒い翼と、長い鼻。羽うちわで風を起こす
  const wing = (side: -1 | 1): string => `<path d="M${side * 60} 0C${side * 90} -60 ${side * 128} -84 ${side * 150} -84C${side * 148} -62 ${side * 146} -52 ${side * 148} -40C${side * 142} -32 ${side * 144} -20 ${side * 144} -8C${side * 136} 0 ${side * 136} 12 ${side * 132} 24C${side * 114} 34 ${side * 92} 40 ${side * 70} 36Z" fill="#3a3650" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><path d="M${side * 84} -10Q${side * 112} -44 ${side * 138} -58M${side * 88} 6Q${side * 114} -18 ${side * 136} -26M${side * 90} 20Q${side * 112} 6 ${side * 130} 2" fill="none" stroke="#6d678c" stroke-width="5" stroke-linecap="round"/>`;
  const robe = 'M-94 12Q-114 44 -102 74Q-78 100 0 100Q78 100 102 74Q114 44 94 12Q54 34 0 36Q-54 34 -94 12Z';
  const pom = (x: number, y: number): string => `<circle cx="${x}" cy="${y}" r="12.500" fill="#f2743c" stroke="${LINE}" stroke-width="5"/><path d="M${x - 5} ${y - 4}l3 -3M${x + 2} ${y + 4}l4 -3" stroke="#ffc08c" stroke-width="3.500" stroke-linecap="round"/>`;
  const wear = `<path d="${robe}" fill="#f4efe0" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><path d="M-64 22L-26 98M64 22L26 98" stroke="${LINE}" stroke-width="17"/><path d="M-64 22L-26 98M64 22L26 98" stroke="#5a7fc0" stroke-width="8"/>${pom(-52, 46)}${pom(52, 46)}${pom(-36, 76)}${pom(36, 76)}`;
  const cap = `<g transform="translate(0 -112)"><path d="M-27 12L-23 -20Q0 -36 23 -20L27 12Q0 22 -27 12Z" fill="#33304a" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><path d="M-8 -26L-10 14M10 -26L10 14" stroke="#6d678c" stroke-width="4"/><path d="M-26 8Q0 18 26 8" fill="none" stroke="#e8505b" stroke-width="5"/></g>`;
  const tuft = (side: -1 | 1): string => `<path d="M${side * 52} -78C${side * 92} -90 ${side * 118} -64 ${side * 112} -30C${side * 106} -40 ${side * 100} -40 ${side * 98} -28C${side * 92} -40 ${side * 84} -40 ${side * 82} -30C${side * 82} -54 ${side * 72} -70 ${side * 52} -78Z" fill="#fffdf6" stroke="${LINE}" stroke-width="6.500" stroke-linejoin="round"/>`;
  // のびた赤い鼻と、白いまゆとひげ
  const nose = `<path d="M2 -9C-26 -13 -62 -14 -84 -10C-102 -6 -102 14 -84 16C-56 18 -22 17 4 12C15 8 14 -6 2 -9Z" fill="#ee5b4c" stroke="${FACE_INK}" stroke-width="5.500" stroke-linejoin="round"/><path d="M-84 -2Q-60 -7 -34 -5" fill="none" stroke="#ffb3a6" stroke-width="6" stroke-linecap="round"/>`;
  const brows = `<path d="M-70 -46Q-50 -66 -20 -46Q-44 -52 -70 -46ZM70 -46Q50 -66 20 -46Q44 -52 70 -46Z" fill="#fffdf6" stroke="${FACE_INK}" stroke-width="4" stroke-linejoin="round"/>`;
  const beard = `<path d="M-28 18Q0 26 34 16Q32 46 4 60Q-24 46 -28 18Z" fill="#fffdf6" stroke="${FACE_INK}" stroke-width="4.500" stroke-linejoin="round"/>`;
  const feather = (a: number): string => `<path d="M0 12C-15 -10 -15 -46 0 -64C15 -46 15 -10 0 12Z" transform="rotate(${a})" fill="#f8f4e8" stroke="${LINE}" stroke-width="5.500" stroke-linejoin="round"/><path d="M0 -50L-9 -40H9Z" transform="rotate(${a})" fill="#5b5674"/>`;
  const fan = `<g transform="translate(110 22) rotate(10)"><path d="M0 8V52" stroke="${LINE}" stroke-width="14" stroke-linecap="round"/><path d="M0 8V52" stroke="#c94f45" stroke-width="6" stroke-linecap="round"/>${[-64, 64, -32, 32, 0].map(feather).join('')}<circle cy="8" r="9" fill="#ffd24a" stroke="${LINE}" stroke-width="5"/></g>`;
  return { fur: BROWN, behind: wing(-1) + wing(1), wear, hat: tuft(-1) + tuft(1) + cap, faces: faceOf(BROWN, { nose, brows, under: beard, mouthY: 26, idleArms: arm(-72, 50, 28, BROWN) + fan + arm(86, 52, 24, BROWN) }) };
}

function uchu(): Design {
  // 宇宙服と、まるいヘルメット
  const suit = 'M-96 14C-114 44 -106 84 -70 97C-40 104 40 104 70 97C106 84 114 44 96 14C74 36 40 42 0 42C-40 42 -74 36 -96 14Z';
  const id = uid('u');
  const wear = `<defs>${linear(id, [[0, '#ffffff'], [1, '#cdd6ea']])}</defs><path d="${suit}" fill="url(#${id})" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/><path d="M-92 18Q0 66 92 18" fill="none" stroke="${LINE}" stroke-width="17" stroke-linecap="round"/><path d="M-92 18Q0 66 92 18" fill="none" stroke="#ff9a4d" stroke-width="8" stroke-linecap="round"/><rect x="-32" y="58" width="64" height="32" rx="9" fill="#5c6f9e" stroke="${LINE}" stroke-width="5.500"/><circle cx="-16" cy="74" r="6" fill="#ff7f8f"/><circle cx="1" cy="74" r="6" fill="#ffe066"/><path d="M13 69h11M13 78h11" stroke="#aee8ff" stroke-width="4" stroke-linecap="round"/><path d="M-84 62q8 14 20 20M84 62q-8 14 -20 20" fill="none" stroke="#a9b6d3" stroke-width="5" stroke-linecap="round"/>`;
  const glass = uid('g');
  const helmet = `<defs>${radial(glass, [[0, '#fff', 0.02], [0.72, '#bfeaff', 0.14], [1, '#8fcdf2', 0.5]])}</defs><path d="M0 -132V-160" stroke="${LINE}" stroke-width="10" stroke-linecap="round"/><path d="M0 -132V-160" stroke="#dfe6f5" stroke-width="4" stroke-linecap="round"/><path d="M0 -182L5 -171L17 -169L8 -161L11 -149L0 -155L-11 -149L-8 -161L-17 -169L-5 -171Z" fill="#ffe066" stroke="${LINE}" stroke-width="5" stroke-linejoin="round"/><circle cy="-28" r="110" fill="url(#${glass})"/><circle cy="-28" r="110" fill="none" stroke="${LINE}" stroke-width="13"/><circle cy="-28" r="110" fill="none" stroke="#f2f6ff" stroke-width="5"/><path d="M-86 -52Q-76 -94 -38 -112" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" opacity="0.9"/><circle cx="-92" cy="-26" r="6" fill="#fff" opacity="0.9"/><path d="M88 0Q80 34 52 54" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="0.6"/>`;
  const glove = (side: -1 | 1): string => `<ellipse rx="17" ry="25" transform="translate(${side * 80} 54) rotate(${side * -28})" fill="#fff" stroke="${LINE}" stroke-width="6.500"/><path d="M${side * 66} 44l${side * 24} -10" stroke="#ff9a4d" stroke-width="6" stroke-linecap="round"/>`;
  return { fur: BROWN, wear, hat: helmet, faces: faceOf(BROWN, { idleArms: glove(-1) + glove(1) }) };
}

function daio(): Design {
  // お月さまを食べたくて、よだれかけとフォークを用意してきた大王
  const id = uid('d');
  const star = (x: number, y: number, s: number): string => `<path d="M0 -11L3.300 -3.500 11 -3 5 2.200 7 10 0 5.500 -7 10 -5 2.200 -11 -3 -3.300 -3.500Z" transform="translate(${x} ${y}) scale(${s})" fill="#ffe066"/>`;
  const cape = `<defs>${linear(id, [[0, '#4b57b8'], [1, '#2b3080']])}</defs><path d="M-74 -14C-126 0 -150 54 -142 104C-96 114 96 114 142 104C150 54 126 0 74 -14Z" fill="url(#${id})" stroke="${LINE}" stroke-width="${WIDTH}" stroke-linejoin="round"/>${star(-122, 52, 0.9)}${star(124, 46, 1)}${star(-108, 86, 0.7)}${star(110, 82, 0.75)}`;
  const spot = (x: number, y: number): string => `<ellipse cx="${x}" cy="${y}" rx="3" ry="5"/>`;
  const collar = `<path d="M-98 4Q-112 24 -98 36Q-88 50 -70 44Q-58 58 -40 50Q-24 64 0 54Q24 64 40 50Q58 58 70 44Q88 50 98 36Q112 24 98 4Q50 36 0 34Q-50 36 -98 4Z" fill="#fffaf2" stroke="${LINE}" stroke-width="6.500" stroke-linejoin="round"/><g fill="${LINE}">${spot(-82, 28)}${spot(-54, 40)}${spot(54, 40)}${spot(82, 28)}</g>`;
  // お月さまの絵のついた、よだれかけ
  const bib = `<path d="M-46 42Q0 60 46 42Q56 86 0 96Q-56 86 -46 42Z" fill="#fff" stroke="${LINE}" stroke-width="6.500" stroke-linejoin="round"/><circle cy="72" r="14" fill="#ffe28a" stroke="#d9a63a" stroke-width="4"/><path d="M-6 68q3 -4 6 0M3 76q3 -3 5 0" fill="none" stroke="#d9a63a" stroke-width="3" stroke-linecap="round"/>`;
  const gold = uid('c');
  const crown = `<defs>${linear(gold, [[0, '#fff0a0'], [0.55, '#ffc93d'], [1, '#e5951f']])}</defs><path d="M-70 -72L-92 -142L-48 -114L-28 -158L0 -120L28 -158L48 -114L92 -142L70 -72Q0 -96 -70 -72Z" fill="url(#${gold})" stroke="${LINE}" stroke-width="${WIDTH}" stroke-linejoin="round"/><path d="M-66 -84Q0 -108 66 -84" fill="none" stroke="#c87f1c" stroke-width="5.500"/><path d="M10 -172A19 19 0 1 0 10 -136A15 15 0 1 1 10 -172Z" transform="translate(-2 0)" fill="#fff6c4" stroke="${LINE}" stroke-width="5.500" stroke-linejoin="round"/><g stroke="${LINE}" stroke-width="4.500"><circle cy="-104" r="9" fill="#f0626b"/><circle cx="-36" cy="-97" r="6.500" fill="#7fd0f0"/><circle cx="36" cy="-97" r="6.500" fill="#7fd0f0"/><circle cx="-93" cy="-145" r="8" fill="#ffa9bd"/><circle cx="93" cy="-145" r="8" fill="#a5d977"/></g>`;
  const brows = `<path d="M-64 -52Q-42 -62 -16 -44M64 -52Q42 -62 16 -44" fill="none" stroke="${FACE_INK}" stroke-width="13" stroke-linecap="round"/>`;
  // くるんと巻いた、りっぱなひげ
  const moustache = `<path d="M0 10C-14 4 -34 6 -46 18C-54 26 -66 22 -66 12C-74 30 -56 40 -38 34C-22 30 -8 24 0 16C8 24 22 30 38 34C56 40 74 30 66 12C66 22 54 26 46 18C34 6 14 4 0 10Z" fill="#fffaf2" stroke="${FACE_INK}" stroke-width="5" stroke-linejoin="round"/>`;
  const fork = `<g transform="translate(114 -2) rotate(12)"><path d="M0 84V-12" stroke="${LINE}" stroke-width="15" stroke-linecap="round"/><path d="M0 84V-12" stroke="#ffd95e" stroke-width="7" stroke-linecap="round"/><path d="M-22 -62V-36Q-22 -12 0 -12Q22 -12 22 -36V-62M0 -62V-14" fill="none" stroke="${LINE}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/><path d="M-22 -62V-36Q-22 -12 0 -12Q22 -12 22 -36V-62M0 -62V-14" fill="none" stroke="#ffd95e" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  return { fur: GOLD, behind: cape, wear: collar + bib, hat: crown, faces: faceOf(GOLD, { brows, mouth: mouth(31, 'smile'), over: moustache, mouthY: 33, idleArms: arm(-74, 52, 30, GOLD) + fork + arm(88, 52, 26, GOLD) }) };
}

const DESIGNS: Readonly<Record<TanukiKind, () => Design>> = { chibi, mame, kasa, kabuto, oyabun, ukiwa, okami, mino, kinoko, obake, karakasa, sakana, otohime, oke, oni, raijin, tengu, uchu, daio };

/** 体。大きなおなかと、目のまわりの黒い模様。 */
function bodyArt({ fur, behind = '', wear = '' }: Design): string {
  const id = uid('b');
  const ear = (side: -1 | 1): string => `<g transform="translate(${side * 62} -74) rotate(${side * 24})"><circle r="27" fill="${fur.base}" stroke="${LINE}" stroke-width="${WIDTH}"/><circle cy="3" r="15" fill="${fur.dark}"/><circle cy="7" r="8" fill="#e79a8c"/></g>`;
  const foot = (x: number): string => `<g transform="translate(${x} 88)"><ellipse rx="27" ry="14.5" fill="${fur.dark}" stroke="${LINE}" stroke-width="6.5"/><g fill="#e8b79c"><ellipse cy="2.5" rx="8.5" ry="5"/><circle cx="-11" cy="-3" r="3"/><circle cx="0" cy="-6" r="3"/><circle cx="11" cy="-3" r="3"/></g></g>`;
  const patch = (side: -1 | 1): string => `<ellipse cx="${side * 41}" cy="-17" rx="30" ry="23" transform="rotate(${side * 32} ${side * 41} -17)" fill="${fur.dark}"/>`;
  return `<defs>${radial(`${id}g`, [[0, fur.light], [0.55, fur.base], [1, fur.shade]], 'cx="0.42" cy="0.28" r="0.85"')}<clipPath id="${id}c"><path d="${BODY}"/></clipPath></defs>
${behind}${ear(-1)}${ear(1)}
<path d="${BODY}" fill="${LINE}" stroke="${LINE}" stroke-width="${WIDTH}" transform="translate(0 2.5)"/><path d="${BODY}" fill="url(#${id}g)"/>
<g clip-path="url(#${id}c)"><path d="M-104 -4C-96 -40 -58 -46 -30 -42C-14 -40 -8 -58 0 -58C8 -58 14 -40 30 -42C58 -46 96 -40 104 -4C92 26 48 38 0 38C-48 38 -92 26 -104 -4Z" fill="${fur.cream}"/>${patch(-1)}${patch(1)}<ellipse cy="8" rx="33" ry="23" fill="${fur.cream}"/>
<ellipse cy="72" rx="66" ry="42" fill="${fur.cream}"/><path d="M-110 40Q-70 96 10 92Q80 86 108 20V120H-110Z" fill="${fur.shade}" opacity="0.28"/></g>
<g fill="${fur.cream}"><ellipse cx="-31" cy="-57" rx="11" ry="6.5" transform="rotate(-14 -31 -57)"/><ellipse cx="31" cy="-57" rx="11" ry="6.5" transform="rotate(14 31 -57)"/></g>
${wear === '' ? `<path d="M-5.5 60l11 11M5.5 60l-11 11" stroke="${fur.shade}" stroke-width="5" stroke-linecap="round"/>` : ''}
<path d="M-66 -50Q-54 -70 -32 -78" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity="0.5"/>
<path d="${BODY}" fill="none" stroke="${LINE}" stroke-width="${WIDTH}" stroke-linejoin="round"/>${foot(-44)}${foot(44)}${wear}`;
}

/** しま模様の、ふさふさしたしっぽ。原点は付け根。 */
function tailArt(fur: Fur): string {
  const id = uid('t');
  const shape = 'M-8 22C10 34 48 30 64 4C78 -20 72 -50 52 -58C40 -42 28 -34 12 -26C-6 -16 -18 4 -8 22Z';
  return `<defs><clipPath id="${id}"><path d="${shape}"/></clipPath></defs><path d="${shape}" fill="${fur.base}"/><g clip-path="url(#${id})" fill="none" stroke="${fur.dark}" stroke-width="15"><path d="M4 -34Q34 -14 26 38"/><path d="M34 -52Q62 -28 58 28"/></g><path d="${shape}" fill="none" stroke="${LINE}" stroke-width="${WIDTH}" stroke-linejoin="round"/>`;
}

/** 1 種類ぶんの部品をまとめて描く。 */
export function tanukiRig(kind: TanukiKind): TanukiRig {
  const design = DESIGNS[kind]();
  const unit = 100 / TANUKI[kind].radius;
  const box = { x: -152, y: -184, w: 316, h: 298 };
  const art = (body: string): Art => ({ body, box, unit });
  return {
    tail: { body: tailArt(design.fur), box: { x: -30, y: -72, w: 116, h: 116 }, unit },
    tailAt: { x: 78, y: 58 },
    body: art(bodyArt(design)),
    faces: Object.fromEntries(Object.entries(design.faces).map(([face, body]) => [face, art(body)])) as Record<TanukiFace, Art>,
    hat: art(design.hat),
  };
}
