/**
 * もちうさのイラスト。
 *
 * 和菓子をもとにした、うさぎの形のおもち。体の半径を 100 目盛りとして描く。
 * 前足は表情の側に入れて、表情ごとにポーズが変わるようにしている。
 */
import { createRandom, range } from '../core/random';
import { MOCHI } from '../game/mochi';
import type { MochiKind } from '../game/mochi';
import type { MochiFace, MochiRig } from './characters';
import { brows, cheeks, eyes, lineEyes, mouth, nose, sweat } from './faceParts';
import { INK, linear, radial, round, uid } from './svg';
import type { Art } from './svg';

/** 体の色。 */
interface Dough {
  readonly light: string;
  readonly base: string;
  readonly shade: string;
  /** 耳の内側。 */
  readonly inner: string;
  readonly line: string;
}

/** 種類ごとの描き方。 */
interface Design {
  readonly dough: Dough;
  readonly silhouette: string;
  /** 体の内側だけに描く模様。 */
  readonly pattern: string;
  /** 体の上に重ねる小物。 */
  readonly wear: string;
  /** 頭に乗せている物。帽子をかぶるときは外す。 */
  readonly head: string;
  /** 耳の付け根と、傾き。 */
  readonly ear: { readonly x: number; readonly y: number; readonly tilt: number; readonly color?: string; /** 片方だけ垂れているときの、左の耳の傾き。 */ readonly droop?: number };
  readonly faces: Readonly<Record<MochiFace, string>>;
}

/** 輪郭線の太さ。 */
const LINE = 8;

/** つきたてのおもちのような、下ぶくれの丸。 */
const ROUND = 'M0 -90C57 -90 95 -57 99 -8C103 40 93 78 56 90C37 96 -37 96 -56 90C-93 78 -103 40 -99 -8C-95 -57 -57 -90 0 -90Z';

/** 四角い切り餅。 */
const SQUARE = 'M-58 -87Q0 -97 58 -87Q88 -82 93 -52Q101 2 94 55Q89 86 58 91Q0 98 -58 91Q-89 86 -94 55Q-101 2 -93 -52Q-88 -82 -58 -87Z';

/** 前足。 */
function paw(x: number, y: number, angle: number, dough: Dough): string {
  return `<ellipse cx="0" cy="0" rx="13.5" ry="17" transform="translate(${x} ${y}) rotate(${angle})" fill="${dough.light}" stroke="${dough.line}" stroke-width="6"/>`;
}

/** 前足のポーズ。 */
function paws(pose: 'rest' | 'up' | 'forward' | 'clench', dough: Dough): string {
  switch (pose) {
    case 'rest':
      return paw(-30, 58, 24, dough) + paw(30, 58, -24, dough);
    case 'up':
      return paw(-86, 8, -42, dough) + paw(86, 8, 42, dough);
    case 'forward':
      return paw(-74, 44, 62, dough) + paw(88, 24, 68, dough);
    case 'clench':
      return paw(-22, 55, 38, dough) + paw(22, 55, -38, dough);
  }
}

/** 粒を体の中に散らす。 */
function speckle(seed: number, count: number, draw: (x: number, y: number, angle: number, pick: number) => string): string {
  const random = createRandom(seed);
  return Array.from({ length: count }, () => {
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * 92;
    return draw(round(Math.cos(a) * r), round(Math.sin(a) * r), Math.round(range(random, 0, 180)), random());
  }).join('');
}

/** 桜の花。 */
function blossom(x: number, y: number, size: number): string {
  const petal = 'M0 -3C-13 -11 -11 -27 -4 -29L0 -24L4 -29C11 -27 13 -11 0 -3Z';
  return `<g transform="translate(${x} ${y}) scale(${size})">${[0, 72, 144, 216, 288].map((a) => `<path d="${petal}" transform="rotate(${a})" fill="#fff0f4" stroke="#e2738f" stroke-width="3.5" stroke-linejoin="round"/>`).join('')}<circle r="5.5" fill="#ffd45e"/><g stroke="#e2738f" stroke-width="2" stroke-linecap="round">${[36, 108, 180, 252, 324].map((a) => `<path d="M0 -7V-13" transform="rotate(${a})"/>`).join('')}</g></g>`;
}

