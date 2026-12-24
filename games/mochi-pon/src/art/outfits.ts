/**
 * 「おめかし」のイラスト。
 *
 * もちうさの体と同じく、体の半径を 100 目盛りとして描く。どのもちうさにも似合うように、
 * 頭のてっぺんや目の高さの違いに合わせて、位置をずらす。
 */
import { MOCHI } from '../game/mochi';
import type { MochiKind } from '../game/mochi';
import type { OutfitId } from '../rewards/outfits';
import { INK, linear, radial, uid } from './svg';
import type { Art } from './svg';
import { leaf } from './tanuki';

/** 身につける所。 */
export type OutfitSlot =
  /** 頭にかぶる。もとから頭に乗せている物は外す。 */
  | 'hat'
  /** 頭の横につける。もとの物はそのまま。 */
  | 'side'
  /** 顔にかける。 */
  | 'face'
  /** 首に巻く。前足よりは奥に描く。 */
  | 'neck';

/** おめかしごとの、身につける所。 */
export const OUTFIT_SLOTS: Readonly<Record<OutfitId, OutfitSlot>> = {
  ribbon: 'side', santa: 'hat', straw: 'hat', glasses: 'face', flower: 'hat', scarf: 'neck', ninja: 'hat', wizard: 'hat', kitsune: 'hat', headphone: 'hat', leaf: 'hat', crown: 'hat',
  acorn: 'hat', ghost: 'hat', shell: 'side', towel: 'hat', thunder: 'hat', space: 'hat', moon: 'hat',
};

/** もちうさごとの、頭のてっぺんの高さ・目の間隔と高さ・首の高さ。 */
const FIT: Readonly<Record<MochiKind, { readonly top: number; readonly eyes: readonly [number, number]; readonly neck: number }>> = {
  shiro: { top: -90, eyes: [37, 5], neck: 42 },
  sakura: { top: -90, eyes: [37, -3], neck: 34 },
  yomogi: { top: -90, eyes: [37, 10], neck: 46 },
  yaki: { top: -93, eyes: [37, -1], neck: 38 },
  anko: { top: -97, eyes: [29, 10], neck: 48 },
  kurumi: { top: -93, eyes: [37, 6], neck: 43 },
  kabo: { top: -88, eyes: [37, 4], neck: 44 },
  warabi: { top: -93, eyes: [37, 9], neck: 46 },
  mitarashi: { top: -93, eyes: [35, 10], neck: 47 },
  kashiwa: { top: -92, eyes: [37, 1], neck: 38 },
};

/** 輪郭線。 */
const line = (width: number): string => `stroke="${INK}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;

const shine = (d: string, width = 6): string => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${width}" stroke-linecap="round" opacity="0.75"/>`;

/** おめかしの絵。原点は体の中心。 */
export function outfitArt(id: OutfitId, kind: MochiKind): Art {
  const { top, eyes, neck } = FIT[kind];
  const onHead = (body: string): string => `<g transform="translate(0 ${top})">${body}</g>`;
  const body = {
    ribbon: () => onHead(ribbon()),
    santa: () => onHead(santa()),
    straw: () => onHead(straw()),
    glasses: () => glasses(eyes[0], eyes[1]),
    flower: () => onHead(flowerCrown()),
    scarf: () => `<g transform="translate(0 ${neck})">${scarf()}</g>`,
    ninja: () => onHead(ninja()),
    wizard: () => onHead(wizard()),
    kitsune: () => onHead(kitsune()),
    headphone: () => onHead(headphone()),
    leaf: () => onHead(leaf(2, -8, -7, 1.25)),
    crown: () => onHead(crown()),
    acorn: () => onHead(acorn()),
    ghost: () => onHead(ghost()),
    shell: () => onHead(shell()),
    towel: () => onHead(towel()),
    thunder: () => onHead(thunder()),
    space: () => space(),
    moon: () => onHead(moon()),
  }[id]();
  return { body, box: { x: -140, y: -232, w: 280, h: 346 }, unit: 100 / MOCHI[kind].radius };
}

