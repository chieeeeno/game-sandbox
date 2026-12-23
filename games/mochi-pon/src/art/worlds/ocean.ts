/** 7 つめの世界「りゅうぐうの うみ」の見た目。さしこむ光と、さんごの森と、竜宮城。 */
import { createRandom, range } from '../../core/random';
import { linear, round, uid } from '../svg';
import type { Art } from '../svg';
import type { WorldLook } from './look';
import { hill, hillHeight, scatter, UNIT, W } from './parts';

/** 竜宮の海の見た目。 */
export const OCEAN: WorldLook = {
  sky: [[0, '#4fc6e8'], [0.35, '#2a9bd4'], [0.75, '#2670b8'], [1, '#4b8fd0']],
  stars: 0,
  celestial: sunbeams,
  cloud: school,
  cloudAlpha: 0.9,
  scenery: { far, middle, near },
  soil: { cap: '#ffe6b8', capLight: '#fff6db', capInk: '#c08f5c', soil: '#dcb68e', soilDark: '#8f86b4', pebble: '#c3a08a', rock: ['#9fa8dc', '#8d96cf', '#b1baea'], rockInk: '#525a9c' },
  decor,
  weather: { kind: 'bubble', count: 22, size: [8, 30], move: 'rise' },
};

/** 水面からさしこむ光のすじ。 */
function sunbeams(): Art {
  const id = uid('m');
  const beam = (x: number, w: number, lean: number, o: number): string => `<path d="M${x} -250h${w}l${lean + w * 0.7} 500h${-w * 2.2}Z" fill="url(#${id})" opacity="${o}"/>`;
  return { body: `<defs>${linear(id, [[0, '#ffffff', 0.75], [0.55, '#d9f8ff', 0.28], [1, '#d9f8ff', 0]])}</defs>${beam(-150, 46, -120, 0.7)}${beam(-60, 74, -80, 0.85)}${beam(60, 40, -40, 0.65)}${beam(140, 58, 0, 0.6)}`, box: { x: -350, y: -250, w: 700, h: 500 }, unit: UNIT };
}

/** 空の雲の代わりに、魚の群れが泳いでいく。 */
function school(variant: number): Art {
  const fish = (x: number, y: number, s: number, base: string, light: string): string => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-34 0L-60 -18Q-54 0 -60 18Z" fill="${base}"/><path d="M-6 -20Q6 -36 20 -30Q16 -20 14 -14Z" fill="${base}"/><path d="M-40 0C-24 -28 24 -30 42 0C24 28 -24 28 -40 0Z" fill="${light}"/><path d="M-40 0C-24 -28 24 -30 42 0Q2 -12 -40 0Z" fill="${base}"/><circle cx="24" cy="-5" r="5" fill="#fff"/><circle cx="25" cy="-5" r="3" fill="#2b3a55"/></g>`;
  const [base, light] = ([['#ff9f6e', '#ffe0b8'], ['#ffd45e', '#fff3c0'], ['#8fd0ff', '#e3f5ff']] as const)[variant % 3]!;
  const places = [[[-80, -20, 0.8], [-14, -52, 0.7], [6, 6, 0.95], [78, -28, 0.8]], [[-46, 0, 1.1], [54, -34, 0.9]], [[-110, 0, 0.6], [-60, -30, 0.7], [-16, 4, 0.62], [36, -34, 0.72], [76, 0, 0.62], [116, -26, 0.6]]][variant % 3]!;
  return { body: places.map(([x, y, s]) => fish(x!, y!, s!, base, light)).join(''), box: { x: -170, y: -120, w: 340, h: 170 }, unit: UNIT };
}

