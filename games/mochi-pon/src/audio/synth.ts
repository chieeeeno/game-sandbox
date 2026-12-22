/** 音の部品。発振器と雑音を組み合わせて、短い音を作る。 */

/** 音程のある音。 */
export interface Tone {
  readonly type?: OscillatorType;
  /** 始まりの周波数。 */
  readonly from: number;
  /** 終わりの周波数。省略すると変わらない。 */
  readonly to?: number;
  /** 鳴り終わるまでの秒数。 */
  readonly time: number;
  readonly gain: number;
  /** 鳴り始めるまでの秒数。 */
  readonly delay?: number;
  /** 立ち上がりの秒数。 */
  readonly attack?: number;
  /** ふるえの速さと深さ（ヘルツ）。 */
  readonly vibrato?: readonly [number, number];
}

/** 雑音。 */
export interface Noise {
  readonly filter: BiquadFilterType;
  readonly from: number;
  readonly to?: number;
  readonly q?: number;
  readonly time: number;
  readonly gain: number;
  readonly delay?: number;
  readonly attack?: number;
}

/** 1 つの音声出力につき 1 つ作る、音の部品箱。 */
export class Synth {
  private readonly noiseBuffer: AudioBuffer;

  constructor(readonly context: BaseAudioContext, private readonly output: AudioNode) {
    this.noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  /** 音程のある音を鳴らす。 */
  tone({ type = 'sine', from, to = from, time, gain, delay = 0, attack = 0.004, vibrato }: Tone): void {
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + time);
    if (vibrato) {
      const lfo = this.context.createOscillator();
      const depth = this.context.createGain();
      lfo.frequency.value = vibrato[0];
      depth.gain.value = vibrato[1];
      lfo.connect(depth).connect(oscillator.frequency);
      lfo.start(start);
      lfo.stop(start + time);
    }
    oscillator.connect(this.envelope(start, attack, time, gain));
    oscillator.start(start);
    oscillator.stop(start + time + 0.02);
  }

  /** 雑音を鳴らす。 */
  noise({ filter, from, to = from, q = 1, time, gain, delay = 0, attack = 0.002 }: Noise): void {
    const start = this.context.currentTime + delay;
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const biquad = this.context.createBiquadFilter();
    biquad.type = filter;
    biquad.Q.value = q;
    biquad.frequency.setValueAtTime(from, start);
    biquad.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + time);
    source.connect(biquad).connect(this.envelope(start, attack, time, gain));
    source.start(start, Math.random() * 0.5);
    source.stop(start + time + 0.02);
  }

  /** 弦をはじいたような音を鳴らす。 */
  pluck(frequency: number, gain: number, delay = 0): void {
    this.string ??= plucked(this.context);
    const start = this.context.currentTime + delay;
    const source = this.context.createBufferSource();
    source.buffer = this.string;
    source.playbackRate.value = frequency / STRING_PITCH;
    source.connect(this.envelope(start, 0.002, 1.5, gain));
    source.start(start);
    source.stop(start + 1.5);
  }

  private string: AudioBuffer | null = null;

  private envelope(start: number, attack: number, time: number, gain: number): GainNode {
    const node = this.context.createGain();
    node.gain.setValueAtTime(0.0001, start);
    node.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, start + time);
    node.connect(this.output);
    return node;
  }
}

/** あらかじめ作っておく弦の音の高さ。 */
const STRING_PITCH = 220;

/** 雑音を輪の中で少しずつ丸めていくと、弦をはじいた音になる（Karplus-Strong 法）。 */
function plucked(context: BaseAudioContext): AudioBuffer {
  const { sampleRate } = context;
  const buffer = context.createBuffer(1, Math.round(sampleRate * 2.4), sampleRate);
  const data = buffer.getChannelData(0);
  const loop = Array.from({ length: Math.round(sampleRate / STRING_PITCH) }, () => Math.random() * 2 - 1);
  let previous = 0;
  for (let i = 0; i < data.length; i++) {
    const at = i % loop.length;
    const value = loop[at]!;
    loop[at] = (value * 0.5 + previous * 0.5) * 0.996;
    previous = value;
    data[i] = value;
  }
  return buffer;
}
