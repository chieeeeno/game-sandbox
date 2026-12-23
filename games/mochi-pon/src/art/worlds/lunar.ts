/** 10 番目の世界「まんまる おつきさま」の見た目。青い地球が見える、水晶とクレーターの月。 */
import { createRandom, range } from '../../core/random';
import { linear, radial, round, uid } from '../svg';
import type { Art } from '../svg';
import type { WorldLook } from './look';
import { cloud, hill, hillHeight, scatter, UNIT, W } from './parts';

/** お月さまの見た目。 */
export const LUNAR: WorldLook = {
  sky: [[0, '#0d1033'], [0.45, '#2a2766'], [0.8, '#5b4a9c'], [1, '#c98fc0']],
  stars: 120,
  celestial: earth,
  cloud: (variant) => cloud('#6f5fae', '#57498f', variant),
  cloudAlpha: 0.35,
  scenery: { far, middle, near },
  soil: { cap: '#fff0ae', capLight: '#fffbe0', capInk: '#c9a24e', soil: '#e9cf8a', soilDark: '#a98a62', pebble: '#cfb072', rock: ['#efe0b4', '#dfcc98', '#fbf0cf'], rockInk: '#a08a5a', build: 'moon' },
  decor,
  weather: { kind: 'spark', count: 34, size: [6, 17], move: 'twinkle', tints: [0xffffff, 0xfff0a0, 0xc9b8ff, 0xaee8ff], glow: true },
};

/** 青くて丸い地球。にっこり笑っている。 */
function earth(): Art {
  const id = uid('m');
  const land = '<path d="M-86 -34C-66 -76 -26 -90 4 -80C16 -66 -8 -54 -14 -40C-6 -24 -34 -18 -42 2C-60 12 -84 -2 -86 -34ZM34 -62C62 -58 88 -28 92 2C80 14 60 4 52 -12C36 -20 26 -44 34 -62ZM-34 40C-10 24 30 34 34 58C26 84 -4 96 -22 90C-40 80 -50 56 -34 40Z" fill="#8fd989"/>';
  const body = `<defs>${radial(`${id}h`, [[0, '#a8dcff', 0.7], [0.45, '#8fc4ff', 0.28], [1, '#8fc4ff', 0]])}${radial(`${id}m`, [[0, '#9fdcff'], [0.6, '#4aa3ea'], [1, '#2b6cc0']], 'cx="0.38" cy="0.32" r="0.78"')}<clipPath id="${id}c"><circle r="104"/></clipPath></defs><circle r="250" fill="url(#${id}h)"/><circle r="104" fill="url(#${id}m)"/><g clip-path="url(#${id}c)">${land}<path d="M-120 -8Q-60 -26 -8 -12T110 -20M-110 34Q-50 22 6 30T120 22" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" opacity="0.65"/></g><g fill="#24405f"><circle cx="-24" cy="4" r="7"/><circle cx="26" cy="4" r="7"/></g><path d="M-10 18q10 9 20 0" fill="none" stroke="#24405f" stroke-width="5" stroke-linecap="round"/><g fill="#ff9fb5" opacity="0.8"><ellipse cx="-42" cy="18" rx="11" ry="7"/><ellipse cx="44" cy="18" rx="11" ry="7"/></g>`;
  return { body, box: { x: -250, y: -250, w: 500, h: 500 }, unit: UNIT };
}

/** 月の都。金の屋根の楼閣。 */
function capital(x: number, y: number, s: number): string {
  const tower = (dx: number, floors: number, w: number): string => Array.from({ length: floors }, (_, i) => {
    const half = w - i * 9;
    const top = -i * 62;
    return `<rect x="${dx - half * 0.72}" y="${top - 40}" width="${half * 1.44}" height="44" fill="#fff3da"/><g fill="#c79bff"><rect x="${dx - half * 0.42}" y="${top - 30}" width="${half * 0.26}" height="22" rx="${half * 0.13}"/><rect x="${dx + half * 0.16}" y="${top - 30}" width="${half * 0.26}" height="22" rx="${half * 0.13}"/></g><path d="M${dx - half - 20} ${top - 34}Q${dx - half * 0.7} ${top - 44} ${dx - half * 0.56} ${top - 64}H${dx + half * 0.56}Q${dx + half * 0.7} ${top - 44} ${dx + half + 20} ${top - 34}Z" fill="#f2b84a"/><path d="M${dx - half - 14} ${top - 35}Q${dx - half * 0.7} ${top - 45} ${dx - half * 0.56} ${top - 64}H${dx + half * 0.56}" fill="none" stroke="#ffe9a8" stroke-width="4"/>`;
  }).join('') + `<path d="M${dx} ${-(floors - 1) * 62 - 64}v-30" stroke="#ffe9a8" stroke-width="5"/><circle cx="${dx}" cy="${-(floors - 1) * 62 - 98}" r="7" fill="#fff6c4"/>`;
  return `<g transform="translate(${x} ${round(y)}) scale(${s})" opacity="0.94">${tower(-112, 2, 44)}${tower(112, 2, 44)}${tower(0, 4, 66)}</g>`;
}