function shiro(): Design {
  const dough: Dough = { light: '#ffffff', base: '#fff8ee', shade: '#f0d6cb', inner: '#ffb7c8', line: INK };
  const id = uid('o');
  const mikan = `<defs>${radial(id, [[0, '#ffcf7a'], [0.55, '#ffa53a'], [1, '#f0811e']], 'cx="0.38" cy="0.32" r="0.8"')}</defs>
<g transform="translate(0 -103) rotate(-5)"><path d="M-29 1C-29 -18 -15 -25 0 -25C15 -25 29 -18 29 1C29 17 15 23 0 23C-15 23 -29 17 -29 1Z" fill="url(#${id})" stroke="${INK}" stroke-width="7"/><g fill="#e8761c" opacity="0.75"><circle cx="13" cy="8" r="1.9"/><circle cx="3" cy="13" r="1.9"/><circle cx="20" cy="0" r="1.7"/><circle cx="-10" cy="12" r="1.7"/></g><ellipse cx="-11" cy="-9" rx="7" ry="4.5" fill="#fff" opacity="0.8" transform="rotate(-30 -11 -9)"/>
<path d="M0 -24q-1 -5 2 -9" fill="none" stroke="#5f8a3a" stroke-width="6" stroke-linecap="round"/><path d="M2 -28C14 -46 34 -43 40 -34C30 -22 13 -20 2 -28Z" fill="#8fd05e" stroke="#3f7030" stroke-width="5" stroke-linejoin="round"/><path d="M9 -30Q22 -36 31 -34" fill="none" stroke="#3f7030" stroke-width="3" stroke-linecap="round"/></g>`;
  const blush = cheeks(62, 27);
  const base = blush + nose(15);
  return {
    dough, silhouette: ROUND, pattern: '', wear: '', head: mikan, ear: { x: 47, y: -68, tilt: 17 },
    faces: {
      idle: `${base}${eyes(37, 5)}${mouth(24, 'cat')}${paws('rest', dough)}`,
      blink: `${base}${lineEyes(37, 8, 'closed')}${mouth(24, 'cat')}${paws('rest', dough)}`,
      strain: `${base}${lineEyes(37, 6, 'strain')}${mouth(26, 'grit')}${paws('clench', dough)}`,
      fly: `${base}${eyes(37, 3, { rx: 13, ry: 16.5 })}${mouth(25, 'cheer')}${paws('up', dough)}`,
      power: `${base}${eyes(37, 5)}${brows(37, -21, 5)}${mouth(25, 'open')}${paws('forward', dough)}`,
      ouch: `${base}${lineEyes(37, 5, 'tight')}${mouth(26, 'wavy')}${paws('up', dough)}`,
      happy: `${base}${lineEyes(37, 5, 'happy')}${mouth(24, 'cheer')}${paws('up', dough)}`,
    },
  };
}