/** 耳の付け根につける、大きなリボン。 */
function ribbon(): string {
  const loop = (side: -1 | 1): string => `<path d="M0 0C${side * 14} -34 ${side * 52} -38 ${side * 52} -10C${side * 52} 20 ${side * 16} 26 0 0Z" fill="#f4576b" ${line(6.5)}/><path d="M${side * 10} -3Q${side * 26} -14 ${side * 38} -12" fill="none" stroke="#c93a50" stroke-width="5" stroke-linecap="round"/>`;
  return `<g transform="translate(50 14) rotate(24)"><path d="M-4 4L-20 38L-6 34L0 44L6 10ZM4 4L22 36L8 34L2 44L-4 10Z" fill="#e0455a" ${line(5.5)}/>${loop(-1)}${loop(1)}<rect x="-12" y="-13" width="24" height="25" rx="9" fill="#ff7f8f" ${line(6)}/>${shine('M-40 -20q8 -9 18 -8', 5)}</g>`;
}

/** 先の垂れた、サンタの帽子。 */
function santa(): string {
  const id = uid('s');
  return `<defs>${linear(id, [[0, '#ff6b6b'], [1, '#d93545']])}</defs><path d="M-66 14C-58 -44 -26 -84 22 -92C62 -96 92 -70 98 -34C80 -50 66 -50 58 -40C66 -20 68 -4 66 14Q0 -10 -66 14Z" fill="url(#${id})" ${line(7.5)}/><path d="M58 -40Q48 -58 30 -64" fill="none" stroke="#b32636" stroke-width="5" stroke-linecap="round"/>
<path d="M-76 18C-88 6 -78 -12 -62 -8C-50 -22 -32 -22 -22 -14C-10 -26 12 -26 22 -14C34 -22 52 -20 62 -8C78 -12 88 6 76 18C62 32 46 22 38 16C26 26 10 22 0 14C-10 22 -26 26 -38 16C-46 24 -62 30 -76 18Z" fill="#fffaf2" ${line(6.5)}/><circle cx="98" cy="-24" r="19" fill="#fffaf2" ${line(6.5)}/>${shine('M-38 -36Q-24 -62 0 -72', 7)}`;
}

/** 赤いリボンを巻いた、麦わら帽子。 */
function straw(): string {
  const id = uid('m');
  return `<defs>${linear(id, [[0, '#ffe7a6'], [1, '#e9bd62']])}</defs><path d="M-112 14C-112 -4 -62 -14 0 -14C62 -14 112 -4 112 14C104 30 56 12 0 12C-56 12 -104 30 -112 14Z" fill="url(#${id})" ${line(7.5)}/><path d="M-60 -2C-66 -58 -38 -78 0 -78C38 -78 66 -58 60 -2Q0 10 -60 -2Z" fill="url(#${id})" ${line(7.5)}/>
<path d="M-62 -24Q0 -10 62 -24L60 -2Q0 10 -60 -2Z" fill="#f4576b" ${line(5.5)}/><g fill="none" stroke="#cf9a42" stroke-width="4" stroke-linecap="round"><path d="M-46 -40Q0 -30 46 -40M-38 -57Q0 -48 38 -57M-90 12q20 -8 40 -10M90 12q-20 -8 -40 -10"/></g>${shine('M-40 -58Q-28 -70 -10 -71', 6)}`;
}

/** 目の位置に合わせた、まるめがね。 */
function glasses(gap: number, y: number): string {
  const r = Math.min(25, gap - 5);
  const lens = (x: number): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="#dff5ff" fill-opacity="0.35" stroke="${INK}" stroke-width="11"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#f3b53c" stroke-width="5"/><path d="M${x - r * 0.55} ${y - r * 0.42}l${r * 0.4} ${-r * 0.3}" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`;
  const arm = (side: -1 | 1): string => `<path d="M${side * (gap + r)} ${y - 3}L${side * 97} ${y - 12}" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M${side * (gap + r)} ${y - 3}L${side * 97} ${y - 12}" stroke="#f3b53c" stroke-width="4" stroke-linecap="round"/>`;
  return `${arm(-1)}${arm(1)}${lens(-gap)}${lens(gap)}<path d="M${-gap + r} ${y - 3}Q0 ${y - 12} ${gap - r} ${y - 3}" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M${-gap + r} ${y - 3}Q0 ${y - 12} ${gap - r} ${y - 3}" fill="none" stroke="#f3b53c" stroke-width="4.500" stroke-linecap="round"/>`;
}

