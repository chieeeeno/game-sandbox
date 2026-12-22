/**
 * 効果音の波形を計算で作る。
 *
 * 音声ファイルを使わないので、通信も権利の心配もない。
 * 起動時に 1 度だけ計算し、鳴らすときは出来上がった波形を再生する。
 */
import { clamp, Random, TAU } from '../core/math';
import type { SoundId } from './soundIds';

/** 波の形。 */
type Shape = 'sine' | 'saw' | 'square' | 'triangle';

/** 音作りに使う部品。 */
interface Tools {
  /** -1〜1 の雑音を返す。 */
  readonly noise: () => number;
  /** 発振器を作る。返る関数に高さを渡すと、次の値が得られる。 */
  readonly osc: (shape: Shape) => (frequency: number) => number;
  /** 高い音を削る回路を作る。 */
  readonly lowpass: () => (input: number, cutoff: number) => number;
  /** 特定の高さだけを通す回路を作る。 */
  readonly bandpass: () => (input: number, center: number, sharpness: number) => number;
}

/** 音の作り方。 */
interface Recipe {
  /** 長さ（秒）。 */
  readonly duration: number;
  /** 時刻から波形の値を求める関数を作る。 */
  readonly build: (tools: Tools) => (t: number) => number;
}

/**
 * 指数的に小さくなる値を返す。
 * @param t 時刻（秒）
 * @param speed 小さくなる速さ
 * @returns 1 から 0 へ向かう値
 */
function fall(t: number, speed: number): number {
  return Math.exp(-t * speed);
}

/**
 * 立ち上がりをなめらかにする値を返す。
 * @param t 時刻（秒）
 * @param length 立ち上がりの長さ（秒）
 * @returns 0 から 1 へ向かう値
 */
function rise(t: number, length: number): number {
  return clamp(t / length, 0, 1);
}

/**
 * 音作りの部品をそろえる。
 * @param rate 1 秒あたりの標本数
 * @param random 雑音に使う乱数
 * @returns 部品の一式
 */
function createTools(rate: number, random: Random): Tools {
  return {
    noise: () => random.next() * 2 - 1,
    osc: (shape) => {
      let phase = 0;
      return (frequency) => {
        phase = (phase + frequency / rate) % 1;
        if (shape === 'sine') return Math.sin(phase * TAU);
        if (shape === 'saw') return phase * 2 - 1;
        if (shape === 'square') return phase < 0.5 ? 1 : -1;
        return Math.abs(phase * 4 - 2) - 1;
      };
    },
    lowpass: () => {
      let a = 0;
      let b = 0;
      return (input, cutoff) => {
        const k = 1 - Math.exp((-TAU * Math.min(cutoff, rate * 0.45)) / rate);
        a += (input - a) * k;
        b += (a - b) * k;
        return b;
      };
    },
    bandpass: () => {
      let low = 0;
      let band = 0;
      return (input, center, sharpness) => {
        const f = 2 * Math.sin((Math.PI * Math.min(center, rate * 0.16)) / rate);
        low += f * band;
        const high = input - low - band / sharpness;
        band += f * high;
        return band;
      };
    },
  };
}

/**
 * 爆発音の作り方を組み立てる。
 * @param duration 長さ（秒）
 * @param speed 小さくなる速さ
 * @param bright 始まりの明るさ（ヘルツ）
 * @param deep 地鳴りの高さ（ヘルツ）
 * @param crackle 破片がはじける音の量
 * @returns 作り方
 */
function explosion(duration: number, speed: number, bright: number, deep: number, crackle: number): Recipe {
  return {
    duration,
    build: ({ noise, osc, lowpass }) => {
      const body = lowpass();
      const rumble = lowpass();
      const sub = osc('sine');
      let spark = 0;
      return (t) => {
        spark = noise() > 1 - crackle * 0.004 * fall(t, speed * 0.5) ? 1 : spark * 0.93;
        const blast = body(noise(), bright * fall(t, speed * 1.1) + 110) * fall(t, speed) * 2.6;
        const low = rumble(noise(), 140) * fall(t, speed * 0.55) * 3.4;
        const boom = sub(deep * (1 + 2.6 * fall(t, 16))) * fall(t, speed * 0.9) * 1.1;
        return Math.tanh((blast + low + boom + spark * noise() * 0.6) * 1.3);
      };
    },
  };
}

