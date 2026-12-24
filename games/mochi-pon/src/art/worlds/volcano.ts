/** 8 つめの世界「ゆけむりの かざん」の見た目。夕焼けの火山と、ふもとの温泉町。 */
import { createRandom, range } from '../../core/random';
import { linear, radial, round, uid } from '../svg';
import type { WorldLook } from './look';
import { cloud, hill, hillHeight, pine, scatter, sun, W } from './parts';

/** 湯けむりの火山の見た目。 */
export const VOLCANO: WorldLook = {
  sky: [[0, '#6a3f7f'], [0.35, '#c95a72'], [0.7, '#f7935f'], [1, '#ffd79a']],
  stars: 0,
  celestial: () => sun('#fff0c0', '#ffb45e'),
  cloud: (variant) => cloud('#f7b7a0', '#d98591', variant),
  cloudAlpha: 0.85,
  scenery: { far, middle, near },
  soil: { cap: '#c96f4a', capLight: '#f2a673', capInk: '#7a3528', soil: '#8a5a58', soilDark: '#54363f', pebble: '#704548', rock: ['#8f7f8c', '#7d6d7b', '#a0909c'], rockInk: '#44333f' },
  decor,
  weather: { kind: 'glow', count: 24, size: [6, 15], move: 'rise', tints: [0xffb45e, 0xff7f4a, 0xffe08a], glow: true },
};

/** 立ちのぼる湯けむり。 */
function steam(x: number, y: number, s: number): string {
  const id = uid('v');
  const puff = [[0, 0, 24], [-12, -34, 30], [14, -66, 36], [-8, -106, 40]] as const;
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${s})"><defs>${radial(id, [[0, '#fff', 0.8], [0.6, '#fff', 0.45], [1, '#fff', 0]])}</defs>${puff.map(([px, py, r], i) => `<circle cx="${px}" cy="${py}" r="${r}" fill="url(#${id})" opacity="${round(1 - i * 0.2)}"/>`).join('')}</g>`;
}

function far(): string {
  const id = uid('q');
  const lava = uid('l');
  const glow = uid('g');
  const random = createRandom(113);
  const ridge = scatter(6, random, (x, r) => {
    const h = range(r, 150, 250);
    const w = range(r, 190, 290);
    return `<path d="M${round(Math.max(0, x - w))} 30L${round(x - w * 0.2)} ${round(-h)}Q${x} ${round(-h - 16)} ${round(x + w * 0.2)} ${round(-h)}L${round(Math.min(W, x + w))} 30Z"/>`;
  });
  const plume = [[1216, -548, 40], [1258, -512, 36], [1172, -510, 38], [1222, -474, 32]] as const;
  return `<g fill="#a8587a">${ridge}</g><defs>${linear(id, [[0, '#6d3b57'], [1, '#b05c6c']])}${linear(lava, [[0, '#fff0a0'], [0.4, '#ff9f45'], [1, '#e8503c']])}${radial(glow, [[0, '#ffcf6e', 0.85], [1, '#ff9f45', 0]])}</defs><g transform="translate(0 58)"><circle cx="1210" cy="-486" r="176" fill="url(#${glow})"/></g><g fill="#b98a9c" opacity="0.75">${plume.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
<g transform="translate(0 30) scale(1 0.94)"><path d="M660 30C880 -110 1010 -330 1096 -484Q1126 -470 1150 -484T1210 -478T1270 -486T1326 -482C1410 -330 1540 -110 1760 30Z" fill="url(#${id})"/><path d="M1096 -484Q1126 -470 1150 -484T1210 -478T1270 -486T1326 -482L1340 -456C1316 -446 1318 -400 1300 -396C1284 -394 1286 -440 1266 -444C1244 -444 1250 -350 1226 -336C1204 -330 1206 -430 1184 -440C1164 -446 1166 -386 1146 -392C1128 -398 1122 -448 1082 -460Z" fill="url(#${lava})"/><path d="M930 -190Q960 -210 990 -196M1420 -230Q1450 -250 1478 -238M1060 -300Q1080 -316 1104 -306M1330 -340Q1350 -352 1372 -344" fill="none" stroke="#c47a86" stroke-width="8" stroke-linecap="round" opacity="0.7"/></g>
${hill(112, [[26, 4, 0.8], [12, 9, 1.7]], '#8d4d66')}`;
}