/** 頭の丸みに沿って、花を編んだ輪。 */
function flowerCrown(): string {
  const petals = (color: string, core: string): string => `${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-12" rx="9.500" ry="12" fill="${color}" ${line(4)} transform="rotate(${a})"/>`).join('')}<circle r="8" fill="${core}" ${line(3.500)}/>`;
  const at = (x: number, y: number, s: number, color: string, core = '#ffd45e'): string => `<g transform="translate(${x} ${y}) scale(${s})">${petals(color, core)}</g>`;
  const leaves = [[-62, 14, -40], [-30, -8, -20], [32, -8, 20], [63, 15, 42], [0, -14, 0]].map(([x, y, a]) => `<path d="M-13 0Q0 -13 13 0Q0 11 -13 0Z" transform="translate(${x} ${y}) rotate(${a})" fill="#8fd05e" ${line(4)}/>`).join('');
  return `<path d="M-84 34Q-60 -10 0 -11T84 34" fill="none" ${line(13)}/><path d="M-84 34Q-60 -10 0 -11T84 34" fill="none" stroke="#7cc653" stroke-width="6" stroke-linecap="round"/>${leaves}${at(-78, 28, 0.86, '#fff6fa')}${at(-47, 0, 1, '#ffb3c7')}${at(-15, -13, 0.8, '#c9e6ff')}${at(17, -13, 1.1, '#ffd76e', '#f08a4b')}${at(49, 1, 0.95, '#fff6fa')}${at(79, 29, 0.88, '#ffb3c7')}`;
}

/** 首に巻いた、しま模様のマフラー。端を前に垂らす。 */
function scarf(): string {
  const id = uid('k');
  const wrap = 'M-100 -8C-104 10 -100 24 -90 26Q0 52 90 26C100 24 104 10 100 -8Q0 24 -100 -8Z';
  const tail = 'M40 24L70 18L77 49Q62 58 47 53Z';
  return `<defs><clipPath id="${id}"><path d="${wrap}"/></clipPath><clipPath id="${id}t"><path d="${tail}"/></clipPath></defs><path d="${tail}" fill="#5bb6e6"/><g clip-path="url(#${id}t)"><path d="M36 41L84 33" stroke="#fff" stroke-width="9"/></g><path d="${tail}" fill="none" ${line(6)}/><path d="M51 55l-1 7M60 56v7M69 54l2 7" stroke="${INK}" stroke-width="4.500" stroke-linecap="round"/>
<path d="${wrap}" fill="#5bb6e6"/><g clip-path="url(#${id})" stroke="#fff" stroke-width="13"><path d="M-78 -12l-8 48M-42 0l-5 50M-4 4v50M34 0l5 50M74 -12l8 48"/></g><path d="${wrap}" fill="none" ${line(6.5)}/><path d="M36 20Q52 10 66 14L72 32Q52 40 38 34Z" fill="#3f9ccb" ${line(5.5)}/>`;
}

/** 手裏剣の印を打った、忍者の鉢金。 */
function ninja(): string {
  const id = uid('n');
  return `<defs>${linear(id, [[0, '#eef1f7'], [1, '#a9b0c4']])}</defs><path d="M88 34C110 22 132 34 136 54C122 50 112 54 104 62C108 74 118 84 116 98C98 90 86 70 82 48Z" fill="#33406e" ${line(6.5)}/>
