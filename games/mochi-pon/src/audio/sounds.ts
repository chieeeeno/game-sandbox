/** 効果音。 */
import type { Surface } from '../game/events';
import type { MaterialId } from '../game/materials';
import type { Ability } from '../game/mochi';
import type { Synth } from './synth';

const vary = (value: number, amount = 0.08): number => value * (1 + (Math.random() * 2 - 1) * amount);

/** ゴムを引く音。power が大きいほど高くなる。 */
export function stretch(s: Synth, power: number): void {
  s.tone({ type: 'triangle', from: 170 + power * 210, to: 190 + power * 240, time: 0.06, gain: 0.1 });
}

/** 飛び出す音。びよん、ひゅー。 */
export function launch(s: Synth, power: number): void {
  s.tone({ type: 'triangle', from: 190, to: 520 + power * 160, time: 0.26, gain: 0.3, vibrato: [26, 34] });
  s.noise({ filter: 'bandpass', from: 500, to: 1900, q: 1.4, time: 0.42, gain: 0.16 * power, attack: 0.05 });
}

/** 技の音。 */
export function ability(s: Synth, kind: Ability): void {
  switch (kind) {
    case 'split':
      [660, 880, 1100].forEach((f, i) => s.tone({ from: f, to: f * 1.3, time: 0.13, gain: 0.22, delay: i * 0.045 }));
      break;
    case 'dash':
      s.noise({ filter: 'bandpass', from: 700, to: 3400, q: 1.2, time: 0.4, gain: 0.85, attack: 0.03 });
      s.tone({ type: 'sawtooth', from: 240, to: 760, time: 0.2, gain: 0.08 });
      break;
    case 'puff':
      s.tone({ from: 170, to: 640, time: 0.34, gain: 0.32, attack: 0.03, vibrato: [18, 20] });
      break;
    case 'stomp':
      s.tone({ from: 900, to: 150, time: 0.34, gain: 0.26 });
      break;
    case 'turn':
      // くるくるっと、上がって下がる
      s.tone({ from: 420, to: 1150, time: 0.17, gain: 0.24 });
      s.tone({ from: 1150, to: 480, time: 0.24, gain: 0.22, delay: 0.16 });
      s.noise({ filter: 'bandpass', from: 900, to: 2600, q: 1.6, time: 0.4, gain: 0.3, attack: 0.05 });
      break;
    case 'none':
      break;
  }
}

/** ぶつかる音。strength は 0〜1。 */
export function impact(s: Synth, surface: Surface, strength: number): void {
  const gain = 0.06 + strength * 0.34;
  switch (surface) {
    case 'wood':
      s.tone({ type: 'triangle', from: vary(330), to: 190, time: 0.09, gain });
      s.noise({ filter: 'bandpass', from: vary(1100), q: 2.4, time: 0.05, gain: gain * 0.8 });
      break;
    case 'ice':
      s.tone({ from: vary(2100), time: 0.16, gain: gain * 0.4 });
      s.tone({ from: vary(3150), time: 0.1, gain: gain * 0.25 });
      break;
    case 'stone':
      s.tone({ from: vary(150), to: 80, time: 0.12, gain: gain * 1.1 });
      s.noise({ filter: 'lowpass', from: 900, to: 300, time: 0.08, gain });
      break;
    case 'tanuki':
      s.tone({ type: 'triangle', from: vary(420), to: 640, time: 0.12, gain: gain * 0.7 });
      break;
    case 'mochi':
    case 'ground':
      s.tone({ from: vary(260), to: 130, time: 0.13, gain: gain * 0.9 });
      s.noise({ filter: 'lowpass', from: 500, time: 0.07, gain: gain * 0.5 });
      break;
    case 'bell':
      bell(s, gain);
      break;
    case 'melon':
      // ぽん、とよく響く実の音
      s.tone({ from: vary(210), to: 150, time: 0.14, gain: gain * 1.1 });
      s.tone({ type: 'triangle', from: vary(420), to: 300, time: 0.05, gain: gain * 0.4 });
      break;
    case 'sand':
      s.noise({ filter: 'bandpass', from: vary(1700), to: 700, q: 0.8, time: 0.1, gain: gain * 0.9 });
      break;
    case 'snow':
    case 'firework':
      s.noise({ filter: 'lowpass', from: 700, to: 250, time: 0.12, gain });
      break;
    case 'drum':
      break;
  }
}

