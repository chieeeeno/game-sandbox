/**
 * 背景の絵。
 *
 * 奥から順に、遠い山・中ほどの丘・手前の丘を別々の絵にする。
 * カメラが動くと奥ほどゆっくり動くので、奥行きが出る。
 */
import { createRandom, range } from '../core/random';
import type { Random } from '../core/random';
import type { WorldId } from '../game/stages/types';
import { linear, radial, round, uid } from './svg';
import type { Art } from './svg';

const UNIT = 100;

/** 景色 1 枚の横幅（目盛り）。左右がつながる。 */
const W = 2400;

/** 空の色。上から順に並べる。 */
export const SKIES: Readonly<Record<WorldId, readonly (readonly [number, string])[]>> = {
  1: [[0, '#6ec6f0'], [0.45, '#a9e0f7'], [0.8, '#e3f6fb'], [1, '#fff4dc']],
  2: [[0, '#1b1d4d'], [0.4, '#36327a'], [0.72, '#7c5aa6'], [1, '#f0a3b0']],
  3: [[0, '#7fb8e3'], [0.45, '#b4d9f1'], [0.8, '#e6f2fa'], [1, '#ffe9e3']],
  4: [[0, '#2e9be6'], [0.45, '#6ecbf7'], [0.8, '#c4eefc'], [1, '#f3fbff']],
};

/** 奥行きの順番。 */
export type Depth = 'far' | 'middle' | 'near';

/** 景色の絵。原点は、左端の地平線。 */
export function sceneryArt(world: WorldId, depth: Depth): Art {
  const height = { far: 620, middle: 460, near: 300 }[depth];
  return { body: PAINTERS[world][depth](), box: { x: 0, y: -height, w: W, h: height + 30 }, unit: UNIT };
}

/** 太陽か月。 */
export function celestialArt(world: WorldId): Art {
  const id = uid('m');
  if (world === 2) {
    // 満月の中で、うさぎがもちをついている
    const rabbit = '<g fill="#f3d98f" opacity="0.8"><ellipse cx="-14" cy="22" rx="33" ry="25"/><circle cx="-34" cy="-9" r="18"/><ellipse cx="-44" cy="-36" rx="6.5" ry="19" transform="rotate(-14 -44 -36)"/><ellipse cx="-29" cy="-38" rx="6.5" ry="19" transform="rotate(6 -29 -38)"/><path d="M4 8L38 -24" stroke="#f3d98f" stroke-width="7" stroke-linecap="round"/><rect x="26" y="-42" width="26" height="25" rx="7" transform="rotate(44 39 -30)"/><path d="M24 26h42l-6 28h-30z"/></g>';
    const body = `<defs>${radial(`${id}h`, [[0, '#fff3c4', 0.75], [0.45, '#ffe9a8', 0.28], [1, '#ffe9a8', 0]])}${radial(`${id}m`, [[0, '#fffbe6'], [0.75, '#fff0b8'], [1, '#ffe08f']], 'cx="0.4" cy="0.38" r="0.7"')}</defs>
<circle r="250" fill="url(#${id}h)"/><circle r="104" fill="url(#${id}m)"/>${rabbit}<g fill="#f6dfa0" opacity="0.6"><circle cx="52" cy="-52" r="12"/><circle cx="70" cy="-12" r="7"/><circle cx="-66" cy="44" r="9"/></g>`;
    return { body, box: { x: -250, y: -250, w: 500, h: 500 }, unit: UNIT };
  }
  const [core, glow] = { 1: ['#fff6d0', '#ffe48a'], 3: ['#ffffff', '#ffe3d4'], 4: ['#fffce8', '#ffee9c'] }[world] as [string, string];
  const body = `<defs>${radial(`${id}h`, [[0, glow, 0.9], [0.35, glow, 0.42], [1, glow, 0]])}</defs><circle r="250" fill="url(#${id}h)"/><circle r="72" fill="${core}"/>`;
  return { body, box: { x: -250, y: -250, w: 500, h: 500 }, unit: UNIT };
}