<path d="M-98 58C-96 6 -58 -10 0 -10C58 -10 96 6 98 58Q88 42 72 40Q0 22 -72 40Q-88 42 -98 58Z" fill="#46548c" ${line(7.5)}/>${shine('M-70 20Q-48 4 -18 0', 6)}<path d="M-50 8Q0 -4 50 8L48 40Q0 28 -48 40Z" fill="url(#${id})" ${line(6)}/><g fill="${INK}"><circle cx="-40" cy="24" r="3.500"/><circle cx="40" cy="24" r="3.500"/></g><g transform="translate(0 18) rotate(12)"><path d="M0 -17L5 -5L17 0L5 5L0 17L-5 5L-17 0L-5 -5Z" fill="#5e6584" ${line(3)}/><circle r="3.200" fill="#eef1f7"/></g>`;
}

/** 星の模様の、先の折れた魔法の帽子。 */
function wizard(): string {
  const id = uid('w');
  const star = (x: number, y: number, s: number): string => `<path d="M0 -10L3 -3.200 10 -2.800 4.500 2 6.300 9 0 5 -6.300 9 -4.500 2 -10 -2.800 -3 -3.200Z" transform="translate(${x} ${y}) scale(${s})" fill="#ffe066"/>`;
  return `<defs>${linear(id, [[0, '#8f7bea'], [1, '#5a48b4']])}</defs><path d="M-58 4C-46 -44 -30 -84 0 -112C18 -126 52 -124 70 -106C52 -104 44 -96 42 -84C46 -54 54 -24 58 4Q0 18 -58 4Z" fill="url(#${id})" ${line(7.5)}/><path d="M42 -84Q26 -88 14 -84" fill="none" stroke="#46369a" stroke-width="5" stroke-linecap="round"/>
<path d="M-104 16C-108 -2 -58 -10 0 -10C58 -10 108 -2 104 16C92 34 52 18 0 18C-52 18 -92 34 -104 16Z" fill="#6e5bcb" ${line(7.5)}/><path d="M-57 -12Q0 2 57 -12L58 4Q0 16 -58 4Z" fill="#ffd24a" ${line(5.5)}/>${star(-12, -44, 1.2)}${star(18, -66, 0.85)}${star(24, -30, 0.75)}${star(0, -92, 0.7)}${shine('M-34 -36Q-24 -66 -8 -86', 6)}`;
}

/** お祭りの、きつねのお面。頭の横にずらしてかぶる。 */
function kitsune(): string {
  const mask = 'M-44 -20L-40 -62Q-24 -58 -14 -42Q0 -46 14 -42Q24 -58 40 -62L44 -20C46 6 26 34 0 44C-26 34 -46 6 -44 -20Z';
  return `<path d="M-86 34Q-20 -14 30 -8" fill="none" ${line(10)}/><path d="M-86 34Q-20 -14 30 -8" fill="none" stroke="#f4576b" stroke-width="4.500" stroke-linecap="round"/><g transform="translate(40 -10) rotate(20) scale(1.050)"><path d="${mask}" fill="#fffdf8" ${line(7)}/><path d="M-34 -52L-32 -34L-20 -41ZM34 -52L32 -34L20 -41Z" fill="#f4576b"/><path d="M-32 -8Q-20 -20 -8 -6Q-20 -4 -32 -8ZM32 -8Q20 -20 8 -6Q20 -4 32 -8Z" fill="${INK}"/><path d="M-34 -16Q-20 -28 -8 -14M34 -16Q20 -28 8 -14" fill="none" stroke="#f4576b" stroke-width="4" stroke-linecap="round"/><path d="M0 -32V-20M-9 -30l4 9M9 -30l-4 9" stroke="#f4576b" stroke-width="4.500" stroke-linecap="round"/><path d="M-5 20Q0 16 5 20L0 26Z" fill="${INK}"/><path d="M0 26Q-6 33 -13 29M0 26Q6 33 13 29" fill="none" stroke="${INK}" stroke-width="3.500" stroke-linecap="round"/><path d="M-38 10l14 2M-34 20l13 -2M38 10l-14 2M34 20l-13 -2" stroke="#f4576b" stroke-width="3.500" stroke-linecap="round"/></g>`;
}

/** 音楽が好きな子の、ヘッドホン。 */
function headphone(): string {
  const id = uid('h');
  const pad = (side: -1 | 1): string => `<g transform="translate(${side * 97} 82) rotate(${side * -7})"><rect x="-19" y="-33" width="38" height="66" rx="18" fill="#3f4a6b" ${line(6.5)}/><rect x="${side < 0 ? -25 : 1}" y="-27" width="24" height="54" rx="12" fill="url(#${id})" ${line(6)}/><path d="M${side * 13} -12v18" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.8"/></g>`;
  return `<defs>${linear(id, [[0, '#ffa3b9'], [1, '#f2688a']])}</defs><path d="M-98 56C-104 -14 -62 -22 0 -22C62 -22 104 -14 98 56" fill="none" ${line(24)}/><path d="M-98 56C-104 -14 -62 -22 0 -22C62 -22 104 -14 98 56" fill="none" stroke="#f2688a" stroke-width="11"/><path d="M-60 -8Q-34 -19 0 -19" fill="none" stroke="#ffc6d4" stroke-width="5" stroke-linecap="round"/>${pad(-1)}${pad(1)}`;
}