function far(): string {
  const random = createRandom(157);
  const id = uid('q');
  const ridges = scatter(7, random, (x, r) => {
    const h = range(r, 150, 290);
    const w = range(r, 170, 280);
    return `<path d="M${round(Math.max(0, x - w))} 30Q${round(x - w * 0.42)} ${round(-h * 0.5)} ${round(x - w * 0.24)} ${round(-h)}Q${x} ${round(-h + 40)} ${round(x + w * 0.24)} ${round(-h * 0.96)}Q${round(x + w * 0.42)} ${round(-h * 0.5)} ${round(Math.min(W, x + w))} 30Z"/>`;
  });
  return `<defs>${linear(id, [[0, '#8d79c4'], [1, '#b897cc']])}</defs><g fill="url(#${id})">${ridges}</g>${capital(1190, -120, 1.1)}${hill(118, [[22, 3, 0.7], [10, 8, 2.2]], '#ab8fc6')}`;
}

/** 光る水晶のむれ。 */
function crystals(x: number, y: number, s: number, light: string, base: string, dark: string): string {
  const one = (dx: number, h: number, w: number, lean: number): string => `<g transform="translate(${dx} 0) rotate(${lean})"><path d="M${-w} 6V${-h + w}L0 ${-h}L${w} ${-h + w}V6Z" fill="${base}"/><path d="M${-w} 6V${-h + w}L0 ${-h}V6Z" fill="${light}"/><path d="M${w * 0.3} 6V${-h + w * 0.8}L${w} ${-h + w}V6Z" fill="${dark}"/></g>`;
  return `<g transform="translate(${x} ${round(y)}) scale(${round(s)})">${one(-26, 66, 12, -18)}${one(26, 74, 13, 16)}${one(0, 108, 16, 0)}</g>`;
}

function middle(): string {
  const waves = [[26, 3, 0.9], [12, 5, 2.6]] as const;
  const random = createRandom(163);
  const at = (x: number): number => -hillHeight(x, 136, waves);
  const palette = [['#f1e4ff', '#c9a8ff', '#9a78e0'], ['#dff6ff', '#9fdcff', '#64aee6'], ['#ffe6f3', '#ffb3d6', '#e07fb0']] as const;
  const clusters = scatter(12, random, (x, r) => {
    if (Math.abs(x - 700) < 150 || Math.abs(x - 1720) < 150) return '';
    const [light, base, dark] = palette[Math.floor(r() * palette.length)]!;
    return crystals(x, at(x) + 12, range(r, 0.75, 1.35), light, base, dark);
  });
  // もちつきをする、月のうさぎ
  const rabbit = (dx: number, flip: number, up: boolean): string => `<g transform="translate(${dx} 0) scale(${flip} 1)"><path d="M-22 0Q-30 -40 0 -44T22 0Z" fill="#fff"/><circle cy="-60" r="21" fill="#fff"/><path d="M-10 -76Q-18 -108 -8 -112T-2 -78ZM6 -78Q8 -110 17 -108T14 -74Z" fill="#fff"/><path d="M-8 -84Q-12 -102 -8 -104M10 -84Q10 -102 14 -101" stroke="#ffb3c7" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="8" cy="-62" r="3" fill="#5b3a2e"/><ellipse cx="14" cy="-54" rx="5" ry="3" fill="#ffb3c7"/>${up ? '<g transform="translate(14 -40) rotate(-46)"><rect x="0" y="-5" width="58" height="9" rx="4" fill="#b98456"/><rect x="42" y="-18" width="25" height="36" rx="6" fill="#d8a878"/></g>' : '<path d="M12 -34L38 -30" stroke="#fff" stroke-width="13" stroke-linecap="round"/>'}</g>`;
  const pounding = (x: number): string => `<g transform="translate(${x} ${round(at(x) + 10)})">${rabbit(-66, 1, true)}${rabbit(72, -1, false)}<path d="M-32 -44H32L22 -16Q36 -6 34 4H-34Q-36 -6 -22 -16Z" fill="#c08a5a"/><ellipse cy="-44" rx="32" ry="9" fill="#e6bb8a"/><ellipse cy="-47" rx="22" ry="9" fill="#fff"/></g>`;
  return `${clusters}${hill(136, waves, '#d9bfa6')}${pounding(700)}${pounding(1720)}`;
}