/** 雲。 */
export function cloudArt(world: WorldId, variant: number): Art {
  const [light, shade] = { 1: ['#ffffff', '#dff1fa'], 2: ['#6a5fa8', '#544b93'], 3: ['#ffffff', '#d9e8f4'], 4: ['#ffffff', '#d3edfa'] }[world] as [string, string];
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

type Painter = () => string;

const PAINTERS: Readonly<Record<WorldId, Readonly<Record<Depth, Painter>>>> = {
  1: { far: springFar, middle: springMiddle, near: springNear },
  2: { far: moonFar, middle: moonMiddle, near: moonNear },
  3: { far: snowFar, middle: snowMiddle, near: snowNear },
  4: { far: summerFar, middle: summerMiddle, near: summerNear },
};

/** 左右がつながる、なだらかな丘。waves は [高さ, 波の数, ずれ]。 */
function hillHeight(x: number, base: number, waves: readonly (readonly [number, number, number])[]): number {
  return base + waves.reduce((sum, [amplitude, count, shift]) => sum + amplitude * Math.sin((x / W) * Math.PI * 2 * count + shift), 0);
}

function hill(base: number, waves: readonly (readonly [number, number, number])[], fill: string): string {
  let d = `M0 30V${round(-hillHeight(0, base, waves))}`;
  for (let x = 40; x <= W; x += 40) d += `L${x} ${round(-hillHeight(x, base, waves))}`;
  return `<path d="${d}V30Z" fill="${fill}"/>`;
}

/** 同じ絵を横に散らす。端で切れないように、内側だけに置く。 */
function scatter(count: number, random: Random, draw: (x: number, random: Random) => string): string {
  return Array.from({ length: count }, (_, i) => draw(round(70 + ((W - 140) * (i + range(random, 0.15, 0.85))) / count), random)).join('');
}

function cherry(x: number, y: number, s: number): string {
  return `<g transform="translate(${x} ${round(y)}) scale(${round(s)})"><path d="M-7 4Q-3 -30 -4 -52H5Q4 -28 9 4Z" fill="#a5765c"/><g fill="#ffaec4"><circle cx="-32" cy="-62" r="30"/><circle cx="30" cy="-64" r="31"/><circle cx="0" cy="-92" r="36"/><circle cx="0" cy="-58" r="32"/></g><g fill="#ffcfdc"><circle cx="-30" cy="-72" r="21"/><circle cx="20" cy="-78" r="22"/><circle cx="-4" cy="-102" r="25"/></g><g fill="#fff" opacity="0.75"><circle cx="-36" cy="-80" r="4"/><circle cx="-8" cy="-114" r="5"/><circle cx="24" cy="-90" r="4"/><circle cx="6" cy="-70" r="4"/></g></g>`;
}

function springFar(): string {
  const id = uid('q');
  const fuji = `<defs>${linear(id, [[0, '#8fb8de'], [1, '#c4e0f0']])}</defs><path d="M560 30Q880 -230 1010 -470Q1040 -505 1080 -500Q1120 -505 1150 -470Q1280 -230 1600 30Z" fill="url(#${id})"/>
<path d="M1010 -470Q1040 -505 1080 -500Q1120 -505 1150 -470Q1180 -410 1212 -358L1180 -376L1158 -330L1122 -372L1086 -318L1050 -372L1012 -336L988 -374L950 -358Q982 -412 1010 -470Z" fill="#fff"/>`;
  return hill(150, [[36, 3, 0.4], [16, 7, 2]], '#bfe0ec') + fuji + hill(96, [[26, 4, 1.4], [12, 9, 0.3]], '#b6dfd0');
}

function springMiddle(): string {
  const waves = [[34, 3, 0.8], [15, 5, 2.4]] as const;
  const random = createRandom(11);
  const pagoda = '<g transform="translate(1790 -190)"><g fill="#d9705f">' + [0, 1, 2].map((i) => `<path d="M${-56 + i * 10} ${-i * 48}Q${-34 + i * 8} ${-14 - i * 48} ${-24 + i * 4} ${-20 - i * 48}H${24 - i * 4}Q${34 - i * 8} ${-14 - i * 48} ${56 - i * 10} ${-i * 48}Z"/>`).join('') + '</g><g fill="#fff1dc">' + [0, 1, 2].map((i) => `<rect x="${-24 + i * 4}" y="${-i * 48}" width="${48 - i * 8}" height="30"/>`).join('') + '</g><path d="M0 -116V-158" stroke="#d9705f" stroke-width="6"/></g>';
  const trees = scatter(11, random, (x, r) => cherry(x, -hillHeight(x, 150, waves) + 14, range(r, 0.8, 1.25)));
  return pagoda + hill(150, waves, '#bce796') + trees;
}

function springNear(): string {
  const waves = [[22, 2, 2.2], [13, 5, 0.6]] as const;
  const random = createRandom(23);
  const bush = scatter(12, random, (x, r) => {
    const y = -hillHeight(x, 62, waves) + 12;
    const s = range(r, 0.8, 1.35);
    return `<g transform="translate(${x} ${round(y)}) scale(${round(s)})"><g fill="#7dc65c"><circle cx="-26" cy="-14" r="22"/><circle cx="26" cy="-14" r="22"/><circle cy="-28" r="29"/></g><g fill="#9ddb78"><circle cx="-28" cy="-20" r="13"/><circle cx="-4" cy="-38" r="18"/></g></g>`;
  });
  return hill(62, waves, '#a0da78') + bush;
}

function pine(x: number, y: number, s: number, leaf: string, snow: string | null): string {
  const tiers = [[-96, 24, 40], [-66, 34, 48], [-30, 44, 54]] as const;
  const layers = tiers.map(([top, half, h]) => `<path d="M0 ${top - 14}Q${half * 0.5} ${top + h * 0.55} ${half} ${top + h}Q0 ${top + h + 9} ${-half} ${top + h}Q${-half * 0.5} ${top + h * 0.55} 0 ${top - 14}Z" fill="${leaf}"/>${snow ? `<path d="M0 ${top - 14}Q${half * 0.32} ${top + h * 0.3} ${half * 0.52} ${top + h * 0.56}Q${half * 0.26} ${top + h * 0.38} 0 ${top + h * 0.6}Q${-half * 0.26} ${top + h * 0.38} ${-half * 0.52} ${top + h * 0.56}Q${-half * 0.32} ${top + h * 0.3} 0 ${top - 14}Z" fill="${snow}"/>` : ''}`).reverse().join('');
  return `<g transform="translate(${x} ${round(y)}) scale(${round(s)})"><rect x="-6" y="14" width="12" height="22" fill="#7a5b53"/>${layers}</g>`;
}

function moonFar(): string {
  const random = createRandom(5);
  const peaks = scatter(6, random, (x, r) => {
    const h = range(r, 190, 330);
    const w = range(r, 200, 320);
    return `<path d="M${round(Math.max(0, x - w))} 30Q${round(x - w * 0.3)} ${round(-h * 0.5)} ${x} ${round(-h)}Q${round(x + w * 0.3)} ${round(-h * 0.5)} ${round(Math.min(W, x + w))} 30Z"/>`;
  });
  return `<g fill="#57509c">${peaks}</g>${hill(110, [[30, 3, 0.2], [14, 8, 1.5]], '#4b4690')}`;
}

function moonMiddle(): string {
  const waves = [[32, 2, 0.9], [16, 5, 0.3]] as const;
  const random = createRandom(17);
  const storey = (i: number): string => {
    const w = 78 - i * 10;
    const y = -i * 46;
    return `<path d="M${-w - 14} ${y}Q${-w * 0.5} ${y - 12} ${-w * 0.42} ${y - 22}H${w * 0.42}Q${w * 0.5} ${y - 12} ${w + 14} ${y}Z" fill="#2b2a5e"/><rect x="${-w * 0.45}" y="${y}" width="${w * 0.9}" height="28" fill="#383572"/><g fill="#ffd98a"><rect x="${-w * 0.28}" y="${y + 6}" width="${w * 0.2}" height="14" rx="2"/><rect x="${w * 0.08}" y="${y + 6}" width="${w * 0.2}" height="14" rx="2"/></g>`;
  };
  const pagoda = `<g transform="translate(620 ${round(-hillHeight(620, 140, waves) - 14)})">${[0, 1, 2, 3, 4].map(storey).join('')}<path d="M0 -206V-262" stroke="#2b2a5e" stroke-width="7"/><circle cx="0" cy="-262" r="6" fill="#ffd98a"/></g>`;
  const trees = scatter(12, random, (x, r) => (Math.abs(x - 620) < 120 ? '' : pine(x, -hillHeight(x, 140, waves) - 24, range(r, 0.8, 1.3), '#34397a', null)));
  return pagoda + trees + hill(140, waves, '#3d4486');
}

function moonNear(): string {
  const waves = [[20, 2, 0.1], [12, 6, 2]] as const;
  const random = createRandom(31);
  const lantern = scatter(5, random, (x) => {
    const y = -hillHeight(x, 58, waves);
    return `<g transform="translate(${x} ${round(y)})"><path d="M0 8V-74" stroke="#2a2d62" stroke-width="7"/><path d="M-3 -72H30" stroke="#2a2d62" stroke-width="6" stroke-linecap="round"/><circle cx="26" cy="-46" r="40" fill="#ffcf70" opacity="0.22"/><ellipse cx="26" cy="-46" rx="16" ry="20" fill="#ffb561"/><ellipse cx="26" cy="-46" rx="8" ry="20" fill="#ffd792"/><rect x="17" y="-69" width="18" height="5" rx="2" fill="#2a2d62"/><rect x="17" y="-28" width="18" height="5" rx="2" fill="#2a2d62"/></g>`;
  });
  const grass = scatter(30, random, (x, r) => {
    const y = round(-hillHeight(x, 58, waves) + 8);
    const lean = range(r, -18, 18);
    const h = range(r, 44, 82);
    return `<path d="M${x} ${y}q${round(lean * 0.3)} ${round(-h * 0.6)} ${round(lean)} ${round(-h)}" stroke="#6b69a8" stroke-width="4" fill="none"/><path d="M${round(x + lean)} ${round(y - h)}q${round(lean * 0.5)} ${10} ${round(lean * 0.7)} 26" stroke="#d9c4dd" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.8"/>`;
  });
  return grass + lantern + hill(58, waves, '#343c78');
}

function snowFar(): string {
  const random = createRandom(9);
  const peaks = scatter(5, random, (x, r) => {
    const h = range(r, 330, 520);
    const w = h * range(r, 0.72, 0.9);
    const [l, rgt] = [Math.max(0, x - w), Math.min(W, x + w)];
    const cut = 0.42;
    const zig = `L${round(x + w * cut * 0.62)} ${round(-h * (1 - cut) - 16)}L${round(x + w * cut * 0.3)} ${round(-h * (1 - cut) + 26)}L${round(x)} ${round(-h * (1 - cut) - 10)}L${round(x - w * cut * 0.32)} ${round(-h * (1 - cut) + 24)}L${round(x - w * cut * 0.64)} ${round(-h * (1 - cut) - 12)}`;
    return `<path d="M${round(l)} 30L${x} ${round(-h)}L${round(rgt)} 30Z" fill="#9dbfe0" stroke="#9dbfe0" stroke-width="14" stroke-linejoin="round"/><path d="M${x} ${round(-h)}L${round(rgt)} 30H${x}Z" fill="#8aafd4" opacity="0.6"/><path d="M${x} ${round(-h)}L${round(x + w * cut)} ${round(-h * (1 - cut))}${zig}L${round(x - w * cut)} ${round(-h * (1 - cut))}Z" fill="#fff" stroke="#fff" stroke-width="10" stroke-linejoin="round"/>`;
  });
  return peaks + hill(100, [[28, 4, 0.5], [12, 9, 1.1]], '#c9dff0');
}

/** 合掌造りの家。 */
function farmhouse(x: number, y: number, s: number): string {
  return `<g transform="translate(${x} ${round(y)}) scale(${s})"><rect x="-54" y="-42" width="108" height="44" fill="#8d6a58"/><path d="M-78 -34L0 -146L78 -34Z" fill="#a98468"/><path d="M-84 -36L0 -156L84 -36L66 -34Q58 -48 50 -40Q42 -56 32 -46Q22 -62 10 -52Q0 -66 -10 -52Q-22 -62 -32 -46Q-42 -56 -50 -40Q-58 -48 -66 -34Z" fill="#fff"/><g fill="#ffd27a"><rect x="-36" y="-30" width="20" height="18" rx="3"/><rect x="16" y="-30" width="20" height="18" rx="3"/><rect x="-9" y="-92" width="18" height="16" rx="3"/></g><rect x="-9" y="-30" width="18" height="32" fill="#6d4c40"/></g>`;
}

function snowMiddle(): string {
  const waves = [[30, 3, 2.1], [14, 5, 0.9]] as const;
  const random = createRandom(29);
  const houses = [420, 1290, 1980].map((x, i) => farmhouse(x, -hillHeight(x, 140, waves) + 10, [1.05, 0.9, 1.15][i]!)).join('');
  const trees = scatter(15, random, (x, r) => ([420, 1290, 1980].some((h) => Math.abs(h - x) < 95) ? '' : pine(x, -hillHeight(x, 140, waves) - 24, range(r, 0.9, 1.45), '#7fb0a8', '#ffffff')));
  return trees + hill(140, waves, '#eaf4fb') + houses;
}

function snowNear(): string {
  const waves = [[20, 2, 1.2], [13, 5, 2.8]] as const;
  const y = -hillHeight(880, 62, waves);
  const snowman = `<g transform="translate(880 ${round(y)})"><circle cy="-34" r="42" fill="#fff"/><circle cy="-96" r="31" fill="#fff"/><path d="M-30 -84Q0 -66 30 -84" stroke="#e8707c" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M16 -78l8 28" stroke="#e8707c" stroke-width="12" stroke-linecap="round"/><g fill="#5b6b86"><circle cx="-11" cy="-102" r="4"/><circle cx="11" cy="-102" r="4"/><circle cx="0" cy="-44" r="4"/><circle cx="0" cy="-24" r="4"/></g><path d="M0 -94l20 5l-20 4z" fill="#ff9f5a"/><path d="M-22 -124h44l-8 -30h-28z" fill="#6f8fc4"/></g>`;
  const random = createRandom(41);
  const mounds = scatter(9, random, (x, r) => `<ellipse cx="${x}" cy="${round(-hillHeight(x, 62, waves) + 12)}" rx="${round(range(r, 60, 110))}" ry="${round(range(r, 22, 36))}" fill="#fff"/>`);
  return snowman + hill(62, waves, '#f8fcff') + mounds;
}

/** 水平線の高さ。遠い景色と中ほどの景色で、海の色がつながるようにそろえる。 */
const SEA_LEVEL = 190;

/** もくもくと立ちのぼる入道雲。底は水平線に隠れる。 */
function thunderhead(x: number, s: number): string {
  const puffs = [[-150, -20, 62], [-96, -70, 74], [-30, -128, 80], [40, -196, 84], [104, -122, 78], [160, -52, 66], [20, -60, 110], [-60, -10, 90], [90, -16, 92]] as const;
  const layer = (dx: number, dy: number, shrink: number, color: string): string => `<g fill="${color}">${puffs.map(([cx, cy, r]) => `<circle cx="${cx + dx}" cy="${cy + dy}" r="${r - shrink}"/>`).join('')}</g>`;
  return `<g transform="translate(${x} ${-SEA_LEVEL}) scale(${s})">${layer(0, 0, 0, '#d8effb')}${layer(-7, -9, 12, '#ffffff')}</g>`;
}

function summerFar(): string {
  const id = uid('s');
  const random = createRandom(13);
  const island = (x: number, w: number, h: number): string => `<path d="M${x - w} ${-SEA_LEVEL + 4}Q${x - w * 0.7} ${-SEA_LEVEL - h * 0.9} ${x - w * 0.2} ${-SEA_LEVEL - h}Q${x + w * 0.2} ${-SEA_LEVEL - h * 1.15} ${x + w * 0.5} ${-SEA_LEVEL - h * 0.55}T${x + w} ${-SEA_LEVEL + 4}Z" fill="#5fae9a"/><path d="M${x - w * 0.72} ${-SEA_LEVEL - h * 0.42}Q${x - w * 0.3} ${-SEA_LEVEL - h * 0.92} ${x + w * 0.05} ${-SEA_LEVEL - h * 0.96}" fill="none" stroke="#8fd0ae" stroke-width="7" stroke-linecap="round"/>`;
  const glints = Array.from({ length: 60 }, () => {
    const y = range(random, 0.05, 1);
    return `<path d="M${round(range(random, 20, W - 90))} ${round(-SEA_LEVEL + 10 + y * 150)}h${round(16 + y * 46)}"/>`;
  }).join('');
  return `<defs>${linear(id, [[0, '#2f9fd6'], [1, '#63cbe6']])}</defs>${thunderhead(420, 1.2)}${thunderhead(1130, 0.86)}${thunderhead(1830, 1.36)}<rect y="${-SEA_LEVEL}" width="${W}" height="${SEA_LEVEL + 30}" fill="url(#${id})"/><path d="M0 ${-SEA_LEVEL}H${W}" stroke="#c9f1fb" stroke-width="5"/>${island(820, 130, 54)}${island(1530, 90, 36)}<g stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.5">${glints}</g>`;
}

/** 海に立つ、赤い鳥居。 */
function seaTorii(x: number, y: number, s: number): string {
  return `<g transform="translate(${x} ${y}) scale(${s})"><g stroke="#e2574c" stroke-linecap="round"><path d="M-46 0V-112M46 0V-112" stroke-width="13"/><path d="M-58 -88H58" stroke-width="10"/></g><path d="M-80 -122Q0 -104 80 -122L76 -136Q0 -118 -76 -136Z" fill="#c9443c"/><path d="M-84 -134Q0 -116 84 -134L82 -142Q0 -126 -82 -142Z" fill="#7d3236"/><rect x="-9" y="-108" width="18" height="18" rx="2" fill="#ffd98a"/><g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.85"><path d="M-62 3h32M30 3h32"/></g></g>`;
}

/** 帆かけ舟。 */
function sailboat(x: number, y: number, s: number, sail: string): string {
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -8V-92" stroke="#8a5a3c" stroke-width="5"/><path d="M5 -90Q48 -58 46 -18H5Z" fill="${sail}"/><path d="M-5 -78Q-34 -50 -34 -18H-5Z" fill="#fff"/><path d="M-46 -12H52Q46 14 30 14H-28Q-42 12 -46 -12Z" fill="#c9764a"/><path d="M-56 16h112" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.8"/></g>`;
}

function summerMiddle(): string {
  const id = uid('m');
  const random = createRandom(37);
  // 波打ち際。左右の端で高さがそろう
  const shore = (base: number, amplitude: number, shift: number): string => {
    let d = `M0 30V${round(-base - amplitude * Math.sin(shift))}`;
    for (let x = 40; x <= W; x += 40) d += `L${x} ${round(-base - amplitude * Math.sin((x / W) * Math.PI * 12 + shift))}`;
    return `${d}V30Z`;
  };
  const waves = Array.from({ length: 22 }, () => {
    const w = range(random, 40, 90);
    return `<path d="M${round(range(random, 40, W - 160))} ${round(range(random, -122, -78))}q${round(w / 4)} -9 ${round(w / 2)} 0t${round(w / 2)} 0"/>`;
  }).join('');
  return `<defs>${linear(id, [[0, '#63cbe6'], [1, '#a5ebea']])}</defs><rect y="-140" width="${W}" height="170" fill="url(#${id})"/><g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.7">${waves}</g>${seaTorii(980, -92, 1.1)}${sailboat(330, -118, 0.85, '#ff9f8a')}${sailboat(1640, -112, 1, '#ffd66e')}${sailboat(2110, -126, 0.62, '#9fd9a8')}
<path d="${shore(64, 7, 0.6)}" fill="#fff" opacity="0.9"/><path d="${shore(54, 7, 0.6)}" fill="#ffeebf"/>`;
}

/** 砂浜にさしたパラソル。 */
function parasol(x: number, y: number, s: number, color: string): string {
  return `<g transform="translate(${x} ${round(y)}) scale(${s}) rotate(-9)"><path d="M0 6V-136" stroke="#a9764b" stroke-width="7" stroke-linecap="round"/><path d="M-84 -92Q-66 -156 0 -160Q66 -156 84 -92Q70 -104 56 -94Q42 -106 28 -95Q14 -107 0 -96Q-14 -107 -28 -95Q-42 -106 -56 -94Q-70 -104 -84 -92Z" fill="#fff"/><path d="M-28 -95Q-26 -140 0 -160Q26 -140 28 -95Q14 -107 0 -96Q-14 -107 -28 -95ZM-84 -92Q-66 -156 0 -160Q-52 -140 -56 -94Q-70 -104 -84 -92ZM84 -92Q66 -156 0 -160Q52 -140 56 -94Q70 -104 84 -92Z" fill="${color}"/><circle cy="-162" r="6" fill="${color}"/></g>`;
}

/** 氷ののぼりと提灯がゆれる、海の家。 */
function beachHut(x: number, y: number, s: number): string {
  const lantern = (lx: number, ly: number): string => `<ellipse cx="${lx}" cy="${ly}" rx="11" ry="13" fill="#ff7a62"/><ellipse cx="${lx}" cy="${ly}" rx="5" ry="13" fill="#ffb08c"/><path d="M${lx - 5} ${ly - 13}h10M${lx - 5} ${ly + 13}h10" stroke="#5b4030" stroke-width="4"/>`;
  // 「氷」の字を、筆の線で描く
  const ice = '<g fill="none" stroke="#e8505b" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M0 -22V20q0 6 -8 3"/><path d="M-22 -8H-7L-22 14"/><path d="M22 -14L8 -2M6 -4L24 16"/><path d="M-20 -22l6 6"/></g>';
  return `<g transform="translate(${x} ${round(y)}) scale(${s})"><rect x="-118" y="-116" width="236" height="118" fill="#d9a572"/><path d="M-118 -78H118M-118 -40H118" stroke="#c08a56" stroke-width="5"/><rect x="-92" y="-84" width="118" height="60" rx="5" fill="#8a5d43"/><rect x="-92" y="-30" width="118" height="12" fill="#f1cf9b"/><rect x="48" y="-88" width="48" height="90" rx="4" fill="#8a5d43"/><path d="M-146 -108L-108 -164H108L146 -108Z" fill="#7cc4c9"/><path d="M-108 -164L-124 -108M-66 -164L-74 -108M-22 -164L-24 -108M22 -164L24 -108M66 -164L74 -108" stroke="#5fa8b0" stroke-width="6"/>
<path d="M-140 -106Q-70 -84 0 -98T140 -106" fill="none" stroke="#5b4030" stroke-width="3"/>${lantern(-104, -84)}${lantern(-56, -78)}${lantern(40, -86)}${lantern(108, -88)}
<path d="M168 6V-150" stroke="#a9764b" stroke-width="7" stroke-linecap="round"/><path d="M168 -148H232V-44Q200 -34 168 -44Z" fill="#fff"/><path d="M168 -66Q184 -80 200 -66T232 -66V-44Q200 -34 168 -44Z" fill="#5bb6e6"/><g transform="translate(200 -106) scale(1.05)">${ice}</g></g>`;
}

function summerNear(): string {
  const waves = [[16, 2, 0.4], [9, 5, 1.7]] as const;
  const random = createRandom(53);
  const at = (x: number): number => -hillHeight(x, 48, waves) + 10;
  const taken = [360, 620, 1180, 1560, 2060];
  const bush = scatter(13, random, (x, r) => {
    if (taken.some((t) => Math.abs(t - x) < 130)) return '';
    const s = round(range(r, 0.7, 1.15));
    const flower = (fx: number, fy: number): string => `<g transform="translate(${fx} ${fy})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-8" rx="6.500" ry="9" fill="#ff6f7d" transform="rotate(${a})"/>`).join('')}<circle r="4" fill="#ffe08a"/></g>`;
    return `<g transform="translate(${x} ${round(at(x))}) scale(${s})"><g fill="#4fae74"><circle cx="-26" cy="-12" r="22"/><circle cx="26" cy="-12" r="22"/><circle cy="-26" r="28"/></g><g fill="#78cc8c"><circle cx="-28" cy="-18" r="13"/><circle cx="-4" cy="-36" r="17"/></g>${flower(-14, -34)}${flower(18, -16)}</g>`;
  });
  return `${beachHut(620, at(620), 0.95)}${parasol(360, at(360), 0.92, '#ff8d80')}${parasol(1180, at(1180), 1, '#5bb6e6')}${parasol(2060, at(2060), 0.94, '#ffc541')}${bush}${hill(48, waves, '#ffe2a0')}<g transform="translate(1560 ${round(at(1560) - 6)})"><circle cy="-30" r="32" fill="#fff"/><path d="M0 -62Q-34 -30 0 2Q-14 -30 0 -62ZM0 -62Q34 -30 0 2Q14 -30 0 -62Z" fill="#ff8d80"/><path d="M-32 -30Q0 -46 32 -30" fill="none" stroke="#5bb6e6" stroke-width="8"/></g>`;
}