/** 宝石をちりばめた、金の王冠。 */
function crown(): string {
  const id = uid('c');
  const gem = (x: number, y: number, r: number, color: string): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" ${line(4.5)}/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.28}" fill="#fff"/>`;
  return `<defs>${radial(id, [[0, '#fff3b0'], [0.5, '#ffd34d'], [1, '#eba51f']], 'cx="0.4" cy="0.2" r="0.95"')}</defs><path d="M-58 14L-72 -58L-34 -28L0 -80L34 -28L72 -58L58 14Q0 -4 -58 14Z" fill="url(#${id})" ${line(7.5)}/><path d="M-60 14Q0 -5 60 14L57 -4Q0 -22 -57 -4Z" fill="#f4b531" ${line(5.500)}/>${gem(0, -84, 10, '#ff7f9c')}${gem(-73, -62, 9, '#7fd0f0')}${gem(73, -62, 9, '#7fd0f0')}${gem(0, -34, 11, '#f0525f')}${gem(-31, -12, 5.5, '#97d96a')}${gem(31, -12, 5.5, '#97d96a')}${shine('M-50 -28L-46 -12', 6)}`;
}

/** 網目もようの、どんぐりの帽子。 */
function acorn(): string {
  const id = uid('a');
  const cap = 'M-90 20C-96 -38 -52 -66 0 -66C52 -66 96 -38 90 20Q0 44 -90 20Z';
  const net = [-72, -44, -16, 12, 40, 68].map((x) => `<path d="M${x} -70L${x - 40} 40M${x} -70L${x + 40} 40"/>`).join('');
  return `<defs>${linear(id, [[0, '#c08a54'], [1, '#8a5a33']])}<clipPath id="${id}c"><path d="${cap}"/></clipPath></defs><path d="M-4 -62C-8 -80 -2 -92 10 -98" fill="none" ${line(17)}/><path d="M-4 -62C-8 -80 -2 -92 10 -98" fill="none" stroke="#a9743f" stroke-width="8" stroke-linecap="round"/><path d="${cap}" fill="url(#${id})"/><g clip-path="url(#${id}c)" fill="none" stroke="#6b4122" stroke-width="4.500" opacity="0.75">${net}</g><path d="${cap}" fill="none" ${line(7.5)}/><path d="M-88 12Q0 38 88 12L90 22Q0 48 -90 22Z" fill="#e0b27a" ${line(6)}/>${shine('M-66 -22Q-50 -46 -22 -54', 7)}`;
}

/** 三角の布をつけた、おばけの頭巾。人魂がふわりと浮いている。 */
function ghost(): string {
  const wisp = (x: number, y: number, s: number): string => `<g transform="translate(${x} ${y}) scale(${s} ${Math.abs(s)})"><path d="M-14 18C-30 2 -18 -18 -6 -24C-8 -12 4 -12 4 -30C20 -20 28 4 14 18C6 26 -6 26 -14 18Z" fill="#9fe8f5" stroke="#3f7fa8" stroke-width="5.500" stroke-linejoin="round"/><path d="M-6 14C-12 6 -6 0 0 -6C4 2 10 6 6 14C2 18 -2 18 -6 14Z" fill="#fff"/></g>`;
  return `${wisp(-112, -34, 0.9)}${wisp(114, -52, -0.78)}<path d="M-92 44Q-62 -4 0 -6T92 44" fill="none" ${line(15)}/><path d="M-92 44Q-62 -4 0 -6T92 44" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M-36 16L0 -58L36 16Q0 0 -36 16Z" fill="#fff" ${line(7)}/><path d="M-10 -4q10 10 18 -2t-8 -15t-10 10" fill="none" stroke="#6d8fd0" stroke-width="5" stroke-linecap="round"/><path d="M84 36C100 46 108 62 104 78C96 70 88 68 80 72C84 60 82 48 84 36Z" fill="#fff" ${line(5.5)}/>`;
}