/** 音ごとの作り方。 */
const RECIPES: Readonly<Record<SoundId, Recipe>> = {
  laser: {
    duration: 0.17,
    build: ({ osc, noise, lowpass }) => {
      const a = osc('saw');
      const b = osc('square');
      const filter = lowpass();
      return (t) => {
        const f = 360 + 2100 * fall(t, 27);
        return filter(a(f) * 0.6 + b(f * 0.502) * 0.4 + noise() * 0.5 * fall(t, 130), 5600 * fall(t, 9) + 700) * fall(t, 17);
      };
    },
  },
  enemyShot: {
    duration: 0.32,
    build: ({ osc, lowpass }) => {
      const carrier = osc('square');
      const wobble = osc('sine');
      const filter = lowpass();
      return (t) => filter(carrier(170 + 640 * fall(t, 15) + wobble(74) * 60), 2600 * fall(t, 6) + 300) * fall(t, 11);
    },
  },
  lock: {
    duration: 0.1,
    build: ({ osc }) => {
      const a = osc('sine');
      const b = osc('sine');
      return (t) => (a(1480) + b(2960) * 0.45) * rise(t, 0.002) * fall(t, 38);
    },
  },
  lockEmpty: {
    duration: 0.16,
    build: ({ osc, lowpass }) => {
      const a = osc('square');
      const filter = lowpass();
      return (t) => filter(a(t < 0.07 ? 230 : 180), 1300) * rise(t, 0.004) * fall(t, 14);
    },
  },
  missile: {
    duration: 1,
    build: ({ noise, osc, bandpass, lowpass }) => {
      const air = bandpass();
      const low = lowpass();
      const engine = osc('saw');
      return (t) => {
        const hiss = air(noise(), 480 + 2500 * (1 - fall(t, 5)), 1.3) * 1.5;
        return (hiss + low(engine(72 + 60 * t), 320) * 0.7) * rise(t, 0.025) * fall(t, 3.1);
      };
    },
  },
  explosionSmall: explosion(0.8, 6.2, 4200, 62, 4),
  explosionMedium: explosion(1.5, 3.2, 3200, 48, 7),
  explosionLarge: explosion(3.2, 1.35, 2500, 34, 10),
  hit: {
    duration: 0.08,
    build: ({ noise, osc }) => {
      const ring = osc('square');
      let previous = 0;
      return (t) => {
        const n = noise();
        const high = n - previous;
        previous = n;
        return (high * 0.5 + ring(2140) * 0.4) * fall(t, 62);
      };
    },
  },
  armor: {
    duration: 0.24,
    build: ({ osc }) => {
      const tones = [1830, 2790, 4210].map((f) => ({ f, wave: osc('sine') }));
      return (t) => tones.reduce((sum, { f, wave }, i) => sum + wave(f) * fall(t, 20 + i * 9), 0) * 0.5;
    },
  },
  playerHit: {
    duration: 0.6,
    build: ({ noise, osc, lowpass }) => {
      const filter = lowpass();
      const low = osc('saw');
      return (t) => Math.tanh((filter(noise(), 2600 * fall(t, 6) + 180) * 3.4 + low(84 * (1 - t * 0.5)) * 0.8) * fall(t, 6.5) * 1.8);
    },
  },
  roll: {
    duration: 0.55,
    build: ({ noise, bandpass }) => {
      const air = bandpass();
      return (t) => {
        const s = Math.sin((t / 0.55) * Math.PI);
        return air(noise(), 380 + 2300 * s * s, 1.7) * s * 1.3;
      };
    },
  },
  deflect: {
    duration: 0.45,
    build: ({ osc }) => {
      const tones = [1, 1.51, 2.27, 2.94].map((ratio) => ({ ratio, wave: osc('sine') }));
      return (t) => tones.reduce((sum, { ratio, wave }, i) => sum + wave(1560 * ratio * (1 + 0.004 * Math.sin(t * 90))) * fall(t, 8 + i * 5), 0) * 0.4;
    },
  },
  boost: {
    duration: 1.2,
    build: ({ noise, osc, lowpass }) => {
      const air = lowpass();
      const body = lowpass();
      const engine = osc('saw');
      return (t) => (air(noise(), 260 + 3400 * (1 - fall(t, 6))) * 1.3 + body(engine(48 + 74 * (1 - fall(t, 4))), 520) * 0.9) * rise(t, 0.05) * fall(t, 2.5);
    },
  },
  pickup: {
    duration: 0.6,
    build: ({ osc }) => {
      const notes = [1046.5, 1318.5, 1568, 2093].map((f, i) => ({ f, start: i * 0.065, a: osc('sine'), b: osc('triangle') }));
      return (t) =>
        notes.reduce((sum, { f, start, a, b }) => {
          const local = t - start;
          return local < 0 ? sum : sum + (a(f) * 0.7 + b(f * 2) * 0.15) * rise(local, 0.004) * fall(local, 8);
        }, 0) * 0.5;
    },
  },
  select: {
    duration: 0.07,
    build: ({ osc }) => {
      const a = osc('sine');
      return (t) => a(920 + 500 * t) * rise(t, 0.002) * fall(t, 46);
    },
  },
  confirm: {
    duration: 0.36,
    build: ({ osc }) => {
      const a = osc('triangle');
      const b = osc('sine');
      return (t) => {
        const f = t < 0.08 ? 659 : 988;
        const local = t < 0.08 ? t : t - 0.08;
        return (a(f) * 0.7 + b(f * 2) * 0.25) * rise(local, 0.003) * fall(local, 9);
      };
    },
  },
  back: {
    duration: 0.2,
    build: ({ osc }) => {
      const a = osc('triangle');
      return (t) => a(t < 0.06 ? 660 : 440) * rise(t, 0.003) * fall(t, 16);
    },
  },
  warning: {
    duration: 2.8,
    build: ({ osc, lowpass }) => {
      const a = osc('saw');
      const b = osc('saw');
      const c = osc('square');
      const filter = lowpass();
      return (t) => {
        const local = t % 0.7;
        const f = 392 - 150 * clamp(local / 0.5, 0, 1);
        const gate = rise(local, 0.012) * clamp((0.56 - local) * 16, 0, 1);
        return filter(a(f) + b(f * 1.012) + c(f * 0.5) * 0.6, 2100) * gate * 0.45;
      };
    },
  },
  radio: {
    duration: 0.2,
    build: ({ noise, osc, bandpass }) => {
      const filter = bandpass();
      const beep = osc('sine');
      return (t) => filter(noise(), 1900, 2.4) * fall(t, 16) * 0.8 + beep(1320) * rise(t - 0.05, 0.004) * fall(Math.max(0, t - 0.05), 30) * 0.4;
    },
  },
  voice: {
    duration: 0.05,
    build: ({ osc, bandpass }) => {
      const a = osc('square');
      const filter = bandpass();
      return (t) => filter(a(210), 1100, 2) * rise(t, 0.004) * fall(t, 40);
    },
  },
  charge: {
    duration: 1.6,
    build: ({ osc, noise, lowpass }) => {
      const a = osc('saw');
      const b = osc('saw');
      const tremolo = osc('sine');
      const filter = lowpass();
      return (t) => {
        const p = t / 1.6;
        const f = 70 * 8 ** p;
        return filter(a(f) + b(f * 1.007) + noise() * 0.5 * p, 400 + 4200 * p * p) * (0.75 + 0.25 * tremolo(7 + 26 * p)) * (0.12 + 0.88 * p ** 1.4) * clamp((1.6 - t) * 24, 0, 1) * 0.5;
      };
    },
  },
  beam: {
    duration: 2.1,
    build: ({ osc, noise, bandpass, lowpass }) => {
      const stack = [61.7, 92.9, 124.4, 186].map((f) => ({ f, wave: osc('saw') }));
      const air = bandpass();
      const filter = lowpass();
      const flutter = osc('sine');
      return (t) => {
        const body = stack.reduce((sum, { f, wave }) => sum + wave(f), 0) * 0.34;
        const hiss = air(noise(), 1500 + 500 * flutter(37), 1.4) * 0.9;
        return Math.tanh(filter(body + hiss, 3600) * 2.2) * rise(t, 0.02) * clamp((2.1 - t) * 3.4, 0, 1);
      };
    },
  },
  gate: {
    duration: 0.9,
    build: ({ osc, noise, lowpass, bandpass }) => {
      const thump = osc('sine');
      const filter = lowpass();
      const squeal = bandpass();
      return (t) => thump(74 * (1 + fall(t, 20))) * fall(t, 9) + filter(noise(), 900) * fall(t, 12) * 2 + squeal(noise(), 1250 - 400 * t, 9) * fall(Math.abs(t - 0.35), 9) * 0.25;
    },
  },
  flyby: {
    duration: 0.9,
    build: ({ noise, osc, bandpass, lowpass }) => {
      const air = bandpass();
      const body = lowpass();
      const engine = osc('saw');
      return (t) => {
        const bell = Math.exp(-(((t - 0.36) / 0.17) ** 2));
        // 近づくときは高く、遠ざかるときは低く聞こえるようにする
        const shift = 1 / (1 + Math.exp((t - 0.38) * 17));
        return (air(noise(), 420 + 1150 * shift, 1.5) * 1.2 + body(engine(88 + 110 * shift), 900) * 0.7) * bell;
      };
    },
  },
  alarm: {
    duration: 0.5,
    build: ({ osc, lowpass }) => {
      const a = osc('square');
      const filter = lowpass();
      return (t) => {
        const local = t % 0.25;
        return filter(a(1040), 2800) * rise(local, 0.004) * clamp((0.14 - local) * 40, 0, 1) * 0.6;
      };
    },
  },
};