/** 提灯のともる、温泉宿。 */
function inn(x: number, y: number, s: number, floors: number): string {
  const floor = (i: number): string => {
    const w = 96 - i * 16;
    const base = -i * 62;
    const windows = [-0.62, -0.2, 0.2, 0.62].map((k) => `<rect x="${round(k * w - 11)}" y="${base - 38}" width="22" height="24" rx="2" fill="#ffdf8e"/><path d="M${round(k * w)} ${base - 38}v24" stroke="#c98a4e" stroke-width="2.500"/>`).join('');
    return `<rect x="${-w}" y="${base - 48}" width="${w * 2}" height="52" fill="#8b4f4b"/><path d="M${-w} ${base - 8}H${w}" stroke="#e8a86e" stroke-width="5"/>${windows}<path d="M${-w - 26} ${base - 42}Q${-w * 0.8} ${base - 54} ${-w * 0.7} ${base - 68}H${w * 0.7}Q${w * 0.8} ${base - 54} ${w + 26} ${base - 42}Z" fill="#4a3350"/><path d="M${-w - 20} ${base - 43}Q${-w * 0.8} ${base - 55} ${-w * 0.7} ${base - 68}" fill="none" stroke="#7d5a80" stroke-width="4"/>`;
  };
  const lamps = [-70, -34, 34, 70].map((lx) => `<ellipse cx="${lx}" cy="-2" rx="8" ry="10" fill="#ff6f5e"/><ellipse cx="${lx}" cy="-2" rx="3.500" ry="10" fill="#ffb48c"/>`).join('');
  return `<g transform="translate(${x} ${round(y)}) scale(${s})">${Array.from({ length: floors }, (_, i) => floor(i)).join('')}<rect x="-20" y="-28" width="40" height="32" fill="#3a2436"/><path d="M-22 -28h44v16l-8 -5 -7 5 -7 -5 -7 5 -7 -5 -8 5z" fill="#4f7fb8"/>${lamps}</g>`;
}

function middle(): string {
  const waves = [[28, 3, 2.3], [13, 5, 0.1]] as const;
  const random = createRandom(127);
  const at = (x: number): number => -hillHeight(x, 140, waves);
  const homes = [[360, 1, 2], [900, 1.15, 3], [1500, 0.95, 2], [2020, 1.1, 3]] as const;
  const trees = scatter(13, random, (x, r) => (homes.some(([h]) => Math.abs(h - x) < 130) ? '' : pine(x, at(x) - 24, range(r, 0.8, 1.25), '#6b4a63', null)));
  // 川にかかる赤い橋
  const bridge = `<g transform="translate(1210 ${round(at(1210) + 30)})"><path d="M-92 0Q0 -64 92 0" fill="none" stroke="#7a2f35" stroke-width="17"/><path d="M-92 -4Q0 -68 92 -4" fill="none" stroke="#e2574c" stroke-width="9"/><path d="M-84 -30Q0 -92 84 -30" fill="none" stroke="#e2574c" stroke-width="7"/><path d="M-84 -30V0M-44 -52V-28M0 -61V-36M44 -52V-28M84 -30V0" stroke="#e2574c" stroke-width="7"/></g>`;
  return `${trees}${homes.map(([x, s, n]) => inn(x, at(x) + 12, s, n)).join('')}${hill(140, waves, '#7a4560')}${bridge}${homes.map(([x, s, n]) => steam(x + 40 * s, at(x) - 62 * n * s + 6, n > 2 ? 0.52 : 0.8)).join('')}`;
}

/** 岩で囲んだ露天風呂。 */
function bath(x: number, y: number): string {
  const id = uid('b');
  const rocks = [-86, -54, -20, 16, 52, 86].map((rx, i) => `<ellipse cx="${rx}" cy="${4 + (i % 2) * 3}" rx="23" ry="17" fill="${['#8f7f8c', '#7d6d7b', '#a0909c'][i % 3]}"/>`).join('');
  return `<g transform="translate(${x} ${round(y)})"><defs>${linear(id, [[0, '#c9f4f4'], [1, '#7fd0dc']])}</defs><ellipse cy="-10" rx="92" ry="22" fill="url(#${id})"/><path d="M-50 -14q14 -6 28 0M14 -8q16 -6 32 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>${rocks}</g>${steam(x - 34, y - 26, 0.7)}${steam(x + 38, y - 24, 0.62)}`;
}