function sakura(): Design {
  const dough: Dough = { light: '#ffe6ec', base: '#ffc2d0', shade: '#f191aa', inner: '#ff93ad', line: '#7a3d48' };
  // 道明寺粉のつぶつぶ
  const grains = speckle(8, 46, (x, y, angle, pick) => `<ellipse cx="${x}" cy="${y}" rx="6.5" ry="4.5" transform="rotate(${angle} ${x} ${y})" fill="${pick < 0.6 ? '#ffe3ea' : '#f7a5ba'}" opacity="0.75"/>`);
  const id = uid('l');
  // 桜の葉を、エプロンのように巻く
  const leaf = 'M-101 20C-84 34 -74 28 -62 42C-50 38 -44 52 -31 52C-22 46 -10 60 2 57C14 60 24 47 35 51C46 50 52 38 64 41C74 28 86 32 101 17C106 60 88 98 0 99C-88 98 -106 60 -101 20Z';
  const wear = `<defs>${linear(id, [[0, '#b5dc86'], [1, '#7fb452']])}</defs><path d="${leaf}" fill="url(#${id})" stroke="#4f7a35" stroke-width="7" stroke-linejoin="round"/>
<g fill="none" stroke="#5f913f" stroke-width="4" stroke-linecap="round"><path d="M0 62V92"/><path d="M-6 76Q-34 76 -58 56"/><path d="M-6 88Q-44 92 -80 66"/><path d="M6 76Q34 76 58 54"/><path d="M6 88Q44 92 80 62"/></g><path d="M-84 36Q-70 40 -62 52" fill="none" stroke="#dcf3bd" stroke-width="5" stroke-linecap="round"/>`;
  const base = cheeks(62, 20, '#ff5f86') + nose(8, '#e8577a');
  const eye = { lash: true, iris: '#b0526a' };
  return {
    dough, silhouette: ROUND, pattern: grains, wear, head: blossom(-50, -76, 1.05), ear: { x: 40, y: -71, tilt: 13 },
    faces: {
      idle: `${base}${eyes(37, -3, eye)}${mouth(17, 'smile')}`,
      blink: `${base}${lineEyes(37, 0, 'closed')}${mouth(17, 'smile')}`,
      strain: `${base}${lineEyes(37, -2, 'strain')}${mouth(19, 'grit')}${paw(-22, 48, 38, dough)}${paw(22, 48, -38, dough)}`,
      fly: `${base}${eyes(37, -5, { ...eye, rx: 13, ry: 16.5 })}${mouth(17, 'cheer')}${paws('up', dough)}`,
      power: `${base}${lineEyes(37, -3, 'happy')}${mouth(17, 'open')}${paws('up', dough)}`,
      ouch: `${base}${lineEyes(37, -3, 'tight')}${mouth(19, 'wavy')}${paws('up', dough)}`,
      happy: `${base}${lineEyes(37, -3, 'happy')}${mouth(17, 'cheer')}${paws('up', dough)}`,
    },
  };
}

function yomogi(): Design {
  const dough: Dough = { light: '#e3f5c8', base: '#bfe196', shade: '#8abb62', inner: '#ffc0b0', line: '#3f5a2c' };
  // 練りこんだよもぎの葉
  const herbs = speckle(21, 26, (x, y, angle, pick) => `<ellipse cx="${x}" cy="${y}" rx="${round(3 + pick * 3)}" ry="2.4" transform="rotate(${angle} ${x} ${y})" fill="${pick < 0.5 ? '#82b257' : '#a2cf78'}" opacity="0.85"/>`);
  const sprout = `<g stroke="#3f7030" stroke-width="6" stroke-linejoin="round"><path d="M0 -86Q-2 -100 0 -110" fill="none" stroke-linecap="round"/><path d="M0 -108C-8 -132 -34 -132 -42 -122C-36 -104 -14 -98 0 -108Z" fill="#8fd05e"/><path d="M0 -108C6 -136 32 -140 43 -130C38 -110 16 -100 0 -108Z" fill="#a9e077"/></g>`;
  // ねじりハチマキ。結び目を横に出す
  const band = `<path d="M-91 -36Q0 -66 91 -36L95 -17Q0 -47 -95 -17Z" fill="#fff" stroke="${dough.line}" stroke-width="6.5" stroke-linejoin="round"/><g stroke="#ff6f7d" stroke-width="7" stroke-linecap="round"><path d="M-68 -38l-7 11M-40 -46l-5 11M-13 -50l-2 11M14 -50l2 11M41 -46l5 11M68 -38l7 11"/></g>
<g transform="translate(-92 -28)" fill="#fff" stroke="${dough.line}" stroke-width="6" stroke-linejoin="round"><path d="M0 0C-22 -26 -40 -22 -38 -10C-36 0 -14 6 0 0Z"/><path d="M0 0C-30 6 -40 22 -30 28C-20 32 -4 14 0 0Z"/><circle r="8.5"/></g>`;
  const base = cheeks(62, 32, '#ff8f7a') + nose(20, '#ef7f70');
  const eye = { iris: '#5d8a3f' };
  return {
    dough, silhouette: ROUND, pattern: herbs, wear: band, head: sprout, ear: { x: 46, y: -68, tilt: 19 },
    faces: {
      idle: `${base}${eyes(37, 10, eye)}${brows(37, -13, 3.5, 7)}${mouth(29, 'smile')}${paws('rest', dough)}`,
      blink: `${base}${lineEyes(37, 13, 'closed')}${brows(37, -11, 3, 7)}${mouth(29, 'smile')}${paws('rest', dough)}`,
      strain: `${base}${lineEyes(37, 11, 'strain')}${brows(37, -9, 8, 7.5)}${mouth(31, 'grit')}${paws('clench', dough)}`,
      fly: `${base}${eyes(37, 9, { ...eye, rx: 13, ry: 16 })}${brows(37, -15, 5, 7.5)}${mouth(30, 'cheer')}${paws('up', dough)}`,
      power: `${base}${eyes(37, 11, { ...eye, ry: 12 })}${brows(37, -7, 9, 8.5)}${mouth(30, 'cheer')}${paws('forward', dough)}`,
      ouch: `${base}${lineEyes(37, 10, 'tight')}${mouth(31, 'wavy')}${paws('up', dough)}`,
      happy: `${base}${lineEyes(37, 10, 'happy')}${brows(37, -13, 2, 7.5)}${mouth(29, 'cheer')}${paws('up', dough)}`,
    },
  };
}

