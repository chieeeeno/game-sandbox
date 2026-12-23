/** 効果音。つなぐほど音階を上っていくので、長くつなぐと気持ちよく聞こえる。 */
import type { SkillId } from '../game/breads';
import type { Synth } from './synth';

const vary = (value: number, amount = 0.08): number => value * (1 + (Math.random() * 2 - 1) * amount);

/** ドを 0 とした、五音音階の段。どの順に鳴っても、にごらない。 */
const SCALE = [0, 2, 4, 7, 9] as const;

/** 五音音階の index 段目の高さ。 */
export function step(index: number, base = 523.25): number {
  const at = Math.max(0, index);
  return base * 2 ** (Math.floor(at / SCALE.length) + SCALE[at % SCALE.length]! / 12);
}

/** 1 つつないだ。count が増えるほど高くなる。 */
export function link(s: Synth, count: number): void {
  const f = step(Math.min(count - 1, 16));
  s.tone({ from: f, time: 0.2, gain: 0.26 });
  s.tone({ from: f * 4, time: 0.05, gain: 0.07 });
}

/** 1 つ戻した。 */
export function unlink(s: Synth, count: number): void {
  s.tone({ type: 'triangle', from: step(count) * 0.75, to: step(count) * 0.6, time: 0.09, gain: 0.14 });
}

/** 数が足りなかった。 */
export function refuse(s: Synth): void {
  s.tone({ type: 'triangle', from: 260, to: 170, time: 0.13, gain: 0.18 });
}

/** パンが 1 つ消えた。ぽっ、ぽっ、と上がっていく。 */
export function pop(s: Synth, index: number): void {
  const f = step(Math.min(index, 18), 392);
  s.tone({ from: f, to: f * 1.9, time: 0.075, gain: 0.32 });
  s.noise({ filter: 'bandpass', from: 1500 + index * 60, to: 800, q: 1.2, time: 0.05, gain: 0.12 });
}

/** 長くつないで消し終わった。 */
export function cheer(s: Synth, count: number): void {
  const notes = Math.min(6, count - 2);
  for (let i = 0; i < notes; i++) {
    const f = step(i * 2 + Math.min(4, count - 5), 523.25);
    s.tone({ type: 'triangle', from: f, time: 0.24, gain: 0.17, delay: i * 0.05 });
    s.tone({ from: f * 2, time: 0.2, gain: 0.06, delay: i * 0.05 });
  }
}

/** ボムができた。 */
export function bomb(s: Synth): void {
  s.tone({ from: 300, to: 900, time: 0.14, gain: 0.26 });
  s.tone({ from: 1200, time: 0.24, gain: 0.12, delay: 0.1 });
}

/** ポップコーンがはじける。 */
export function blast(s: Synth): void {
  s.tone({ from: 190, to: 44, time: 0.36, gain: 0.44 });
  s.noise({ filter: 'lowpass', from: 2600, to: 220, time: 0.32, gain: 0.34 });
  for (let i = 0; i < 9; i++) s.tone({ from: vary(620, 0.35), to: vary(1300, 0.2), time: 0.045, gain: 0.13, delay: 0.04 + Math.random() * 0.34 });
}

/** フィーバーが始まった。 */
export function fever(s: Synth): void {
  [0, 2, 4, 5, 7, 9, 10].forEach((n, i) => {
    s.tone({ type: 'triangle', from: step(n), time: 0.32, gain: 0.2, delay: i * 0.055 });
    s.tone({ from: step(n) * 2, time: 0.3, gain: 0.07, delay: i * 0.055 });
  });
  s.noise({ filter: 'highpass', from: 5000, to: 9000, time: 0.7, gain: 0.09, attack: 0.2 });
}

/** スキルがたまった。ぴんぽーん。 */
export function ready(s: Synth): void {
  for (const [i, f] of [1046.5, 1318.5].entries()) {
    s.tone({ from: f, time: 0.7, gain: 0.2, delay: i * 0.15 });
    s.tone({ from: f * 2.76, time: 0.2, gain: 0.05, delay: i * 0.15 });
  }
}

/** スキルの絵が出る。 */
export function cutIn(s: Synth): void {
  s.noise({ filter: 'bandpass', from: 500, to: 4200, q: 1.1, time: 0.34, gain: 0.55, attack: 0.06 });
  [0, 4, 7, 12].forEach((n, i) => s.tone({ type: 'triangle', from: 587.3 * 2 ** (n / 12), time: 0.4, gain: 0.15, delay: 0.2 + i * 0.06 }));
}