/** お寺の鐘。ごーん。 */
function bell(s: Synth, gain: number): void {
  for (const [ratio, level, time] of [[1, 1, 3], [2.02, 0.5, 2.2], [2.74, 0.34, 1.5], [4.1, 0.2, 0.8]] as const) {
    s.tone({ from: 138 * ratio, to: 137 * ratio, time, gain: gain * level * 0.9 });
  }
}

/** 太鼓。どん。 */
export function drum(s: Synth, strength: number): void {
  s.tone({ from: 170, to: 58, time: 0.38, gain: 0.35 + strength * 0.35 });
  s.noise({ filter: 'lowpass', from: 1300, to: 220, time: 0.1, gain: 0.24 });
}

/** ひびが入る音。 */
export function crack(s: Synth, material: MaterialId): void {
  s.noise({ filter: 'highpass', from: material === 'ice' ? 4200 : 1500, time: 0.05, gain: 0.12 });
}

/** 壊れる音。 */
export function broken(s: Synth, material: MaterialId): void {
  if (material === 'ice') {
    for (let i = 0; i < 6; i++) s.tone({ from: vary(2600, 0.35), time: 0.1 + Math.random() * 0.18, gain: 0.07, delay: Math.random() * 0.13 });
    s.noise({ filter: 'highpass', from: 3600, time: 0.2, gain: 0.16 });
  } else if (material === 'stone') {
    s.noise({ filter: 'lowpass', from: 1000, to: 180, time: 0.34, gain: 0.36 });
    s.tone({ from: 110, to: 48, time: 0.26, gain: 0.3 });
  } else if (material === 'snow') {
    s.noise({ filter: 'lowpass', from: 1400, to: 300, time: 0.3, gain: 0.3 });
  } else if (material === 'sand') {
    // ざざーっと崩れる
    s.noise({ filter: 'bandpass', from: 2600, to: 700, q: 0.7, time: 0.36, gain: 0.34, attack: 0.02 });
  } else if (material === 'melon') {
    s.noise({ filter: 'lowpass', from: 2200, to: 300, time: 0.16, gain: 0.4 });
    s.tone({ from: 190, to: 70, time: 0.2, gain: 0.4 });
    for (let i = 0; i < 4; i++) s.tone({ from: vary(520, 0.3), to: 260, time: 0.07, gain: 0.13, delay: 0.05 + i * 0.045 });
  } else {
    for (let i = 0; i < 3; i++) s.noise({ filter: 'bandpass', from: vary(1500, 0.3), q: 1.6, time: 0.05, gain: 0.24, delay: i * 0.035 });
    s.tone({ type: 'triangle', from: 260, to: 120, time: 0.13, gain: 0.24 });
  }
}

/** たぬきが葉っぱに戻る音。ぽんっ。 */
export function pon(s: Synth): void {
  s.tone({ from: 330, to: 1050, time: 0.09, gain: 0.46 });
  s.noise({ filter: 'bandpass', from: 1200, to: 600, time: 0.1, gain: 0.22 });
  [1320, 1760].forEach((f, i) => s.tone({ from: f, time: 0.18, gain: 0.09, delay: 0.09 + i * 0.06 }));
}

/** 「れんさ」の音。続くほど、高く長く駆け上がる。 */
export function chain(s: Synth, count: number): void {
  const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const steps = Math.min(5, count + 1);
  const start = Math.min(scale.length - steps, (count - 2) * 2);
  for (let i = 0; i < steps; i++) {
    const f = 587 * 2 ** (scale[start + i]! / 12);
    s.tone({ type: 'triangle', from: f, time: 0.22, gain: 0.24, delay: i * 0.055 });
    s.tone({ from: f * 2, time: 0.16, gain: 0.08, delay: i * 0.055 });
  }
}

/** とどめの音。どーん、しゃらーん。 */
export function finish(s: Synth): void {
  s.tone({ from: 150, to: 40, time: 0.7, gain: 0.42 });
  s.noise({ filter: 'lowpass', from: 1800, to: 160, time: 0.5, gain: 0.24 });
  [1047, 1319, 1568, 2093].forEach((f, i) => s.tone({ from: f, time: 0.8 - i * 0.1, gain: 0.1, delay: 0.06 + i * 0.05 }));
}