function yaki(): Design {
  const dough: Dough = { light: '#fff6df', base: '#ffe9bf', shade: '#eec07d', inner: '#ffb08f', line: '#6b4226' };
  const id = uid('y');
  // こんがり焼けた頭と、網の焦げ目
  const toast = `<defs>${linear(id, [[0, '#a8622c'], [0.55, '#d18a45', 0.95], [1, '#efbd78', 0]])}</defs><path d="M-110 -110H110V-34Q82 -8 54 -26Q30 -44 2 -26Q-26 -8 -54 -28Q-82 -42 -110 -18Z" fill="url(#${id})"/>
<g stroke="#7a4119" stroke-width="8" stroke-linecap="round" opacity="0.75"><path d="M-50 -82L-34 -58"/><path d="M-16 -88L2 -60"/><path d="M22 -86L38 -60"/><path d="M56 -78L68 -58"/></g>`;
  const band = uid('n');
  // 海苔
  const nori = `<defs>${linear(band, [[0, '#3f5a49'], [1, '#22372d']])}</defs><path d="M-99 45Q0 62 99 45Q100 62 94 80Q0 100 -94 80Q-100 62 -99 45Z" fill="url(#${band})" stroke="#1c2b24" stroke-width="6.5" stroke-linejoin="round"/><path d="M-82 58Q-40 66 -12 66" fill="none" stroke="#7fa58d" stroke-width="5" stroke-linecap="round" opacity="0.8"/><g fill="#6d9079" opacity="0.6"><circle cx="30" cy="74" r="2.5"/><circle cx="52" cy="66" r="2.2"/><circle cx="-34" cy="80" r="2.5"/><circle cx="68" cy="74" r="2"/><circle cx="6" cy="83" r="2.2"/></g>`;
  // 湯気
  const steam = '<g fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity="0.92"><path d="M-14 -106q-10 -10 0 -20t0 -20"/><path d="M14 -110q-9 -9 0 -18t0 -16"/></g>';
  const base = cheeks(65, 20, '#ff6f4f', 1.18) + nose(9, '#ee7a57');
  const eye = { iris: '#a8622c' };
  return {
    dough, silhouette: SQUARE, pattern: toast, wear: nori, head: steam, ear: { x: 50, y: -78, tilt: 13 },
    faces: {
      // やきもちを焼いているので、ふだんは少しふくれっつら
      idle: `${base}${eyes(37, -1, eye)}${brows(37, -23, 6, 7.5)}${mouth(19, 'pout')}`,
      blink: `${base}${lineEyes(37, 2, 'closed')}${brows(37, -21, 5, 7.5)}${mouth(19, 'pout')}`,
      strain: `${base}${lineEyes(37, 0, 'strain')}${brows(37, -20, 8, 7.5)}${mouth(21, 'grit')}`,
      fly: `${base}${eyes(37, -3, { ...eye, rx: 13, ry: 16.5 })}${brows(37, -26, 3, 7.5)}${mouth(18, 'open')}${paws('up', dough)}`,
      // 息をためて、ぷくーっ
      power: `${cheeks(66, 20, '#ff4a32', 1.75)}${nose(7, '#ee7a57')}${lineEyes(37, -4, 'strain')}${brows(37, -25, 9, 8.5)}${mouth(18, 'oh')}${paws('up', dough)}`,
      ouch: `${base}${lineEyes(37, -1, 'tight')}${mouth(20, 'wavy')}${paws('up', dough)}`,
      happy: `${base}${lineEyes(37, -1, 'happy')}${mouth(18, 'cheer')}${paws('up', dough)}`,
    },
  };
}

