/** 6 つめの世界「おばけの たけやぶ」の見た目。三日月と竹林、笑うちょうちん。 */
import { createRandom, range } from '../../core/random';
import type { Random } from '../../core/random';
import { radial, round, uid } from '../svg';
import type { Art } from '../svg';
import type { WorldLook } from './look';
import { blades, cloud, hill, hillHeight, scatter, UNIT, W } from './parts';

/** おばけの竹やぶの見た目。 */
export const BAMBOO: WorldLook = {
  sky: [[0, '#14213f'], [0.4, '#214a5e'], [0.75, '#3f7f78'], [1, '#9cc4a0']],
  stars: 46,
  celestial: crescent,
  cloud: (variant) => cloud('#4d6f86', '#3a586f', variant),
  cloudAlpha: 0.7,
  scenery: { far, middle, near },
  soil: { cap: '#5f9c74', capLight: '#93cb98', capInk: '#28524a', soil: '#54607c', soilDark: '#363f5c', pebble: '#444e6c', rock: ['#8496a6', '#758797', '#95a7b4'], rockInk: '#3c4c5e' },
  decor,
  weather: { kind: 'glow', count: 16, size: [16, 36], move: 'hover', tints: [0x9df2e4, 0x9ac7ff, 0xc6f5a4], glow: true },
};

/** 三日月。ふちに、ねむそうな顔がある。 */
function crescent(): Art {
  const id = uid('m');
  const body = `<defs>${radial(`${id}h`, [[0, '#fff4c4', 0.55], [0.45, '#e8ffd9', 0.2], [1, '#e8ffd9', 0]])}${radial(`${id}m`, [[0, '#fffbe0'], [1, '#ffe59a']])}</defs><circle r="250" fill="url(#${id}h)"/><path d="M34 -98A104 104 0 1 0 98 46A84 84 0 1 1 34 -98Z" fill="url(#${id}m)"/><g fill="none" stroke="#c79a3e" stroke-width="7" stroke-linecap="round"><path d="M-74 -6q9 8 18 0"/><path d="M-66 28q10 8 20 2"/></g><ellipse cx="-78" cy="18" rx="11" ry="7" fill="#ffb59a" opacity="0.7"/>`;
  return { body, box: { x: -250, y: -250, w: 500, h: 500 }, unit: UNIT };
}

/** 竹の色。 */
interface Culm {
  readonly skin: string;
  readonly node: string;
  /** 葉のひと房の、絵の名前。同じ形をたくさん使うので、1 回だけ描いて使い回す。 */
  readonly spray: string;
  /** 光の当たっている所。遠くの竹にはない。 */
  readonly light?: string;
}

/** 節から垂れる、細長い葉のひと房。名前をつけて、使い回せるようにする。 */
function sprayOf(id: string, leaf: string, stem: string): string {
  const leaves = [[18, -6, 74], [27, -6, 48], [33, -4, 22], [12, -5, 104]].map(([x, y, a]) => `<path d="M0 0Q18 -7 42 0Q18 7 0 0Z" transform="translate(${x} ${y}) rotate(${a})" fill="${leaf}"/>`).join('');
  return `<defs><g id="${id}"><path d="M0 0Q18 -10 34 -4" fill="none" stroke="${stem}" stroke-width="3"/>${leaves}</g></defs>`;
}

/** 節のある竹 1 本。先は細くしなって、節から細い葉が垂れる。 */
function bamboo(x: number, bottom: number, height: number, width: number, random: Random, { skin, node, spray: sprayId, light }: Culm): string {
  const lean = range(random, 14, 46) * (random() < 0.5 ? -1 : 1);
  // t は根元が 0、先が 1。先へ行くほど大きくしなる
  const at = (t: number): readonly [number, number, number] => [x + lean * t ** 2.4, bottom - height * t, width * (1 - t * 0.72)];
  const steps = Array.from({ length: 13 }, (_, i) => at(i / 12));
  const side = (sign: -1 | 1): string[] => steps.map(([px, py, w]) => `${round(px + (sign * w) / 2)} ${round(py)}`);
  const count = Math.max(3, Math.round(height / 70));
  const joints = Array.from({ length: count }, (_, i) => at((i + 0.7) / count));
  const rings = joints.map(([px, py, w]) => `M${round(px - w / 2)} ${round(py)}h${round(w)}`).join('');
  const spray = (px: number, py: number, flip: number, s: number): string => `<use href="#${sprayId}" transform="translate(${round(px)} ${round(py)}) scale(${round(flip * s)} ${round(s)})"/>`;
  const leaves = joints.slice(Math.floor(count * 0.42)).map(([px, py], i) => spray(px, py, i % 2 ? -1 : 1, range(random, 0.9, 1.3)) + spray(px, py + 16, i % 2 ? 1 : -1, range(random, 0.7, 1.05))).join('');
  const [tx, ty] = at(1);
  return `<path d="M${side(-1).join('L')}L${side(1).reverse().join('L')}Z" fill="${skin}"/><path d="${rings}" stroke="${node}" stroke-width="5"/>${light ? `<path d="M${steps.slice(0, 11).map(([px, py, w]) => `${round(px - w * 0.2)} ${round(py)}`).join('L')}" fill="none" stroke="${light}" stroke-width="${round(width * 0.16)}" opacity="0.7"/>` : ''}${leaves}${spray(tx, ty + 6, lean < 0 ? -1 : 1, 1.15)}`;
}