/** 風船が割れる音。 */
export function pop(s: Synth): void {
  s.noise({ filter: 'highpass', from: 1500, time: 0.05, gain: 0.5 });
  s.tone({ from: 900, to: 240, time: 0.08, gain: 0.34 });
  s.tone({ from: 700, to: 1200, time: 0.12, gain: 0.08, delay: 0.05 });
}

/** 爆発の音。 */
export function blast(s: Synth, cause: 'firework' | 'puff' | 'stomp'): void {
  s.tone({ from: cause === 'puff' ? 210 : 130, to: 36, time: 0.5, gain: 0.5 });
  s.noise({ filter: 'lowpass', from: cause === 'stomp' ? 700 : 2400, to: 140, time: 0.55, gain: 0.42 });
  if (cause === 'firework') {
    // ぱちぱちと散る音
    for (let i = 0; i < 12; i++) s.noise({ filter: 'highpass', from: 3000 + Math.random() * 3000, time: 0.03, gain: 0.1, delay: 0.16 + Math.random() * 0.6 });
  }
}

/** 花火に火がつく音。 */
export function fuse(s: Synth): void {
  s.noise({ filter: 'highpass', from: 3000, to: 6000, time: 0.16, gain: 0.14, attack: 0.03 });
}

/** もちうさが消える音。 */
export function vanish(s: Synth): void {
  s.tone({ from: 520, to: 260, time: 0.12, gain: 0.16 });
}

/** 次のもちうさが乗る音。 */
export function hop(s: Synth): void {
  s.tone({ from: 300, to: 620, time: 0.12, gain: 0.16 });
}

/** 残ったもちうさのボーナス。index が増えるほど高くなる。 */
export function bonus(s: Synth, index: number): void {
  const f = 660 * 2 ** ((index * 2) / 12);
  s.tone({ type: 'triangle', from: f, time: 0.2, gain: 0.28 });
  s.tone({ type: 'triangle', from: f * 1.5, time: 0.26, gain: 0.2, delay: 0.07 });
}

/** 星が出る音。 */
export function star(s: Synth, index: number): void {
  const f = [784, 988, 1319][index] ?? 784;
  s.tone({ from: f, time: 0.5, gain: 0.26 });
  s.tone({ from: f * 2, time: 0.34, gain: 0.12, delay: 0.03 });
  s.tone({ from: f * 3, time: 0.2, gain: 0.06, delay: 0.05 });
}

/** ボタンを押す音。 */
export function press(s: Synth): void {
  s.tone({ from: 520, to: 780, time: 0.07, gain: 0.2 });
}

/** まだ選べないものを押した音。 */
export function denied(s: Synth): void {
  s.tone({ type: 'triangle', from: 210, to: 160, time: 0.14, gain: 0.22 });
}

/** おめかしをした音。きらきらっ。 */
export function sparkle(s: Synth): void {
  [1175, 1480, 1760, 2349].forEach((f, i) => s.tone({ from: f, time: 0.3, gain: 0.13, delay: i * 0.05 }));
}

/** ごほうびが届いた音。 */
export function gift(s: Synth): void {
  [523, 659, 784, 1047, 1319].forEach((f, i) => s.tone({ type: 'triangle', from: f, time: 0.34, gain: 0.22, delay: i * 0.075 }));
  s.tone({ from: 2093, time: 0.7, gain: 0.09, delay: 0.4 });
}

/** はんこを押す音。ぽんっ。 */
export function stamp(s: Synth): void {
  s.tone({ from: 240, to: 90, time: 0.13, gain: 0.5 });
  s.noise({ filter: 'lowpass', from: 900, to: 200, time: 0.08, gain: 0.34 });
  s.tone({ from: 880, time: 0.3, gain: 0.12, delay: 0.12 });
}

/** もちうさを選んだときの、ぷにっとした音。 */
export function squish(s: Synth): void {
  s.tone({ from: 280, to: 560, time: 0.1, gain: 0.22 });
  s.tone({ from: 560, to: 420, time: 0.12, gain: 0.14, delay: 0.09 });
}