function anko(): Design {
  const dough: Dough = { light: '#fffaf2', base: '#fff1e2', shade: '#eecfc0', inner: '#ffb7c8', line: '#4a2a33' };
  const id = uid('a');
  // あんこのフード。ふちは、とろりと垂れた形にする
  const hood = 'M0 -96C56 -96 92 -62 98 -12C104 40 98 74 74 86C62 90 60 74 64 58C68 42 74 20 62 2C52 -12 44 -34 24 -28C10 -24 8 -10 -4 -12C-18 -14 -22 -34 -38 -26C-56 -16 -72 8 -66 40C-64 58 -62 78 -72 86C-98 76 -104 40 -98 -12C-92 -62 -56 -96 0 -96Z';
  const beans = speckle(33, 60, (x, y, angle, pick) => `<ellipse cx="${x}" cy="${y}" rx="8" ry="5.5" transform="rotate(${angle} ${x} ${y})" fill="${pick < 0.5 ? '#6b3a49' : '#a8707f'}" opacity="${pick < 0.5 ? 0.8 : 0.7}"/>`);
  const wear = `<defs>${linear(id, [[0, '#a56b7b'], [0.5, '#8a5161'], [1, '#6f3d4c']])}<clipPath id="${id}h"><path d="${hood}"/></clipPath></defs><path d="${hood}" fill="url(#${id})"/><g clip-path="url(#${id}h)">${beans}</g><path d="${hood}" fill="none" stroke="${dough.line}" stroke-width="7" stroke-linejoin="round"/><path d="M-70 -44Q-52 -72 -22 -80" fill="none" stroke="#dba9b5" stroke-width="10" stroke-linecap="round"/><circle cx="-79" cy="-24" r="5.5" fill="#dba9b5"/>`;
  const base = cheeks(44, 34, '#ff7f9c', 0.92) + nose(22, '#e8798d');
  // おっとりした性格なので、まゆげはいつも下がっている
  const gentle = brows(30, -13, -5, 6.5);
  const eye = { iris: '#94596a', rx: 11, ry: 13.5 };
  return {
    dough, silhouette: ROUND, pattern: '', wear, head: '', ear: { x: 46, y: -70, tilt: 21, color: '#8a5161' },
    faces: {
      idle: `${base}${eyes(29, 10, eye)}${gentle}${mouth(32, 'cat')}${paws('rest', dough)}`,
      blink: `${base}${lineEyes(29, 13, 'closed')}${gentle}${mouth(32, 'cat')}${paws('rest', dough)}`,
      strain: `${base}${lineEyes(29, 12, 'strain')}${mouth(34, 'grit')}${paws('clench', dough)}`,
      fly: `${base}${eyes(29, 9, { ...eye, rx: 12, ry: 15 })}${gentle}${mouth(32, 'open')}${paws('up', dough)}`,
      power: `${base}${lineEyes(29, 11, 'strain')}${brows(29, -7, 8, 7)}${mouth(32, 'cheer')}${paws('rest', dough)}`,
      ouch: `${base}${lineEyes(29, 11, 'tight')}${mouth(34, 'wavy')}${paws('up', dough)}${sweat(58, -4, 0.9)}`,
      happy: `${base}${lineEyes(29, 11, 'happy')}${gentle}${mouth(31, 'cheer')}${paws('up', dough)}`,
    },
  };
}