/** 反り返った屋根の楼閣。 */
function palace(x: number, y: number, s: number): string {
  const storey = (i: number): string => {
    const w = 120 - i * 26;
    const top = -i * 78;
    const pillars = [-0.8, -0.36, 0.36, 0.8].map((k) => `<rect x="${round(k * w * 0.86 - 5)}" y="${top - 48}" width="10" height="50" fill="#e8685c"/>`).join('');
    return `<rect x="${-w * 0.86}" y="${top - 48}" width="${w * 1.72}" height="50" fill="#fff0dc"/>${pillars}<g fill="#ffd98a"><rect x="${-w * 0.2}" y="${top - 38}" width="${w * 0.4}" height="40" rx="${w * 0.2}"/></g><path d="M${-w - 40} ${top - 42}Q${-w * 0.8} ${top - 52} ${-w * 0.62} ${top - 84}H${w * 0.62}Q${w * 0.8} ${top - 52} ${w + 40} ${top - 42}Q${w} ${top - 40} ${w * 0.9} ${top - 46}H${-w * 0.9}Q${-w} ${top - 40} ${-w - 40} ${top - 42}Z" fill="#37a79c"/><path d="M${-w - 30} ${top - 43}Q${-w * 0.8} ${top - 54} ${-w * 0.62} ${top - 84}H${w * 0.62}Q${w * 0.8} ${top - 54} ${w + 30} ${top - 43}" fill="none" stroke="#8fe6d2" stroke-width="5"/>`;
  };
  return `<g transform="translate(${x} ${round(y)}) scale(${s})"><rect x="-150" y="0" width="300" height="16" fill="#d9c7e8"/>${[0, 1, 2].map(storey).join('')}<path d="M0 -240V-276" stroke="#ffd45e" stroke-width="7"/><circle cy="-282" r="11" fill="#ffb3cf"/><circle cx="-3" cy="-285" r="3.500" fill="#fff"/></g>`;
}

function far(): string {
  const random = createRandom(101);
  const id = uid('q');
  const rocks = scatter(7, random, (x, r) => {
    const h = range(r, 180, 360);
    const w = range(r, 120, 210);
    return `<path d="M${round(Math.max(0, x - w))} 30C${round(x - w * 0.7)} ${round(-h * 0.5)} ${round(x - w * 0.5)} ${round(-h * 0.96)} ${round(x - w * 0.1)} ${round(-h)}S${round(x + w * 0.6)} ${round(-h * 0.62)} ${round(Math.min(W, x + w))} 30Z"/>`;
  });
  return `<defs>${linear(id, [[0, '#3f8ccc'], [1, '#5fa6da']])}</defs><g fill="url(#${id})">${rocks}</g>${palace(1240, -126, 1.18)}${hill(120, [[24, 3, 1.2], [11, 8, 0.7]], '#5b9ad6')}`;
}

/** 枝さんご。 */
function coral(x: number, y: number, s: number, color: string, light: string): string {
  const branches = 'M0 6V-46M0 -10Q-26 -18 -28 -52M-14 -26Q-40 -30 -46 -58M0 -26Q22 -30 26 -64M12 -36Q40 -36 46 -62M0 -46Q-4 -66 -10 -84M0 -46Q10 -66 12 -88';
  return `<g transform="translate(${x} ${round(y)}) scale(${round(s)})" fill="none" stroke-linecap="round"><path d="${branches}" stroke="${color}" stroke-width="15"/><path d="${branches}" stroke="${light}" stroke-width="5" opacity="0.75"/></g>`;
}

/** ゆらゆらした海藻。 */
function kelp(x: number, y: number, h: number, color: string): string {
  return `<path d="M${x} ${round(y)}q-17 ${round(-h * 0.17)} 0 ${round(-h * 0.33)}t0 ${round(-h * 0.33)}t4 ${round(-h * 0.33)}" fill="none" stroke="${color}" stroke-width="13" stroke-linecap="round"/>`;
}

function middle(): string {
  const waves = [[26, 3, 0.2], [13, 5, 1.9]] as const;
  const random = createRandom(103);
  const at = (x: number): number => -hillHeight(x, 132, waves) + 10;
  const colors = [['#ff8fa8', '#ffd3dc'], ['#ffb05e', '#ffe0b0'], ['#c58cf0', '#ecd3ff'], ['#ff7f7f', '#ffc9c4']] as const;
  const reef = scatter(13, random, (x, r) => {
    const [color, light] = colors[Math.floor(r() * colors.length)]!;
    return coral(x, at(x), range(r, 0.8, 1.35), color, light);
  });
  const weeds = scatter(15, random, (x, r) => kelp(x, at(x) + 8, range(r, 110, 200), r() < 0.5 ? '#3fae8c' : '#5cc49a'));
  return `${weeds}${reef}${hill(132, waves, '#6fb3dd')}`;
}