/** 貝がらと真珠の髪かざり。 */
function shell(): string {
  const id = uid('p');
  const pearl = (x: number, y: number, r: number): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})" ${line(4.5)}/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.3}" fill="#fff"/>`;
  return `<defs>${radial(id, [[0, '#ffffff'], [0.6, '#f4ecff'], [1, '#c9b8e0']])}</defs><g transform="translate(56 16) rotate(18)"><path d="M-6 -30Q-14 -58 -34 -66M-6 -30Q-2 -62 8 -76M-20 -48L-38 -46M2 -52L18 -56" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M-6 -30Q-14 -58 -34 -66M-6 -30Q-2 -62 8 -76M-20 -48L-38 -46M2 -52L18 -56" fill="none" stroke="#ff8f9f" stroke-width="6" stroke-linecap="round"/><path d="M-40 14C-52 -18 -26 -40 0 -40C26 -40 52 -18 40 14Q0 34 -40 14Z" fill="#ffc9dd" ${line(6.5)}/><path d="M0 22V-36M-19 19L-27 -28M19 19L27 -28" fill="none" stroke="#d985a8" stroke-width="5" stroke-linecap="round"/>${pearl(-30, 26, 11)}${pearl(0, 32, 14)}${pearl(30, 26, 11)}</g>`;
}

/** 頭にのせた、湯のしるしの手ぬぐい。 */
function towel(): string {
  return `<g transform="rotate(-5)"><path d="M-66 8Q-72 -30 -56 -36Q0 -48 58 -36Q72 -30 66 8Q0 24 -66 8Z" fill="#fff" ${line(7.5)}/><path d="M-67 -6Q0 12 67 -6" fill="none" stroke="#7fc4e8" stroke-width="7"/><path d="M-62 -22Q0 -8 62 -22" fill="none" stroke="#c9e8f7" stroke-width="4"/><g transform="translate(0 -14)" fill="none" stroke="#e8505b" stroke-width="5" stroke-linecap="round"><path d="M-15 0C-20 14 20 14 15 0"/><path d="M-7 0q-5 -5 0 -10t0 -9M7 0q-5 -5 0 -10t0 -9"/></g></g><g fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity="0.92"><path d="M-22 -62q-10 -9 0 -18t0 -18"/><path d="M16 -66q-9 -8 0 -16t0 -16"/></g>`;
}