/** すべての効果音の名前。 */
export const SOUND_IDS = Object.keys(RECIPES) as SoundId[];

/**
 * 波形の最大値をそろえ、始まりと終わりの雑音を消す。
 * @param samples 波形。この値を書き換える
 * @param rate 1 秒あたりの標本数
 * @param peak そろえる最大値
 * @returns 渡した波形
 */
function finish(samples: Float32Array, rate: number, peak: number): Float32Array {
  const fadeIn = Math.max(1, Math.floor(rate * 0.001));
  const fadeOut = Math.max(1, Math.floor(rate * 0.01));
  let highest = 1e-6;
  for (let i = 0; i < samples.length; i++) {
    samples[i]! *= Math.min(1, i / fadeIn, (samples.length - 1 - i) / fadeOut);
    highest = Math.max(highest, Math.abs(samples[i] as number));
  }
  for (let i = 0; i < samples.length; i++) samples[i]! *= peak / highest;
  return samples;
}

/**
 * 効果音の波形を作る。
 * @param id 音の名前
 * @param rate 1 秒あたりの標本数
 * @returns 波形（-1〜1）
 */
export function renderSound(id: SoundId, rate: number): Float32Array {
  const recipe = RECIPES[id];
  const samples = new Float32Array(Math.ceil(recipe.duration * rate));
  const sample = recipe.build(createTools(rate, new Random(id.length * 7919 + id.charCodeAt(0))));
  for (let i = 0; i < samples.length; i++) samples[i] = sample(i / rate);
  return finish(samples, rate, 0.9);
}

