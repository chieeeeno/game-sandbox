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
import { linear, radial, uid } from './svg';
import type { Art } from './svg';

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

/** 顔の表情。どのたぬきにも共通の部分。 */
function faceOf(fur: Fur, extra: { readonly idleArms?: string; readonly brows?: string; readonly mouth?: string } = {}): Record<TanukiFace, string> {
  const blush = cheeks(63, 10, '#ff7a72', 0.86);
  const nose = `<ellipse cy="-2" rx="11" ry="8" fill="${FACE_INK}"/><ellipse cx="-3.5" cy="-4.5" rx="3.6" ry="2.2" fill="#fff" opacity="0.85"/>`;
  const down = arm(-72, 50, 28, fur) + arm(72, 50, -28, fur);
  const drum = arm(-50, 54, 58, fur) + arm(50, 54, -58, fur);
  const up = arm(-80, 14, -30, fur) + arm(80, 14, 30, fur);
  const lids = extra.brows ?? '';
  const calm = extra.mouth ?? smirk(14);
  const plaster = `<g transform="translate(44 -58) rotate(24)"><rect x="-19" y="-8" width="38" height="16" rx="7" fill="#ffd9a8" stroke="${LINE}" stroke-width="4"/><path d="M-5 -3v6M0 -3v6M5 -3v6" stroke="#d99a5e" stroke-width="2.5" stroke-linecap="round"/></g>`;
  return {
    idle: `${blush}${nose}${roundEyes(-22, 14.5, 10, 0)}${lids}${calm}${extra.idleArms ?? down}`,
    blink: `${blush}${nose}${lineEyes(36, -20, 'closed')}${lids}${calm}${extra.idleArms ?? down}`,
    scared: `${nose}${roundEyes(-24, 19, 5.5)}${mouth(16, 'wavy')}${up}${sweat(-84, -42)}${sweat(88, -52, 0.85)}`,
    hurt: `${blush}${nose}${lineEyes(36, -22, 'tight')}${mouth(16, 'wavy')}${plaster}${down}${sweat(-58, -6, 0.75)}`,
    laugh: `${blush}${nose}${lineEyes(36, -21, 'happy')}${mouth(16, 'cheer')}${drum}`,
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

const DESIGNS: Readonly<Record<TanukiKind, () => Design>> = { chibi, mame, kasa, kabuto, oyabun, ukiwa, okami };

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