function near(): string {
  const waves = [[16, 2, 1.4], [9, 5, 0.6]] as const;
  const random = createRandom(167);
  const at = (x: number): number => -hillHeight(x, 54, waves);
  const craters = scatter(10, random, (x, r) => {
    const w = range(r, 38, 78);
    const y = round(at(x) + range(r, 22, 34));
    return `<ellipse cx="${x}" cy="${y}" rx="${round(w)}" ry="${round(w * 0.26)}" fill="#c9a86c"/><path d="M${round(x - w)} ${y}A${round(w)} ${round(w * 0.26)} 0 0 0 ${round(x + w)} ${y}" fill="none" stroke="#fff3c4" stroke-width="6" stroke-linecap="round"/>`;
  });
  const shards = scatter(9, random, (x, r) => crystals(x, at(x) + 8, range(r, 0.42, 0.7), '#fff6d8', '#ffdf8a', '#e8b04e'));
  // 月に立てた、うさぎの旗
  const flag = (x: number): string => `<g transform="translate(${x} ${round(at(x) + 8)})"><path d="M0 4V-134" stroke="#d9c7e8" stroke-width="7" stroke-linecap="round"/><path d="M4 -130Q34 -142 58 -130T92 -132V-82Q70 -74 52 -80T4 -78Z" fill="#ff9fb5"/><g transform="translate(48 -100)" fill="#fff"><ellipse cy="7" rx="16" ry="13"/><path d="M-9 -3Q-14 -24 -7 -25T-2 -5ZM9 -3Q14 -24 7 -25T2 -5Z"/></g><g transform="translate(48 -94)" fill="#5b3a2e"><circle cx="-5" r="2"/><circle cx="5" r="2"/></g></g>`;
  return `${flag(420)}${flag(1370)}${flag(2160)}${shards}${hill(54, waves, '#f3dc9c')}${craters}`;
}

function decor(variant: number): string {
  const rock = (x: number, w: number, h: number): string => `<path d="M${x - w / 2} 6Q${x - w * 0.44} ${-h * 0.84} ${x} ${-h}T${x + w / 2} 6Z" fill="#f7e6b0" stroke="#a08a5a" stroke-width="3.500" stroke-linejoin="round"/><ellipse cx="${x + w * 0.08}" cy="${-h * 0.42}" rx="${w * 0.12}" ry="${h * 0.12}" fill="#d9c07e"/>`;
  const gem = (x: number, h: number, w: number, a: number, light: string, base: string, ink: string): string => `<g transform="translate(${x} 0) rotate(${a})" stroke="${ink}" stroke-width="3" stroke-linejoin="round"><path d="M${-w} 5V${-h + w}L0 ${-h}L${w} ${-h + w}V5Z" fill="${base}"/><path d="M${-w} 5V${-h + w}L0 ${-h}V5Z" fill="${light}" stroke="none"/><path d="M${-w} 5V${-h + w}L0 ${-h}L${w} ${-h + w}V5Z" fill="none"/></g>`;
  const cluster = `${gem(-14, 36, 8, -16, '#e3f7ff', '#a8def8', '#4f8fc0')}${gem(14, 42, 9, 14, '#ffe9f5', '#ffbadb', '#b8638f')}${gem(0, 60, 10, 0, '#f3e8ff', '#cdb0ff', '#7a5cc0')}`;
  const star = '<path d="M0 -52L8 -35L27 -33L13 -20L17 -1L0 -10L-17 -1L-13 -20L-27 -33L-8 -35Z" fill="#fff0a0" stroke="#b98f3a" stroke-width="3.500" stroke-linejoin="round"/><path d="M-9 -34l5 -6" stroke="#fff" stroke-width="4" stroke-linecap="round"/>';
  const rover = '<g stroke="#6a5a8c" stroke-width="3.500" stroke-linejoin="round"><rect x="-26" y="-30" width="50" height="20" rx="7" fill="#fff"/><path d="M-6 -30V-46" /><path d="M-22 -58Q-6 -36 10 -58Z" fill="#c9b8ff"/><circle cx="-16" cy="-5" r="9" fill="#8a7ab0"/><circle cx="14" cy="-5" r="9" fill="#8a7ab0"/></g><g fill="#43291f"><circle cx="6" cy="-21" r="2.400"/><circle cx="16" cy="-21" r="2.400"/></g><ellipse cx="2" cy="-16" rx="3.500" ry="2" fill="#ff9fb5"/>';
  return [`${rock(-8, 44, 26)}${rock(20, 28, 15)}`, cluster, star, rover][variant % 4]!;
}
