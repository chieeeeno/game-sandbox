/**
 * もようがえの絵と色。
 *
 * お店の形は scene.ts で共通に描き、ここには模様ごとに違う物（色・窓の外・棚に置く物・屋根の飾り）だけを置く。
 * 布の色は、どの模様でもパンの暖かい色と離しておく。近いと、パンが見分けにくくなる。
 */
import type { ThemeId } from '../meta/themes';
import { eyes, mouth } from './faceParts';
import { INK, round } from './svg';

/** 空から降ってくる物。 */
export type WeatherKind = 'petal' | 'bubble' | 'leaf' | 'snow' | 'spark';

/** 1 つの模様。 */
export interface Look {
  /** 壁と、たてじまの色。 */
  readonly wall: readonly [number, number];
  /** カウンターの、上の面・前の面・板の線。 */
  readonly counter: readonly [number, number, number];
  /** しましまの屋根の 2 色。それぞれ [面, 影]。 */
  readonly roof: readonly [readonly [string, string], readonly [string, string]];
  /** かごの布。地の色・格子の色・影の色。 */
  readonly cloth: readonly [string, string, string];
  /** 布に散らす小さな絵。88 目盛り四方をくり返す。 */
  readonly motif: string;
  readonly lamp: string;
  /** 窓の外。空の色と、景色。 */
  readonly sky: readonly [string, string];
  readonly view: string;
  /** 棚に置く物。足もとが原点。パンと交互に並べる。 */
  readonly goods: readonly [string, string] | null;
  /** 屋根のひらひらの間に下げる飾り。上の端が原点。 */
  readonly charms: readonly [string, string] | null;
  readonly weather: WeatherKind | null;
  /** 飾りや空から降る物の、画面全体にうすくかかる色。準備の画面などの下地にも使う。 */
  readonly haze: string;
}

