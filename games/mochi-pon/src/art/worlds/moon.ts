/** 2 つめの世界「おつきみの おか」の見た目。満月と、とうろうの灯り。 */
import { createRandom, range } from '../../core/random';
import { radial, round, uid } from '../svg';
import type { Art } from '../svg';
import type { WorldLook } from './look';
import { blades, cloud, hill, hillHeight, pine, scatter, UNIT, W } from './parts';

/** お月見の丘の見た目。 */
export const MOON: WorldLook = {
  sky: [[0, '#1b1d4d'], [0.4, '#36327a'], [0.72, '#7c5aa6'], [1, '#f0a3b0']],
  stars: 70,
  celestial: fullMoon,
  cloud: (variant) => cloud('#6a5fa8', '#544b93', variant),
  cloudAlpha: 0.75,
  scenery: { far, middle, near },
  soil: { cap: '#5aa583', capLight: '#8ad0a5', capInk: '#2f6656', soil: '#6d6394', soilDark: '#4c4475', pebble: '#584f82', rock: ['#8d8db3', '#7f7fa6', '#9c9cc0'], rockInk: '#4a4a75' },
  decor,
  weather: { kind: 'glow', count: 18, size: [10, 24], move: 'hover', tints: [0xffe99a], glow: true },
};

/** 満月。中で、うさぎがもちをついている。 */
function fullMoon(): Art {
  const id = uid('m');
  const rabbit = '<g fill="#f3d98f" opacity="0.8"><ellipse cx="-14" cy="22" rx="33" ry="25"/><circle cx="-34" cy="-9" r="18"/><ellipse cx="-44" cy="-36" rx="6.5" ry="19" transform="rotate(-14 -44 -36)"/><ellipse cx="-29" cy="-38" rx="6.5" ry="19" transform="rotate(6 -29 -38)"/><path d="M4 8L38 -24" stroke="#f3d98f" stroke-width="7" stroke-linecap="round"/><rect x="26" y="-42" width="26" height="25" rx="7" transform="rotate(44 39 -30)"/><path d="M24 26h42l-6 28h-30z"/></g>';
  const body = `<defs>${radial(`${id}h`, [[0, '#fff3c4', 0.75], [0.45, '#ffe9a8', 0.28], [1, '#ffe9a8', 0]])}${radial(`${id}m`, [[0, '#fffbe6'], [0.75, '#fff0b8'], [1, '#ffe08f']], 'cx="0.4" cy="0.38" r="0.7"')}</defs>
<circle r="250" fill="url(#${id}h)"/><circle r="104" fill="url(#${id}m)"/>${rabbit}<g fill="#f6dfa0" opacity="0.6"><circle cx="52" cy="-52" r="12"/><circle cx="70" cy="-12" r="7"/><circle cx="-66" cy="44" r="9"/></g>`;
  return { body, box: { x: -250, y: -250, w: 500, h: 500 }, unit: UNIT };
}

function far(): string {
  const random = createRandom(5);
  const peaks = scatter(6, random, (x, r) => {
    const h = range(r, 190, 330);
    const w = range(r, 200, 320);
    return `<path d="M${round(Math.max(0, x - w))} 30Q${round(x - w * 0.3)} ${round(-h * 0.5)} ${x} ${round(-h)}Q${round(x + w * 0.3)} ${round(-h * 0.5)} ${round(Math.min(W, x + w))} 30Z"/>`;
  });
  return `<g fill="#57509c">${peaks}</g>${hill(110, [[30, 3, 0.2], [14, 8, 1.5]], '#4b4690')}`;
}

function middle(): string {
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

function near(): string {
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

function decor(variant: number): string {
  // すすき
  const susuki = (x: number, h: number, lean: number): string => {
    const tx = x + lean;
    const hairs = Array.from({ length: 7 }, (_, i) => `<path d="M${round(tx - lean * 0.06 * i)} ${round(-h + i * 7)}q${lean > 0 ? 14 : -14} ${2 + i} ${lean > 0 ? 17 : -17} ${13 + i}"/>`).join('');
    return `<path d="M${x} 4Q${x + lean * 0.2} ${-h * 0.6} ${tx} ${-h}" fill="none" stroke="#4d8a6d" stroke-width="4"/><g fill="none" stroke="#f3e3c3" stroke-width="5" stroke-linecap="round">${hairs}</g>`;
  };
  const grass = blades('#6fb896', '#2f6656', [20, 32, 24]);
  return [grass, susuki(-8, 92, 18) + grass, susuki(-14, 78, -14) + susuki(10, 100, 20) + grass, grass + `<g transform="translate(18 -12)"><circle r="11" fill="#e8d9f5" stroke="#5a4c86" stroke-width="3"/><circle r="4" fill="#ffd166"/></g><path d="M18 -2V4" stroke="#2f6656" stroke-width="4"/>`][variant % 4]!;
}