/**
 * 途切れずに繰り返せる噴射音を作る。
 * @param rate 1 秒あたりの標本数
 * @returns 波形（-1〜1）
 */
export function renderEngineLoop(rate: number): Float32Array {
  const length = Math.floor(rate * 2);
  const overlap = Math.floor(rate * 0.25);
  const { noise, osc, lowpass } = createTools(rate, new Random(3301));
  const air = lowpass();
  const body = lowpass();
  // 2 秒でちょうど整数回振動する高さにして、つなぎ目をなくす
  const a = osc('saw');
  const b = osc('saw');
  const raw = new Float32Array(length + overlap);
  for (let i = 0; i < raw.length; i++) raw[i] = air(noise(), 520) * 2.2 + body(a(55) + b(82.5) * 0.6, 260) * 0.8;
  const samples = raw.slice(0, length);
  for (let i = 0; i < overlap; i++) {
    const t = i / overlap;
    samples[i] = (raw[i] as number) * t + (raw[length + i] as number) * (1 - t);
  }
  let highest = 1e-6;
  for (const value of samples) highest = Math.max(highest, Math.abs(value));
  for (let i = 0; i < length; i++) samples[i]! *= 0.8 / highest;
  return samples;
}

/** 打楽器の名前。 */
export type DrumId = 'kick' | 'snare' | 'hat' | 'open' | 'taiko' | 'crash' | 'tom' | 'clap';