function far(): string {
  const random = createRandom(83);
  const spray = uid('s');
  const stalks = scatter(30, random, (x, r) => bamboo(x, 30, range(r, 420, 590), range(r, 15, 23), r, { skin: '#2f6470', node: '#27545f', spray }));
  return `${sprayOf(spray, '#386f77', '#27545f')}${stalks}${hill(104, [[24, 3, 0.4], [11, 7, 1.8]], '#2a5a62')}`;
}

/** おばけの出そうな、古いお寺。 */
function temple(x: number, y: number): string {
  return `<g transform="translate(${x} ${round(y)})"><rect x="-108" y="-74" width="216" height="80" fill="#3d3a5c"/><g fill="#ffd98a" opacity="0.95"><path d="M-86 -58h38v44h-38zM48 -58h38v44h-38z"/></g><g stroke="#2c2947" stroke-width="5"><path d="M-67 -58v44M-86 -36h38M67 -58v44M48 -36h38"/></g><rect x="-30" y="-60" width="60" height="66" fill="#23203c"/><g fill="#ffe9a8"><ellipse cx="-11" cy="-34" rx="6" ry="8"/><ellipse cx="12" cy="-34" rx="6" ry="8"/></g><path d="M-158 -62Q-112 -84 -92 -118H92Q112 -84 158 -62Q80 -78 0 -78T-158 -62Z" fill="#514b78"/><path d="M-92 -118Q0 -150 92 -118Z" fill="#615a8c"/><path d="M-126 -76Q-90 -98 -78 -118M-52 -80Q-40 -100 -34 -124M0 -78V-132M52 -80Q40 -100 34 -124M126 -76Q90 -98 78 -118" fill="none" stroke="#3a3560" stroke-width="5"/><path d="M-116 -64l-9 24 8 -4 3 18 7 -26z" fill="#fff" opacity="0.65"/></g>`;
}

function middle(): string {
  const waves = [[28, 2, 0.4], [14, 5, 1.2]] as const;
  const random = createRandom(89);
  const at = (x: number): number => -hillHeight(x, 138, waves);
  const spray = uid('s');
  const stalks = scatter(18, random, (x, r) => (Math.abs(x - 1180) < 200 ? '' : bamboo(x, at(x) + 30, range(r, 240, 315), range(r, 22, 31), r, { skin: '#4d9a72', node: '#3a7d5c', spray, light: '#8fd49a' })));
  return `${sprayOf(spray, '#5fb583', '#3a7d5c')}${stalks}${temple(1180, at(1180) + 14)}${hill(138, waves, '#3a7663')}`;
}