function near(): string {
  const waves = [[18, 2, 1.9], [10, 5, 0.9]] as const;
  const random = createRandom(131);
  const at = (x: number): number => -hillHeight(x, 56, waves);
  const taken = [470, 1290, 2070];
  // 竹の垣根
  const fence = scatter(9, random, (x) => {
    if (taken.some((t) => Math.abs(t - x) < 170)) return '';
    const y = round(at(x) + 8);
    return `<g transform="translate(${x} ${y})">${[-48, -24, 0, 24, 48].map((px, i) => `<rect x="${px - 8}" y="${-52 - (i % 2) * 8}" width="16" height="60" rx="4" fill="${i % 2 ? '#c9a25e' : '#dbb670'}"/>`).join('')}<path d="M-60 -38H60M-60 -14H60" stroke="#7a5236" stroke-width="6" stroke-linecap="round"/></g>`;
  });
  // 湯のしるしの、のぼり
  const flag = (x: number): string => `<g transform="translate(${x} ${round(at(x) + 6)})"><path d="M0 4V-142" stroke="#7a5236" stroke-width="7" stroke-linecap="round"/><path d="M4 -138H60V-46Q32 -36 4 -46Z" fill="#fff3dc"/><g fill="none" stroke="#e8505b" stroke-width="6" stroke-linecap="round"><path d="M16 -86C10 -64 54 -64 48 -86"/><path d="M24 -88q-5 -7 0 -13t0 -13M32 -92q-5 -7 0 -13t0 -13M40 -88q-5 -7 0 -13t0 -13"/></g></g>`;
  return `${flag(640)}${flag(1470)}${flag(2230)}${fence}${hill(56, waves, '#66384e')}${bath(470, at(470) + 12)}${bath(1290, at(1290) + 12)}${bath(2070, at(2070) + 12)}`;
}

function decor(variant: number): string {
  const rock = (x: number, w: number, h: number): string => `<path d="M${x - w / 2} 6Q${x - w * 0.46} ${-h * 0.8} ${x - w * 0.12} ${-h}T${x + w / 2} 6Z" fill="#9a8a97" stroke="#44333f" stroke-width="3.500" stroke-linejoin="round"/><path d="M${x - w * 0.26} ${-h * 0.6}q${w * 0.1} ${-h * 0.24} ${w * 0.24} ${-h * 0.18}" fill="none" stroke="#d3c6cf" stroke-width="4" stroke-linecap="round"/>`;
  const grass = [[-12, 22, -8], [0, 30, 3], [12, 24, 10]].map(([x, h, lean]) => `<path d="M${x! - 5} 4Q${x! + lean! * 0.3} ${-h! * 0.5} ${x! + lean!} ${-h!}Q${x! + 6} ${-h! * 0.4} ${x! + 5} 4Z" fill="#e58a5a" stroke="#7a3528" stroke-width="3" stroke-linejoin="round"/>`).join('');
  const puddle = '<ellipse cy="-1" rx="34" ry="8" fill="#a5e6ea" stroke="#44333f" stroke-width="3.500"/><path d="M-14 -3q8 -4 16 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.85"><path d="M-10 -14q-7 -8 0 -16t0 -16"/><path d="M10 -16q-7 -8 0 -16t0 -16"/></g>';
  const kettle = '<g stroke="#44333f" stroke-width="3.500" stroke-linejoin="round"><path d="M-22 4Q-30 -26 0 -28T22 4Z" fill="#8c93b0"/><path d="M20 -14Q36 -20 34 -30" fill="none" stroke-linecap="round" stroke-width="8"/><path d="M20 -14Q36 -20 34 -30" fill="none" stroke="#8c93b0" stroke-linecap="round" stroke-width="3"/><path d="M-20 -22Q0 -54 20 -22" fill="none" stroke-width="5"/><path d="M-9 -28Q0 -36 9 -28Z" fill="#b5bbd2"/></g>';
  return [`${rock(-10, 40, 24)}${rock(18, 28, 16)}`, grass, puddle, kettle][variant % 4]!;
}