/** 打楽器ごとの作り方。 */
const DRUMS: Readonly<Record<DrumId, Recipe>> = {
  kick: {
    duration: 0.34,
    build: ({ osc, noise }) => {
      const body = osc('sine');
      return (t) => Math.tanh(body(46 + 150 * fall(t, 38)) * fall(t, 9) * 1.9 + noise() * fall(t, 260) * 0.5);
    },
  },
  snare: {
    duration: 0.26,
    build: ({ osc, noise, bandpass }) => {
      const body = osc('triangle');
      const wires = bandpass();
      return (t) => body(186 + 60 * fall(t, 40)) * fall(t, 24) * 0.7 + wires(noise(), 2700, 0.8) * fall(t, 17) * 1.2;
    },
  },
  hat: {
    duration: 0.06,
    build: ({ noise }) => {
      let previous = 0;
      return (t) => {
        const n = noise();
        const high = n - previous;
        previous = n;
        return high * fall(t, 74);
      };
    },
  },
  open: {
    duration: 0.3,
    build: ({ noise }) => {
      let previous = 0;
      return (t) => {
        const n = noise();
        const high = n - previous;
        previous = n;
        return high * fall(t, 13);
      };
    },
  },
  taiko: {
    duration: 0.8,
    build: ({ osc, noise, lowpass }) => {
      const body = osc('sine');
      const skin = lowpass();
      return (t) => Math.tanh(body(62 + 48 * fall(t, 22)) * fall(t, 5) * 1.6 + skin(noise(), 700) * fall(t, 34) * 2.4);
    },
  },
  crash: {
    duration: 2,
    build: ({ noise, bandpass }) => {
      const a = bandpass();
      const b = bandpass();
      return (t) => {
        const n = noise();
        return (a(n, 5600, 0.9) + b(n, 3400, 1.6) * 0.7) * fall(t, 2.5) * rise(t, 0.002);
      };
    },
  },
  tom: {
    duration: 0.45,
    build: ({ osc, noise, lowpass }) => {
      const body = osc('sine');
      const skin = lowpass();
      return (t) => body(98 + 62 * fall(t, 18)) * fall(t, 8) + skin(noise(), 1200) * fall(t, 50);
    },
  },
  clap: {
    duration: 0.24,
    build: ({ noise, bandpass }) => {
      const filter = bandpass();
      return (t) => {
        const hands = [0, 0.011, 0.024].reduce((sum, start) => (t < start ? sum : sum + fall(t - start, 120)), 0);
        return filter(noise(), 1500, 1.2) * (hands * 0.6 + (t > 0.024 ? fall(t - 0.024, 20) : 0));
      };
    },
  },
};

/** すべての打楽器の名前。 */
export const DRUM_IDS = Object.keys(DRUMS) as DrumId[];

/**
 * 打楽器の波形を作る。
 * @param id 打楽器の名前
 * @param rate 1 秒あたりの標本数
 * @returns 波形（-1〜1）
 */
export function renderDrum(id: DrumId, rate: number): Float32Array {
  const recipe = DRUMS[id];
  const samples = new Float32Array(Math.ceil(recipe.duration * rate));
  const sample = recipe.build(createTools(rate, new Random(id.length * 104729 + id.charCodeAt(1))));
  for (let i = 0; i < samples.length; i++) samples[i] = sample(i / rate);
  return finish(samples, rate, 0.95);
}