function near(): string {
  const waves = [[17, 2, 0.6], [10, 5, 2.4]] as const;
  const random = createRandom(107);
  const at = (x: number): number => -hillHeight(x, 52, waves);
  // 宝箱と、口をあけた貝
  const chest = `<g transform="translate(560 ${round(at(560) + 6)})"><path d="M-52 0V-34H52V0Z" fill="#b5713f"/><path d="M-52 -34Q-48 -74 0 -76T52 -34Z" fill="#8f5530" transform="rotate(-16 -52 -34)"/><path d="M-46 -34Q0 -56 48 -34Z" fill="#ffe066"/><g fill="#fff6c0"><circle cx="-20" cy="-42" r="6"/><circle cx="8" cy="-46" r="6"/><circle cx="28" cy="-39" r="5"/></g><path d="M-52 -34H52M-30 -34V0M30 -34V0" stroke="#f2c14e" stroke-width="6"/><rect x="-10" y="-34" width="20" height="17" rx="4" fill="#ffd45e"/></g>`;
  const clam = (x: number): string => `<g transform="translate(${x} ${round(at(x) + 6)})"><path d="M-50 -8Q-46 -66 0 -68T50 -8Q0 -28 -50 -8Z" fill="#d9a6e8"/><path d="M-32 -20Q-30 -46 -22 -58M0 -26V-68M32 -20Q30 -46 22 -58" stroke="#b57fd0" stroke-width="5" fill="none"/><path d="M-50 -8Q0 14 50 -8Q0 -24 -50 -8Z" fill="#ffd9ee"/><circle cy="-14" r="13" fill="#fff"/><circle cx="-4" cy="-18" r="4.500" fill="#f3e4ff"/></g>`;
  const anemones = scatter(12, random, (x, r) => {
    if ([560, 1300, 2010].some((t) => Math.abs(t - x) < 100)) return '';
    const s = range(r, 0.8, 1.2);
    const color = r() < 0.5 ? '#ff9fc2' : '#8fe0c8';
    return `<g transform="translate(${x} ${round(at(x) + 10)}) scale(${round(s)})"><g stroke="${color}" stroke-width="10" stroke-linecap="round" fill="none"><path d="M-22 0Q-34 -22 -28 -40M-9 0Q-16 -28 -10 -50M7 0Q12 -28 8 -52M21 0Q34 -22 28 -42"/></g><path d="M-30 4Q0 -18 30 4Z" fill="${color}"/></g>`;
  });
  return `${hill(52, waves, '#f2d6ad')}${chest}${clam(1300)}${clam(2010)}${anemones}`;
}

function decor(variant: number): string {
  const weed = [[-14, 46], [2, 66], [16, 40]].map(([x, h]) => `<path d="M${x} 4q-8 ${-h! * 0.25} 0 ${-h! * 0.5}t0 ${-h! * 0.5}" fill="none" stroke="#2f7f66" stroke-width="11" stroke-linecap="round"/><path d="M${x} 4q-8 ${-h! * 0.25} 0 ${-h! * 0.5}t0 ${-h! * 0.5}" fill="none" stroke="#6fd3a4" stroke-width="5.500" stroke-linecap="round"/>`).join('');
  const shell = (x: number, color: string, ink: string): string => `<g transform="translate(${x} -10)" stroke="${ink}" stroke-width="2.500" stroke-linejoin="round"><path d="M-16 6C-20 -14 -8 -22 0 -22C8 -22 20 -14 16 6Q0 14 -16 6Z" fill="${color}"/><path d="M0 8V-20M-8 7L-11 -14M8 7L11 -14" fill="none"/></g>`;
  const twig = 'M0 4V-30M0 -8Q-15 -14 -17 -34M0 -16Q14 -20 17 -42M0 -30Q-3 -44 -5 -54';
  const branch = `<g fill="none" stroke-linecap="round"><path d="${twig}" stroke="#a8405a" stroke-width="14"/><path d="${twig}" stroke="#ff9aa8" stroke-width="8"/></g>`;
  const seahorse = '<g transform="translate(0 -6)" stroke="#a8642c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="M6 0C-14 4 -18 -14 -6 -24C4 -32 -2 -42 -10 -44L-28 -40L-27 -48L-12 -58C6 -66 22 -50 18 -32C15 -18 2 -16 4 -8C6 -2 14 -6 11 -12" fill="#ffc95e"/><path d="M4 -62l3 -9 5 7 7 -5 0 10" fill="#ff9f6e"/></g><circle cx="-4" cy="-53" r="3.600" fill="#43291f"/>';
  return [weed, `${shell(-12, '#ffd0e4', '#c0709a')}${shell(18, '#fff1dc', '#c79f70')}`, branch + shell(24, '#cfe6ff', '#6b8fc0'), seahorse][variant % 4]!;
}