/** くるくるの金髪に、いなずまをさした、かみなりさまのカツラ。 */
function thunder(): string {
  const locks = [[-84, 34, 22], [-80, -2, 26], [-52, -32, 30], [-10, -46, 33], [34, -40, 31], [70, -14, 27], [86, 26, 22]] as const;
  const horn = (x: number, a: number): string => `<g transform="translate(${x} -58) rotate(${a})"><path d="M-12 12Q-10 -22 2 -36Q12 -18 12 12Z" fill="#fff3d6" ${line(5.5)}/></g>`;
  return `${horn(-34, -18)}${horn(44, 18)}<g fill="${INK}">${locks.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 4}"/>`).join('')}</g><g fill="#ffe066">${locks.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r - 3}"/>`).join('')}<path d="M-70 -4Q0 -40 70 -4Q0 6 -70 -4Z"/></g><g fill="none" stroke="#e9ab2c" stroke-width="5.500" stroke-linecap="round">${locks.map(([x, y]) => `<path d="M${x - 9} ${y - 3}q8 -11 17 0t-9 10"/>`).join('')}</g><path d="M12 -98L-16 -56H4L-8 -24L34 -66H14L28 -98Z" fill="#fff7c2" ${line(6)}/>`;
}

/** まるいガラスの、宇宙ヘルメット。原点は体の中心。 */
function space(): string {
  const id = uid('g');
  return `<defs>${radial(id, [[0, '#fff', 0.02], [0.74, '#bfeaff', 0.13], [1, '#8fcdf2', 0.48]])}</defs><path d="M0 -124V-154" ${line(11)}/><path d="M0 -124V-154" stroke="#e3e9f6" stroke-width="4.500" stroke-linecap="round"/><path d="M0 -190L7 -175L23 -172L11 -161L14 -145L0 -153L-14 -145L-11 -161L-23 -172L-7 -175Z" fill="#ffe066" ${line(5.5)}/><circle cy="-8" r="118" fill="url(#${id})"/><circle cy="-8" r="118" fill="none" stroke="${INK}" stroke-width="13"/><circle cy="-8" r="118" fill="none" stroke="#f2f6ff" stroke-width="5"/><path d="M-94 -30Q-84 -78 -42 -100" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity="0.9"/><circle cx="-98" cy="-4" r="6.500" fill="#fff" opacity="0.9"/><path d="M-76 78Q0 122 76 78L70 98Q0 128 -70 98Z" fill="#ff9a4d" ${line(6)}/>`;
}

/** 三日月と星をかざった、月の冠。 */
function moon(): string {
  const id = uid('m');
  const star = (x: number, y: number, s: number): string => `<path d="M0 -13L4 -4.200 13 -3.600 6 2.600 8.200 12 0 6.500 -8.200 12 -6 2.600 -13 -3.600 -4 -4.200Z" transform="translate(${x} ${y}) scale(${s})" fill="#fff6c4" ${line(4)}/>`;
  const drop = (x: number, y: number, color: string): string => `<path d="M${x} ${y}v9" stroke="${INK}" stroke-width="4"/><circle cx="${x}" cy="${y + 15}" r="7" fill="${color}" ${line(4)}/>`;
  return `<defs>${linear(id, [[0, '#fff3b0'], [0.55, '#ffd34d'], [1, '#e8a02a']])}</defs><path d="M-88 38C-74 -2 -40 -16 0 -16C40 -16 74 -2 88 38" fill="none" ${line(22)}/><path d="M-88 38C-74 -2 -40 -16 0 -16C40 -16 74 -2 88 38" fill="none" stroke="#ffd34d" stroke-width="10" stroke-linecap="round"/><path d="M-76 22C-62 -2 -36 -10 -8 -13" fill="none" stroke="#fff6c4" stroke-width="4" stroke-linecap="round"/>${drop(-60, 12, '#c9b0ff')}${drop(60, 12, '#c9b0ff')}${drop(-32, -2, '#a8def8')}${drop(32, -2, '#a8def8')}<path d="M22 -96A46 46 0 1 0 22 -14A34 34 0 1 1 22 -96Z" transform="rotate(-14 0 -54)" fill="url(#${id})" ${line(7)}/>${star(16, -56, 1.25)}${star(-66, -34, 0.95)}${star(68, -34, 0.95)}${shine('M-38 -70Q-32 -84 -20 -92', 6)}`;
}