function kurumi(): Design {
  const dough: Dough = { light: '#fff4e0', base: '#f7dfb8', shade: '#dbae79', inner: '#ffb39c', line: '#5a3a24' };
  const id = uid('w');
  // とろりとかかった、くるみだれ。目にかからないように、横だけ長く垂らす
  const sauce = 'M-99 -10C-95 -57 -57 -92 0 -92C57 -92 95 -57 99 -10C101 10 91 16 86 4C81 -8 74 -8 70 4C66 14 58 8 57 -6C55 -26 44 -36 30 -33C18 -30 14 -21 4 -21C-8 -21 -10 -35 -24 -37C-40 -39 -50 -26 -54 -10C-57 6 -66 12 -70 0C-74 -12 -82 -10 -86 4C-91 16 -101 10 -99 -10Z';
  const nut = uid('n');
  const walnut = `<defs>${radial(nut, [[0, '#f0c98c'], [0.6, '#d7a262'], [1, '#b67f42']], 'cx="0.36" cy="0.3" r="0.8"')}</defs><g transform="translate(6 -104) rotate(9)"><path d="M-35 4C-37 -21 -18 -35 0 -35C18 -35 37 -21 35 4C34 18 16 24 0 24C-16 24 -34 18 -35 4Z" fill="url(#${nut})" stroke="${dough.line}" stroke-width="7"/><g fill="none" stroke="#96642f" stroke-width="4" stroke-linecap="round"><path d="M0 -33Q4 -6 0 22"/><path d="M-9 -26q-9 7 -3 14t-5 17M-21 -16q-7 8 0 13t0 10M10 -26q9 7 3 14t5 17M22 -16q7 8 0 13t0 10"/></g><path d="M-22 -20Q-14 -28 -6 -29" fill="none" stroke="#ffe3b3" stroke-width="5" stroke-linecap="round"/></g>`;
  const crumbs = '<g fill="#e8bf83" stroke="#8a5727" stroke-width="3"><path d="M-46 -56l11 -5 6 9 -10 6z"/><path d="M36 -60l10 3 -2 10 -11 -2z"/><path d="M66 -34l9 5 -5 8 -9 -4z"/></g>';
  const wear = `<defs>${linear(`${id}s`, [[0, '#d59a58'], [0.55, '#b87a3c'], [1, '#96602c']])}</defs><path d="${sauce}" fill="url(#${id}s)" stroke="${dough.line}" stroke-width="6.5" stroke-linejoin="round"/><path d="M-74 -40Q-58 -68 -30 -79" fill="none" stroke="#ffe0ae" stroke-width="9" stroke-linecap="round"/><circle cx="-81" cy="-20" r="5" fill="#ffe0ae"/>${crumbs}`;
  const base = cheeks(62, 28, '#ff8a6e') + nose(16, '#ea7f63');
  const eye = { iris: '#a3682f' };
  // ぺろっと舌を出した、てれ笑い
  const teehee = `<path d="M4 31q0 12 8 11t5 -14z" fill="#ff8d9c" stroke="#43291f" stroke-width="4" stroke-linejoin="round"/>${mouth(25, 'smile')}`;
  return {
    dough, silhouette: ROUND, pattern: '', wear, head: walnut, ear: { x: 47, y: -66, tilt: 15, droop: 66 },
    faces: {
      idle: `${base}${eyes(37, 6, { ...eye, look: 1 })}${teehee}${paws('rest', dough)}`,
      blink: `${base}${lineEyes(37, 9, 'closed')}${teehee}${paws('rest', dough)}`,
      strain: `${base}${lineEyes(37, 7, 'strain')}${mouth(27, 'grit')}${paws('clench', dough)}`,
      fly: `${base}${eyes(37, 4, { ...eye, rx: 13, ry: 16.5 })}${mouth(26, 'cheer')}${paws('up', dough)}`,
      // 忘れ物を思い出して、はっとしている
      power: `${base}${eyes(37, 3, { ...eye, rx: 14.5, ry: 17.5, look: -2 })}${mouth(27, 'oh')}${paws('up', dough)}`,
      ouch: `${base}${lineEyes(37, 6, 'tight')}${mouth(27, 'wavy')}${paws('up', dough)}`,
      happy: `${base}${lineEyes(37, 6, 'happy')}${mouth(25, 'cheer')}${paws('up', dough)}`,
    },
  };
}