/** 舌を出して笑う、ちょうちんおばけ。 */
function lantern(x: number, y: number): string {
  const id = uid('l');
  return `<g transform="translate(${x} ${round(y)})"><defs>${radial(id, [[0, '#ffd98a', 0.6], [1, '#ffcf70', 0]])}</defs><circle cx="38" cy="-62" r="92" fill="url(#${id})"/><path d="M0 8V-104Q0 -112 10 -112H40" fill="none" stroke="#2b3f4a" stroke-width="8" stroke-linecap="round"/><path d="M38 -112v14" stroke="#2b3f4a" stroke-width="4"/>
<path d="M12 -76Q12 -96 38 -96T64 -76V-46Q62 -24 38 -24T12 -46Z" fill="#ffb95e"/><path d="M12 -76Q12 -96 38 -96T64 -76V-72H12Z" fill="#ffd38a"/><path d="M12 -66Q38 -60 64 -66M14 -36Q38 -30 62 -36" fill="none" stroke="#e08f3c" stroke-width="3"/><g fill="#3b2a24"><circle cx="28" cy="-66" r="5.500"/><circle cx="48" cy="-66" r="5.500"/></g><g fill="#fff"><circle cx="26" cy="-68" r="2"/><circle cx="46" cy="-68" r="2"/></g>
<path d="M18 -54H58Q56 -40 38 -40T18 -54Z" fill="#7d2f33"/><path d="M34 -46Q34 -14 44 -12Q56 -12 52 -46Z" fill="#ff7f8f" stroke="#c94f63" stroke-width="3"/><rect x="25" y="-101" width="26" height="8" rx="3" fill="#2b3f4a"/><rect x="28" y="-26" width="20" height="6" rx="3" fill="#2b3f4a"/><path d="M34 -46Q34 -14 44 -12Q56 -12 52 -46Z" fill="#ff7f8f"/></g>`;
}

function near(): string {
  const waves = [[19, 2, 2.6], [11, 6, 0.3]] as const;
  const random = createRandom(97);
  const at = (x: number): number => -hillHeight(x, 58, waves);
  const lamps = [300, 1010, 1540, 2180];
  const shoots = scatter(16, random, (x, r) => {
    if (lamps.some((l) => Math.abs(l - x) < 70)) return '';
    const h = range(r, 38, 66);
    // たけのこ
    return `<g transform="translate(${x} ${round(at(x) + 12)})"><path d="M${round(-h * 0.36)} 0Q${round(-h * 0.24)} ${round(-h * 0.7)} 0 ${round(-h)}Q${round(h * 0.24)} ${round(-h * 0.7)} ${round(h * 0.36)} 0Z" fill="#6f7f5a"/><path d="M${round(-h * 0.3)} ${round(-h * 0.24)}L0 ${round(-h * 0.5)}L${round(h * 0.3)} ${round(-h * 0.24)}M${round(-h * 0.2)} ${round(-h * 0.54)}L0 ${round(-h * 0.76)}L${round(h * 0.2)} ${round(-h * 0.54)}" fill="none" stroke="#a9bd84" stroke-width="4" stroke-linejoin="round"/></g>`;
  });
  // 地面をはう、うすいもや
  const mist = `<path d="M0 -84Q200 -112 400 -86T800 -88T1200 -84T1600 -90T2000 -84T${W} -84V-50Q2200 -28 2000 -50T1600 -48T1200 -52T800 -46T400 -52T0 -50Z" fill="#dff5e8" opacity="0.16"/>`;
  return `${mist}${lamps.map((x) => lantern(x, at(x))).join('')}${hill(58, waves, '#2f6156')}${shoots}`;
}

function decor(variant: number): string {
  const grass = blades('#74b487', '#28524a', [18, 30, 24]);
  const stone = `<g stroke="#3c4c5e" stroke-width="3.500" stroke-linejoin="round"><path d="M-24 4V-34Q-24 -58 0 -58T24 -34V4Z" fill="#9fb0bd"/><path d="M-13 -20q3 3 7 0M6 -20q4 3 7 0M-4 -9q4 3 8 0" fill="none" stroke-linecap="round"/></g><path d="M-26 -10Q0 4 26 -10L22 8Q0 16 -22 8Z" fill="#e8606a" stroke="#8c3340" stroke-width="3" stroke-linejoin="round"/>`;
  const shoot = `<g stroke="#4a5a38" stroke-width="3" stroke-linejoin="round"><path d="M-16 4Q-10 -34 2 -52Q14 -34 18 4Z" fill="#8a9a6a"/><path d="M-12 -12L2 -26L15 -12M-7 -30L2 -40L10 -30" fill="none"/></g>`;
  const mushroom = (x: number, s: number): string => `<g transform="translate(${x} 0) scale(${s})" stroke="#2c5a78" stroke-width="3" stroke-linejoin="round"><circle cy="-26" r="26" fill="#9df2e4" opacity="0.22" stroke="none"/><path d="M-6 4Q-3 -10 -4 -20H5Q4 -10 7 4Z" fill="#e8fbff"/><path d="M-19 -18Q-17 -36 0 -37Q17 -36 19 -18Q0 -12 -19 -18Z" fill="#7fdce0"/></g>`;
  return [grass, `${mushroom(-14, 1)}${mushroom(12, 0.72)}${grass}`, shoot + `<g transform="translate(26 0)">${grass}</g>`, stone][variant % 4]!;
}