const edge = (width = 7, color = INK): string => `stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
const at = (x: number, y: number, body: string, turn = 0, size = 1): string => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${body}</g>`;
const dots = (list: readonly (readonly [number, number, number])[], fill: string, extra = ''): string => `<g fill="${fill}" ${extra}>${list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;

/** 五角の星。 */
function star(r: number, fill: string, line = 5, color = INK): string {
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const d = i % 2 === 0 ? r : r * 0.5;
    return `${round(Math.cos(a) * d)} ${round(Math.sin(a) * d)}`;
  }).join('L');
  return `<path d="M${points}Z" fill="${fill}" ${line > 0 ? edge(line, color) : ''}/>`;
}

/** 桜の花。 */
function blossom(r: number, fill: string, line = 4): string {
  const petal = `<path d="M0 0C-${round(r * 0.62)} -${round(r * 0.4)} -${round(r * 0.5)} -${r} -${round(r * 0.14)} -${r}L0 -${round(r * 0.82)}L${round(r * 0.14)} -${r}C${round(r * 0.5)} -${r} ${round(r * 0.62)} -${round(r * 0.4)} 0 0Z" fill="${fill}" ${line > 0 ? edge(line, '#a14a68') : ''}/>`;
  return `${[0, 72, 144, 216, 288].map((a) => `<g transform="rotate(${a})">${petal}</g>`).join('')}<circle r="${round(r * 0.18)}" fill="#ffe27c"/>`;
}

/** 三日月。 */
const crescent = (r: number, fill: string, line = 5): string => {
  const [tip, outer, inner, bend] = [r * 0.42, r * -1.35, r * -0.3, r * 0.6].map(round) as [number, number, number, number];
  return `<path d="M${tip} ${-r}C${outer} ${round(r * -1.15)} ${outer} ${round(r * 1.15)} ${tip} ${r}C${inner} ${bend} ${inner} ${-bend} ${tip} ${-r}Z" fill="${fill}" ${line > 0 ? edge(line) : ''}/>`;
};

/** こうもり。 */
const bat = (fill: string, line = 0): string => `<path d="M0 -8L5 -15L8 -6C20 -16 34 -14 44 -4C34 -4 30 2 28 10C22 4 16 4 12 12C8 6 -8 6 -12 12C-16 4 -22 4 -28 10C-30 2 -34 -4 -44 -4C-34 -14 -20 -16 -8 -6L-5 -15Z" fill="${fill}" ${line > 0 ? edge(line) : ''}/>`;

/** かぼちゃのランタン。 */
const lantern = (line = 7): string => `<path d="M-6 -78C-8 -92 -2 -100 10 -102L14 -92C6 -90 6 -84 8 -78Z" fill="#6f9b45" ${edge(line)}/><g fill="#ff9a3d" ${edge(line)}><ellipse cx="-34" cy="-40" rx="26" ry="38"/><ellipse cx="34" cy="-40" rx="26" ry="38"/><ellipse cx="0" cy="-40" rx="32" ry="42"/></g><path d="M-24 -60Q-30 -40 -24 -20" fill="none" stroke="#ffc27a" stroke-width="6" stroke-linecap="round"/><g fill="#ffe86b" ${edge(line * 0.6)}><path d="M-32 -42L-20 -58L-8 -42Z"/><path d="M32 -42L20 -58L8 -42Z"/><path d="M-34 -30Q0 -18 34 -30Q26 -4 0 -4Q-26 -4 -34 -30Z"/></g>`;

/** 雪をかぶった家。窓に明かりがともる。 */
const snowHouse = (roof: string): string => `<path d="M-30 0V-40L0 -66L30 -40V0Z" fill="#fff1d6" ${edge(5)}/><path d="M-40 -36L0 -74L40 -36" fill="none" ${edge(18)}/><path d="M-40 -36L0 -74L40 -36" fill="none" stroke="${roof}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M-42 -42Q-24 -62 0 -82Q24 -62 42 -42Q26 -46 20 -54Q8 -52 0 -66Q-8 -52 -20 -54Q-26 -46 -42 -42Z" fill="#fff" ${edge(4)}/><rect x="-11" y="-32" width="22" height="20" rx="3" fill="#ffd95c" ${edge(4)}/><path d="M0 -32V-12M-11 -22H11" stroke="${INK}" stroke-width="3"/>`;

/** クリスマスツリー。 */
const xmasTree = (line = 6): string => `<path d="M-10 0V-22H10V0Z" fill="#a9682f" ${edge(line)}/><g fill="#58b06e" ${edge(line)}><path d="M-54 -18Q-30 -34 -22 -56H22Q30 -34 54 -18Q0 -6 -54 -18Z"/><path d="M-44 -50Q-24 -64 -16 -86H16Q24 -64 44 -50Q0 -38 -44 -50Z"/><path d="M-32 -80Q-14 -96 0 -126Q14 -96 32 -80Q0 -70 -32 -80Z"/></g><path d="M-42 -20Q-6 -26 26 -46M-30 -52Q-4 -58 18 -76" fill="none" stroke="#fff3b0" stroke-width="4" stroke-dasharray="1 9" stroke-linecap="round"/>${dots([[-26, -28, 6.5], [30, -58, 6]], '#ff5f73', edge(3))}${dots([[14, -28, 6.5], [-12, -90, 5.5]], '#ffd13d', edge(3))}${dots([[-18, -60, 6]], '#7fc4f5', edge(3))}${at(0, -128, star(17, '#ffd13d', 5))}`;

/** すべての模様。 */
export const LOOKS: Readonly<Record<ThemeId, Look>> = {
  asa: {
    wall: [0xffe9c6, 0xffdfae],
    counter: [0xf6c98d, 0xe3a663, 0xb87a3c],
    roof: [['#ff7f86', '#e85c68'], ['#fffaf0', '#f3e2c8']],
    cloth: ['#d9eef8', '#a9d5ea', '#3f7694'],
    motif: '',
    lamp: '#ff9c8a',
    sky: ['#8fd4f5', '#e8f8ff'],
    view: `<circle cx="78" cy="-78" r="34" fill="#fff3b0"/><g fill="#fff" opacity="0.92"><ellipse cx="-70" cy="-58" rx="46" ry="16"/><ellipse cx="-48" cy="-72" rx="24" ry="18"/><ellipse cx="40" cy="-14" rx="40" ry="13"/></g><path d="M-160 96Q-90 40 -10 84T160 70V160H-160Z" fill="#a9dc84"/><g ${edge(5)}><path d="M-104 100V58L-76 34L-48 58V100Z" fill="#fff1d6"/><path d="M-112 60L-76 28L-40 60Z" fill="#ff8f8f"/><path d="M44 104V66L68 46L92 66V104Z" fill="#fff1d6"/><path d="M36 68L68 40L100 68Z" fill="#7fc4e8"/></g>`,
    goods: null,
    charms: null,
    weather: null,
    haze: 'rgb(255 241 214 / 72%)',
  },
  sakura: {
    wall: [0xfff0f2, 0xffdbe5],
    counter: [0xf7d8b8, 0xdfae80, 0xb98256],
    roof: [['#ff9fbd', '#e87fa1'], ['#fffafb', '#f7dfe6']],
    cloth: ['#e6edfc', '#c2d1f3', '#5f72b0'],
    motif: `${at(24, 26, '<path d="M0 -8C-8 -4 -7 7 0 9C7 7 8 -4 0 -8Z" fill="#ffb3cb"/>', 30)}${at(66, 62, '<path d="M0 -7C-7 -4 -6 6 0 8C6 6 7 -4 0 -7Z" fill="#ffc6d8"/>', -40)}`,
    lamp: '#ffa9c4',
    sky: ['#a6dcf6', '#fff0f5'],
    // 富士山と、満開の桜
    view: `<g ${edge(5)}><path d="M-112 104L-26 -42Q0 -58 26 -42L112 104Z" fill="#8fb6e0"/><path d="M-50 0L-26 -42Q0 -58 26 -42L50 0L32 -10L16 8L-2 -8L-22 10L-34 -8Z" fill="#fff"/></g><path d="M-160 104Q-60 76 20 98T160 90V160H-160Z" fill="#b7e08e"/><g ${edge(5)}><path d="M-112 130L-106 60H-94L-88 130Z" fill="#9a6a4c"/><path d="M92 134L98 70H110L116 134Z" fill="#9a6a4c"/></g>${dots([[-126, 44, 30], [-78, 46, 28], [-100, 14, 32], [84, 56, 28], [128, 54, 30], [106, 26, 30]], '#ffb7cf', edge(5, '#a14a68'))}${dots([[-126, 44, 27], [-78, 46, 25], [-100, 14, 29], [84, 56, 25], [128, 54, 27], [106, 26, 27]], '#ffb7cf')}${dots([[-108, 6, 13], [-82, 36, 11], [98, 18, 12], [122, 44, 11]], '#ffd9e5')}`,
    goods: [
      // 三色だんご
      `<path d="M-58 0C-54 -14 54 -14 58 0Z" fill="#fffaf2" ${edge()}/>${[-24, 24].map((x) => `<path d="M${x} -10V-122" stroke="#c98a48" stroke-width="7" stroke-linecap="round"/><g ${edge(6)}><circle cx="${x}" cy="-30" r="19" fill="#b4dd8c"/><circle cx="${x}" cy="-62" r="19" fill="#fffdf5"/><circle cx="${x}" cy="-94" r="19" fill="#ffb7cb"/></g>`).join('')}`,
      // 桜のえだを生けた花びん
      `<path d="M-6 -50Q-20 -90 -44 -112M0 -54Q14 -96 40 -120M-2 -60Q-4 -100 4 -132" fill="none" stroke="#8a5a40" stroke-width="7" stroke-linecap="round"/><path d="M-22 -58H22C16 -48 34 -34 30 -14C28 -2 16 0 0 0C-16 0 -28 -2 -30 -14C-34 -34 -16 -48 -22 -58Z" fill="#9cc9f0" ${edge()}/><path d="M-26 -22Q0 -12 26 -22" fill="none" stroke="#fff" stroke-width="6"/>${at(-44, -112, blossom(20, '#ffb7cf'))}${at(40, -120, blossom(20, '#ffd3e0'))}${at(4, -136, blossom(18, '#ffb7cf'))}${at(-18, -86, blossom(16, '#ffd3e0'))}${at(22, -90, blossom(17, '#ffb7cf'))}`,
    ],
    charms: [at(0, 20, blossom(22, '#ffb0ca')), at(0, 17, blossom(17, '#fff0f5'))],
    weather: 'petal',
    haze: 'rgb(255 244 244 / 76%)',
  },
  umi: {
    wall: [0xe4f7fb, 0xc9edf6],
    counter: [0xfff0cc, 0xe8cd98, 0xc29f63],
    roof: [['#56b8ea', '#3a97cc'], ['#fffdf6', '#dcebee']],
    cloth: ['#cdf1ee', '#97dcd8', '#25797e'],
    motif: `${at(22, 24, star(9, '#fff', 0), 16)}<path d="M52 66q6 -8 12 0t12 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.9"/>`,
    lamp: '#ffd36b',
    sky: ['#63c4f2', '#dcf6ff'],
    // 入道雲と、沖のヨット
    view: `<circle cx="86" cy="-96" r="30" fill="#fff3a0"/><g fill="#fff">${dots([[-104, 6, 34], [-66, -14, 36], [-28, 8, 28], [-92, -30, 28]], '#fff')}<path d="M-160 12H20V34H-160Z"/></g><path d="M-160 30H160V160H-160Z" fill="#4dbde2"/><path d="M-130 58q12 -9 24 0t24 0M20 76q12 -9 24 0t24 0M-60 88q10 -8 20 0t20 0" fill="none" stroke="#d9f6ff" stroke-width="6" stroke-linecap="round"/><g ${edge(5)}><path d="M48 -30V30H18Q20 -4 48 -30Z" fill="#fff"/><path d="M56 -18V30H82Q78 2 56 -18Z" fill="#ff8f8f"/><path d="M8 36H92Q86 56 70 56H28Q14 56 8 36Z" fill="#fff1d6"/></g><path d="M-160 116Q-50 88 50 118T160 108V160H-160Z" fill="#ffe9b8"/><g ${edge(5)}><path d="M-126 150Q-128 80 -108 24L-94 28Q-108 84 -102 150Z" fill="#c08a58"/><g fill="#6fc46a"><path d="M-100 26Q-128 -10 -160 2Q-140 12 -128 30Z"/><path d="M-100 24Q-112 -28 -82 -44Q-86 -20 -88 24Z"/><path d="M-100 26Q-70 -12 -36 6Q-58 14 -76 34Z"/><path d="M-102 28Q-66 24 -52 54Q-78 44 -96 40Z"/></g></g>`,
    goods: [
      // まるごとのスイカと、ひときれ
      `<circle cx="-16" cy="-46" r="46" fill="#67bf62" ${edge()}/><path d="M-44 -80Q-30 -46 -44 -12M-16 -92Q-4 -46 -16 0M12 -80Q24 -46 12 -12" fill="none" stroke="#2f7d45" stroke-width="9" stroke-linecap="round"/><path d="M6 -2A50 50 0 0 1 76 -56Z" transform="translate(4 0)" fill="#ff6b77" ${edge()}/><path d="M14 -8L72 -52" stroke="#eaf7c9" stroke-width="7"/><g fill="#4b2a1a"><circle cx="36" cy="-38" r="3.500"/><circle cx="28" cy="-24" r="3.500"/><circle cx="52" cy="-50" r="3.500"/></g>`,
      // うきわ
      `<circle cy="-52" r="37" fill="none" ${edge(38)}/><circle cy="-52" r="37" fill="none" stroke="#fffaf0" stroke-width="25"/><circle cy="-52" r="37" fill="none" stroke="#ff7f86" stroke-width="25" stroke-dasharray="29.060 29.060"/><path d="M-30 -80Q-18 -92 -2 -92" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.8"/>`,
    ],
    charms: [
      at(0, 22, `<g transform="rotate(8)">${star(23, '#ffa65c', 5)}</g>${dots([[-4, -4, 2.2], [5, 3, 2.2], [0, 10, 2]], '#fff1d6')}`),
      at(0, 18, `<path d="M0 -14C-22 -16 -26 6 -14 16Q0 22 14 16C26 6 22 -16 0 -14Z" fill="#ffc0d0" ${edge(5)}/><path d="M0 -10V16M-10 -8L-7 15M10 -8L7 15" stroke="#e88aa4" stroke-width="3.500" stroke-linecap="round"/>`),
    ],
    weather: 'bubble',
    haze: 'rgb(238 250 252 / 76%)',
  },
  hallo: {
    wall: [0xeadcf4, 0xdac4ec],
    counter: [0xe6b583, 0xbd7f52, 0x8f5936],
    roof: [['#ff9f4a', '#de7d28'], ['#9474cb', '#7555ad']],
    cloth: ['#ddd3f4', '#b9a8e6', '#56428c'],
    motif: `${at(26, 26, bat('#8f78cc'), -10, 0.42)}${at(66, 64, star(7, '#ffd98a', 0), 10)}`,
    lamp: '#a987dc',
    sky: ['#4f4192', '#d79ad0'],
    // 大きな月と、おばけのお城
    view: `<circle cx="52" cy="-70" r="46" fill="#ffeaa0"/>${dots([[36, -84, 7], [66, -58, 9], [58, -92, 5]], '#f5d678')}${dots([[-110, -96, 3.5], [-70, -120, 3], [-126, -40, 3], [-20, -110, 3.5], [120, -10, 3]], '#fff3c0')}<path d="M-160 112Q-70 60 10 96T160 84V160H-160Z" fill="#5a478f"/><path d="M-104 104V30L-88 8L-72 30V56H-58V-6L-38 -38L-18 -6V56H-2V34L14 12L30 34V104Z" fill="#3d3170" ${edge(5, '#2b2152')}/><g fill="#ffd95c"><path d="M-46 24V8Q-38 -2 -30 8V24Z"/><rect x="-94" y="42" width="12" height="15" rx="3"/><rect x="8" y="46" width="12" height="15" rx="3"/><path d="M-50 104V80Q-38 66 -26 80V104Z"/></g>${at(-92, -66, bat('#3d3170'), -12, 0.9)}${at(104, -8, bat('#3d3170'), 14, 0.62)}`,
    goods: [
      lantern(),
      // おばけ
      `<path d="M-42 0V-62C-42 -112 42 -112 42 -62V0L28 -13L14 0L0 -13L-14 0L-28 -13Z" fill="#fffdfa" ${edge()}/><g transform="translate(0 -62) scale(0.86)">${eyes(17, 0, { rx: 9, ry: 13 })}${mouth(20, 'open')}</g><ellipse cx="-28" cy="-44" rx="9" ry="6" fill="#ffb3c4"/><ellipse cx="28" cy="-44" rx="9" ry="6" fill="#ffb3c4"/>`,
    ],
    charms: [at(0, 18, bat('#6a4ca6', 4), 0, 0.78), at(0, 40, lantern(9), 0, 0.42)],
    weather: 'leaf',
    haze: 'rgb(247 238 250 / 76%)',
  },
  xmas: {
    wall: [0xfaf1e2, 0xeaecd2],
    counter: [0xeeba80, 0xcf9053, 0x9c6331],
    roof: [['#f25c68', '#d13f4e'], ['#5fb67a', '#43955d']],
    cloth: ['#d8f0ee', '#abdad6', '#2f7874'],
    motif: `${at(24, 24, '<path d="M0 -10V10M-8.700 -5L8.700 5M-8.700 5L8.700 -5" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/>')}${dots([[66, 62, 4.5], [70, 22, 3], [20, 68, 3]], '#fff')}`,
    lamp: '#f0626d',
    sky: ['#39569a', '#a9cdf0'],
    // 雪の町と、大きなツリー
    view: `${dots([[-116, -84, 5], [-74, -118, 4], [-30, -70, 5], [24, -124, 4], [70, -84, 5], [118, -112, 4], [128, -44, 5], [-134, -24, 4], [-60, -24, 4], [88, -22, 4]], '#fff')}<path d="M-160 86Q-80 48 0 78T160 64V160H-160Z" fill="#e4f1ff"/>${at(-94, 104, snowHouse('#ff8f8f'), 0, 0.92)}${at(100, 108, snowHouse('#7fc4e8'), 0, 0.92)}${at(6, 118, xmasTree(6), 0, 1.16)}<path d="M-160 122Q-60 104 40 124T160 114V160H-160Z" fill="#fff"/>`,
    goods: [
      xmasTree(),
      // プレゼントの山
      `<g ${edge()}><rect x="-58" y="-58" width="70" height="58" rx="6" fill="#ff7f86"/><rect x="0" y="-44" width="58" height="44" rx="6" fill="#7fc4f5"/><rect x="-44" y="-102" width="52" height="44" rx="6" fill="#8fd48a"/></g><path d="M-23 -58V0M29 -44V0M-18 -102V-58" stroke="#fff3c0" stroke-width="10"/><g fill="#fff3c0" ${edge(5)}><path d="M-18 -104C-34 -126 -50 -110 -18 -104C14 -110 -2 -126 -18 -104Z"/><path d="M30 -46C16 -66 2 -52 30 -46C58 -52 44 -66 30 -46Z"/></g>`,
    ],
    charms: [
      // 金のベル
      at(0, 4, `<path d="M-15 22C-12 14 -13 0 0 -2C13 0 12 14 15 22Z" fill="#ffd13d" ${edge(5)}/><circle cy="25" r="4.500" fill="#e79a2c" ${edge(3.5)}/><path d="M0 -1C-16 -14 -22 2 0 1C22 2 16 -14 0 -1Z" fill="#5fb67a" ${edge(4)}/><circle r="4" fill="#ff5f73"/>`),
      // 色つきの電球
      at(0, 0, `<path d="M-5 0H5V8H-5Z" fill="#8a7a6c" ${edge(3.5)}/><path d="M0 6C-15 10 -13 30 0 36C13 30 15 10 0 6Z" fill="#7fc4f5" ${edge(4.5)}/><path d="M-5 14Q-8 20 -5 26" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/>`),
    ],
    weather: 'snow',
    haze: 'rgb(255 247 234 / 76%)',
  },
  hoshi: {
    wall: [0x565d9e, 0x626aae],
    counter: [0xc2915f, 0x94683f, 0x6d4726],
    roof: [['#6d77cf', '#525bab'], ['#fff5d6', '#e8d6a8']],
    cloth: ['#626bb0', '#7079c0', '#262b5e'],
    motif: `${at(24, 24, star(8, '#ffe48a', 0), 12)}${dots([[66, 60, 3.5], [64, 20, 2.5], [22, 66, 2.5]], '#cfd6ff')}`,
    lamp: '#ffd36b',
    sky: ['#1d2257', '#6a74c4'],
    // 三日月と流れ星、明かりのともる丘の家
    view: `${dots([[-116, -70, 4], [-84, -120, 3.5], [-40, -92, 3], [0, -130, 4], [-124, -14, 3], [-66, -44, 3.5], [30, -60, 3], [118, -112, 3.5], [128, -30, 3], [-20, -20, 3], [66, -8, 3.5]], '#fff6cf')}${at(76, -72, crescent(36, '#ffe28a', 5), -18)}<path d="M-96 -22L-24 -58" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.55"/>${at(-20, -60, star(12, '#fff3b0', 0), 20)}<path d="M-160 80Q-80 30 0 66T160 48V160H-160Z" fill="#3c448c"/><path d="M-160 116Q-50 76 60 112T160 98V160H-160Z" fill="#2d346f"/><g ${edge(5, '#1f2450')}><path d="M-70 104V72L-46 52L-22 72V104Z" fill="#c9b8a2"/><path d="M-80 74L-46 44L-12 74Z" fill="#8f6bb8"/><rect x="-55" y="78" width="18" height="16" rx="3" fill="#ffe07a"/></g>`,
    goods: [
      // 月のランプ
      `<ellipse cy="-6" rx="40" ry="10" fill="#c98a48" ${edge()}/><path d="M0 -10V-30" ${edge(14)}/><path d="M0 -10V-30" stroke="#e8b271" stroke-width="6"/><circle cy="-76" r="62" fill="#ffe89a" opacity="0.28"/>${at(-4, -78, crescent(44, '#ffe07a', 7), -20)}${at(26, -84, star(13, '#fff6cf', 4))}`,
      // ランタンのろうそく
      `<path d="M-18 -112Q0 -140 18 -112" fill="none" ${edge(8)}/><path d="M-36 -92L0 -116L36 -92Z" fill="#8f9ae0" ${edge()}/><rect x="-32" y="-92" width="64" height="82" rx="6" fill="#ffeaa6" ${edge()}/><circle cy="-52" r="24" fill="#ffc94f" opacity="0.7"/><path d="M0 -74C-14 -56 -10 -44 0 -42C10 -44 14 -56 0 -74Z" fill="#ff8a3d" ${edge(4)}/><rect x="-10" y="-42" width="20" height="30" rx="4" fill="#fffaf0" ${edge(5)}/><rect x="-40" y="-14" width="80" height="14" rx="6" fill="#8f9ae0" ${edge()}/>`,
    ],
    charms: [at(0, 22, star(22, '#ffe07a', 5), 8), at(2, 20, crescent(18, '#dfe4ff', 5), -16)],
    weather: 'spark',
    haze: 'rgb(240 238 255 / 82%)',
  },
};