const DESIGNS: Readonly<Record<MochiKind, () => Design>> = { shiro, sakura, yomogi, yaki, anko, kurumi };

/** 1 種類ぶんの部品をまとめて描く。 */
export function mochiRig(kind: MochiKind): MochiRig {
  const design = DESIGNS[kind]();
  const unit = 100 / MOCHI[kind].radius;
  const art = (body: string): Art => ({ body, box: { x: -136, y: -156, w: 272, h: 264 }, unit });
  const faces = Object.fromEntries(Object.entries(design.faces).map(([face, body]) => [face, art(body)])) as Record<MochiFace, Art>;
  return {
    ears: { left: earArt(design, -1, unit), right: earArt(design, 1, unit) },
    earAt: { left: { x: -design.ear.x, y: design.ear.y }, right: { x: design.ear.x, y: design.ear.y } },
    body: art(bodyArt(design) + design.head),
    bare: art(bodyArt(design)),
    faces,
  };
}

/** 体。下の方に影、左上につやを入れて、ぷっくりさせる。 */
function bodyArt({ dough, silhouette, pattern, wear }: Design): string {
  const id = uid('b');
  const foot = (x: number): string => `<ellipse cx="${x}" cy="88" rx="23" ry="12.5" fill="${dough.light}" stroke="${dough.line}" stroke-width="6.5"/>`;
  return `<defs>${radial(`${id}g`, [[0, dough.light], [0.5, dough.base], [1, dough.shade]], 'cx="0.4" cy="0.3" r="0.82"')}<clipPath id="${id}c"><path d="${silhouette}"/></clipPath></defs>
<path d="${silhouette}" fill="${dough.line}" stroke="${dough.line}" stroke-width="${LINE}" stroke-linejoin="round" transform="translate(0 2.5)"/>
<path d="${silhouette}" fill="url(#${id}g)"/>
<g clip-path="url(#${id}c)">${pattern}<path d="M-110 30Q-60 88 10 84Q80 78 108 4V120H-110Z" fill="${dough.shade}" opacity="0.5"/></g>
<path d="M-72 -34Q-58 -62 -30 -74" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" opacity="0.95"/><circle cx="-79" cy="-13" r="6" fill="#fff" opacity="0.95"/>
<path d="${silhouette}" fill="none" stroke="${dough.line}" stroke-width="${LINE}" stroke-linejoin="round"/>${foot(-37)}${foot(37)}${wear}`;
}

/** 耳。原点は付け根で、上へのびる。 */
function earArt({ dough, ear }: Design, side: -1 | 1, unit: number): Art {
  const id = uid('e');
  const outside = 'M-19 14C-28 -22 -25 -78 -2 -84C22 -80 27 -24 19 14Z';
  const inside = 'M-9 4C-14 -22 -13 -60 -2 -66C11 -61 14 -24 9 4Z';
  const color = ear.color ?? dough.base;
  const light = ear.color ?? dough.light;
  const tilt = side < 0 ? (ear.droop ?? ear.tilt) : ear.tilt;
  const body = `<g transform="rotate(${side * tilt}) scale(${side} 1)"><defs>${linear(id, [[0, light], [1, color]])}</defs><path d="${outside}" fill="url(#${id})" stroke="${dough.line}" stroke-width="${LINE}" stroke-linejoin="round"/><path d="${inside}" fill="${dough.inner}"/><path d="M-7 -14C-9 -34 -7 -50 -2 -56" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity="0.6"/></g>`;
  return { body, box: ear.droop === undefined ? { x: -62, y: -100, w: 124, h: 126 } : { x: -100, y: -100, w: 162, h: 140 }, unit };
}