/** スキルが始まる。 */
export function skill(s: Synth, id: SkillId): void {
  switch (id) {
    case 'punch':
    case 'bite':
      s.tone({ from: 220, to: 46, time: 0.3, gain: 0.5 });
      s.noise({ filter: 'lowpass', from: 3000, to: 300, time: 0.2, gain: 0.4 });
      break;
    case 'river':
    case 'zigzag':
      s.noise({ filter: 'bandpass', from: 380, to: 1100, q: 2.2, time: 0.7, gain: 0.5, attack: 0.08 });
      for (let i = 0; i < 5; i++) s.tone({ from: vary(260, 0.3), to: vary(480, 0.2), time: 0.08, gain: 0.12, delay: i * 0.11 });
      break;
    case 'slide':
      s.tone({ from: 1500, to: 420, time: 0.55, gain: 0.2 });
      s.noise({ filter: 'highpass', from: 3500, to: 1800, time: 0.5, gain: 0.16, attack: 0.05 });
      break;
    case 'hops':
      for (let i = 0; i < 6; i++) s.tone({ from: 420 + i * 40, to: 840 + i * 60, time: 0.1, gain: 0.22, delay: i * 0.13 });
      break;
    case 'roar':
      s.tone({ type: 'sawtooth', from: 170, to: 90, time: 0.7, gain: 0.26, attack: 0.05, vibrato: [24, 26] });
      s.noise({ filter: 'lowpass', from: 900, to: 300, time: 0.6, gain: 0.34, attack: 0.05 });
      break;
    case 'freeze':
      // ちく、たく、と遅くなっていく
      [0, 0.18, 0.42, 0.74].forEach((delay, i) => s.tone({ type: 'triangle', from: i % 2 === 0 ? 1300 : 980, time: 0.05, gain: 0.24, delay }));
      s.tone({ from: 880, to: 440, time: 0.9, gain: 0.1 });
      break;
    case 'mix':
    case 'convert':
    case 'eggs':
    case 'giant':
      [0, 3, 5, 7, 9, 12].forEach((n, i) => s.tone({ from: step(n, 659.3), time: 0.34, gain: 0.13, delay: i * 0.055 }));
      break;
  }
}

/** かごをゆする。がさがさ。 */
export function shake(s: Synth): void {
  for (let i = 0; i < 5; i++) s.noise({ filter: 'bandpass', from: vary(900, 0.4), to: vary(500, 0.3), q: 1.4, time: 0.09, gain: 0.34, delay: i * 0.055 });
}

/** パンが落ちてきて、ぽふっと積もる。 */
export function land(s: Synth, strength: number): void {
  s.tone({ from: vary(190, 0.2), to: 110, time: 0.07, gain: 0.05 + strength * 0.09 });
}

/** 残り時間の合図。最後の 3 秒は高くなる。 */
export function tick(s: Synth, left: number): void {
  const f = left <= 3 ? 1480 : 1046.5;
  s.tone({ type: 'triangle', from: f, time: 0.07, gain: 0.26 });
  if (left <= 3) s.tone({ from: f, time: 0.14, gain: 0.14, delay: 0.02 });
}

/** 時間切れ。オーブンの、チーン。 */
export function oven(s: Synth): void {
  for (const [ratio, gain, time] of [[1, 0.36, 2.2], [2.76, 0.14, 1.2], [5.4, 0.07, 0.6]] as const) s.tone({ from: 1318.5 * ratio, time, gain });
}

/** スタート。 */
export function start(s: Synth): void {
  [784, 1046.5].forEach((f, i) => {
    s.tone({ type: 'triangle', from: f, time: i === 0 ? 0.14 : 0.5, gain: 0.3, delay: i * 0.13 });
    s.tone({ from: f * 2, time: 0.3, gain: 0.08, delay: i * 0.13 });
  });
}

/** 時間が増えた。 */
export function extra(s: Synth): void {
  [880, 1174.7, 1568].forEach((f, i) => s.tone({ from: f, time: 0.26, gain: 0.16, delay: i * 0.06 }));
}

/** お客さんが来た。扉のベルが、からんころんと鳴る。 */
export function guest(s: Synth): void {
  for (const [i, f] of [1568, 1318.5, 1760].entries()) {
    s.tone({ from: f, time: 0.42, gain: 0.13, delay: i * 0.11 });
    s.tone({ from: f * 2.4, time: 0.14, gain: 0.04, delay: i * 0.11 });
  }
}

/** パンが 1 つ、お客さんに届いた。 */
export function serve(s: Synth): void {
  s.tone({ from: 988, to: 1320, time: 0.07, gain: 0.09 });
}

/** お客さんが喜んだ。 */
export function thanks(s: Synth): void {
  [784, 988, 1174.7, 1568].forEach((f, i) => {
    s.tone({ type: 'triangle', from: f, time: 0.3, gain: 0.17, delay: i * 0.07 });
    s.tone({ from: f * 2, time: 0.26, gain: 0.05, delay: i * 0.07 });
  });
}

/** 待ちきれずに帰った。しょんぼり下がる。 */
export function goodbye(s: Synth): void {
  [523.25, 415.3].forEach((f, i) => s.tone({ type: 'triangle', from: f, to: f * 0.94, time: 0.26, gain: 0.13, delay: i * 0.17 }));
}

/** コインの音。ちゃりん。 */
export function coin(s: Synth): void {
  s.tone({ from: 1975.5, time: 0.08, gain: 0.15 });
  s.tone({ from: 2637, time: 0.4, gain: 0.15, delay: 0.07 });
}

/** レベルが上がった。新しいパンをもらった。 */
export function levelUp(s: Synth): void {
  [523.25, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => s.tone({ type: 'triangle', from: f, time: 0.34, gain: 0.22, delay: i * 0.075 }));
  s.tone({ from: 2093, time: 0.7, gain: 0.09, delay: 0.4 });
}

/** ボタンを押す音。 */
export function press(s: Synth): void {
  s.tone({ from: 520, to: 780, time: 0.07, gain: 0.2 });
}

/** まだ選べないものを押した音。 */
export function denied(s: Synth): void {
  s.tone({ type: 'triangle', from: 210, to: 160, time: 0.14, gain: 0.22 });
}

/** パンをつついた、ぷにっとした音。 */
export function squish(s: Synth): void {
  s.tone({ from: 280, to: 560, time: 0.1, gain: 0.22 });
  s.tone({ from: 560, to: 420, time: 0.12, gain: 0.14, delay: 0.09 });
}
