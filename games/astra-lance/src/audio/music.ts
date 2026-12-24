/**
 * 譜面を音に変える。
 *
 * 遊んでいる最中に 1 音ずつ鳴らすとスマホには重いので、
 * 読み込みの間に 1 曲分をまとめて合成し、出来上がった音を繰り返し再生する。
 *
 * ブラウザの合成処理は、まだ鳴っていない音符も含めて全部品を毎回計算する。
 * 曲全体を一度に組むと急激に遅くなるので、数小節ずつに分けて並列に合成し、
 * 余韻ごと重ね合わせて 1 曲に戻す。
 */
import type { DrumId } from './dsp';
import { DRUM_IDS, renderDrum } from './dsp';
import { midiToFrequency } from './songs';
import type { Hit, InstrumentId, Note, Song } from './songs';

/** 区切りの終わりの余韻の長さ（秒）。次の区切りの始まりに重ねる。 */
const TAIL = 2.8;
/** 一度に合成する小節数。旋律が小節をまたがないので、小節の境目で分けられる。 */
const SECTION_BARS = 4;
/** 同時に合成する区切りの数。 */
const PARALLEL = 4;

/** 楽器ごとの音量と、響きの量。 */
interface ChannelMix {
  /** 音量。 */
  readonly gain: number;
  /** 左右の位置（-1〜1）。 */
  readonly pan: number;
  /** 残響の量。 */
  readonly reverb: number;
  /** やまびこの量。 */
  readonly echo: number;
  /** 高い音を削る境目（ヘルツ）。 */
  readonly cutoff: number;
  /** 低音の太鼓に合わせて音量を下げるか。リズムがはっきりする。 */
  readonly duck: boolean;
}

/** 楽器ごとの設定。 */
const MIX: Readonly<Record<InstrumentId, ChannelMix>> = {
  pad: { gain: 0.1, pan: 0, reverb: 0.5, echo: 0, cutoff: 1500, duck: true },
  strings: { gain: 0.15, pan: -0.25, reverb: 0.35, echo: 0.08, cutoff: 3400, duck: true },
  bass: { gain: 0.34, pan: 0, reverb: 0.02, echo: 0, cutoff: 5200, duck: true },
  arp: { gain: 0.13, pan: 0.32, reverb: 0.3, echo: 0.36, cutoff: 5200, duck: true },
  lead: { gain: 0.2, pan: 0.06, reverb: 0.34, echo: 0.26, cutoff: 4200, duck: false },
  brass: { gain: 0.19, pan: -0.1, reverb: 0.4, echo: 0.06, cutoff: 6000, duck: false },
  choir: { gain: 0.3, pan: 0, reverb: 0.75, echo: 0, cutoff: 5200, duck: false },
  bell: { gain: 0.16, pan: 0.22, reverb: 0.55, echo: 0.34, cutoff: 9000, duck: false },
};

/** 打楽器ごとの音量と左右の位置。 */
const DRUM_MIX: Readonly<Record<DrumId, { readonly gain: number; readonly pan: number; readonly reverb: number }>> = {
  kick: { gain: 0.62, pan: 0, reverb: 0.02 },
  snare: { gain: 0.4, pan: 0.04, reverb: 0.16 },
  hat: { gain: 0.13, pan: 0.24, reverb: 0.03 },
  open: { gain: 0.13, pan: -0.24, reverb: 0.06 },
  taiko: { gain: 0.6, pan: 0, reverb: 0.3 },
  crash: { gain: 0.32, pan: -0.2, reverb: 0.3 },
  tom: { gain: 0.42, pan: 0.18, reverb: 0.22 },
  clap: { gain: 0.36, pan: 0, reverb: 0.26 },
};

/** すべての区切りで使い回す素材。 */
interface Materials {
  /** 残響の元になる雑音。 */
  readonly impulse: AudioBuffer;
  /** 打楽器の音。 */
  readonly drums: ReadonlyMap<DrumId, AudioBuffer>;
}

/**
 * 残響の元になる、だんだん小さくなる雑音を作る。
 * @param rate 1 秒あたりの標本数
 * @param seconds 長さ（秒）
 * @returns 雑音
 */
function createImpulse(rate: number, seconds: number): AudioBuffer {
  const length = Math.floor(rate * seconds);
  const buffer = new AudioBuffer({ length, numberOfChannels: 2, sampleRate: rate });
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // 後ろへ行くほど高い音を減らして、広い空間の響きに近づける
      smooth += (Math.random() * 2 - 1 - smooth) * (0.75 - t * 0.55);
      data[i] = smooth * (1 - t) ** 2.6;
    }
  }
  return buffer;
}

/**
 * 使い回す素材をそろえる。
 * @param song 譜面
 * @param rate 1 秒あたりの標本数
 * @returns 素材
 */
function createMaterials(song: Song, rate: number): Materials {
  const drums = new Map<DrumId, AudioBuffer>();
  const used = new Set(song.drums.map((hit) => hit.drum));
  for (const id of DRUM_IDS) {
    if (!used.has(id)) continue;
    const samples = renderDrum(id, rate);
    const buffer = new AudioBuffer({ length: samples.length, numberOfChannels: 1, sampleRate: rate });
    buffer.getChannelData(0).set(samples);
    drums.set(id, buffer);
  }
  return { impulse: createImpulse(rate, 2.2), drums };
}

/** 曲の 1 区切り分の音を組み立てる。 */
class SectionRenderer {
  /** 1 拍の長さ（秒）。 */
  private readonly beat: number;
  /** 残響への入口。 */
  private readonly reverb: GainNode;
  /** やまびこへの入口。 */
  private readonly echo: GainNode;
  /** 全体の出口。 */
  private readonly master: GainNode;
  /** 低音の太鼓に合わせて音量が下がる通り道。 */
  private readonly ducked: GainNode;
  /** この区切りの始まりの拍。 */
  private readonly start: number;

  /**
   * @param context 音の合成先
   * @param song 譜面
   * @param materials 使い回す素材
   * @param firstBar 始まりの小節
   */
  constructor(
    private readonly context: OfflineAudioContext,
    private readonly song: Song,
    private readonly materials: Materials,
    firstBar: number,
  ) {
    this.beat = 60 / song.bpm;
    this.start = firstBar * 4;
    this.master = this.gain(1, context.destination);
    this.ducked = this.gain(1, this.master);

    const convolver = context.createConvolver();
    convolver.buffer = materials.impulse;
    convolver.connect(this.gain(0.55, this.master));
    this.reverb = this.gain(1, convolver);

    // 付点 8 分音符のやまびこ
    const delay = context.createDelay(2);
    delay.delayTime.value = this.beat * 0.75;
    const feedback = this.gain(0.34, delay);
    delay.connect(feedback);
    delay.connect(this.gain(0.6, this.master));
    this.echo = this.gain(1, delay);
  }

  /**
   * 音量を変える部品を作る。
   * @param value 音量
   * @param target つなぐ先
   * @returns 部品
   */
  private gain(value: number, target: AudioNode): GainNode {
    const node = this.context.createGain();
    node.gain.value = value;
    node.connect(target);
    return node;
  }

  /**
   * 楽器の通り道を作る。
   * @param mix 楽器の設定
   * @returns 音を流し込む場所
   */
  private channel(mix: ChannelMix): AudioNode {
    const { context } = this;
    const panner = context.createStereoPanner();
    panner.pan.value = mix.pan;
    panner.connect(mix.duck ? this.ducked : this.master);
    const level = this.gain(mix.gain, panner);
    if (mix.reverb > 0) level.connect(this.gain(mix.reverb, this.reverb));
    if (mix.echo > 0) level.connect(this.gain(mix.echo, this.echo));
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = mix.cutoff;
    filter.connect(level);
    return filter;
  }

  /**
   * 発振器を鳴らす。
   * @param type 波の形
   * @param frequency 高さ（ヘルツ）
   * @param from 始まり（秒）
   * @param to 終わり（秒）
   * @param target つなぐ先
   * @param detune 高さのずれ（100 で半音）
   */
  private tone(type: OscillatorType, frequency: number, from: number, to: number, target: AudioNode, detune = 0): void {
    const oscillator = this.context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    oscillator.detune.value = detune;
    oscillator.connect(target);
    oscillator.start(from);
    oscillator.stop(to);
  }

  /**
   * 音の立ち上がりと消え方を作る。
   * @param target つなぐ先
   * @param peak 最大の音量
   * @param from 始まり（秒）
   * @param attack 立ち上がりの長さ（秒）
   * @param until 弱まり始める時刻（秒）
   * @param release 消えていく速さ（秒）
   * @returns 音を流し込む場所
   */
  private envelope(target: AudioNode, peak: number, from: number, attack: number, until: number, release: number): GainNode {
    const node = this.context.createGain();
    node.gain.setValueAtTime(0, from);
    node.gain.linearRampToValueAtTime(peak, from + attack);
    node.gain.setTargetAtTime(0, Math.max(until, from + attack), release);
    node.connect(target);
    return node;
  }

  /**
   * 音符を 1 つ鳴らす。
   * @param instrument 楽器
   * @param note 音符
   * @param target つなぐ先
   */
  private play(instrument: InstrumentId, note: Note, target: AudioNode): void {
    const from = (note.at - this.start) * this.beat;
    const until = from + note.length * this.beat;
    const f = midiToFrequency(note.pitch);
    const v = note.velocity;
    switch (instrument) {
      case 'pad': {
        const out = this.envelope(target, v, from, 0.35, until - 0.1, 0.28);
        for (const detune of [-11, 0, 9]) this.tone('sawtooth', f, from, until + 1.4, out, detune);
        break;
      }
      case 'choir': {
        // 人の声に似た響きになるよう、決まった高さだけを強く通す
        const out = this.envelope(target, v, from, 0.42, until - 0.1, 0.32);
        for (const [center, q, level] of [
          [720, 5, 0.9],
          [1180, 7, 0.55],
          [2700, 8, 0.22],
        ] as const) {
          const filter = this.context.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.value = center;
          filter.Q.value = q;
          filter.connect(this.gain(level, out));
          for (const detune of [-13, 10]) this.tone('sawtooth', f, from, until + 1.6, filter, detune);
        }
        break;
      }
      case 'strings': {
        const out = this.envelope(target, v, from, 0.008, from + 0.05, 0.075);
        for (const detune of [-8, 8]) this.tone('sawtooth', f, from, from + 0.5, out, detune);
        break;
      }
      case 'bass': {
        const out = this.envelope(target, v, from, 0.004, until - 0.03, 0.03);
        const filter = this.context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.value = 5;
        filter.frequency.setValueAtTime(1500 * v, from);
        filter.frequency.setTargetAtTime(260, from, 0.07);
        filter.connect(out);
        this.tone('sawtooth', f, from, until + 0.2, filter);
        this.tone('square', f / 2, from, until + 0.2, this.gain(0.5, filter));
        break;
      }
      case 'arp': {
        const out = this.envelope(target, v, from, 0.003, from + 0.02, 0.085);
        this.tone('square', f, from, from + 0.6, this.gain(0.42, out));
        this.tone('triangle', f, from, from + 0.6, out);
        break;
      }
      case 'lead': {
        const out = this.envelope(target, v, from, 0.022, until - 0.05, 0.075);
        for (const detune of [-7, 7]) this.tone('sawtooth', f, from, until + 0.4, out, detune);
        this.tone('square', f / 2, from, until + 0.4, this.gain(0.28, out));
        break;
      }
      case 'brass': {
        const out = this.envelope(target, v, from, 0.05, until - 0.06, 0.09);
        const filter = this.context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.value = 1;
        filter.frequency.setValueAtTime(420, from);
        filter.frequency.linearRampToValueAtTime(2900 * v + 500, from + 0.1);
        filter.frequency.setTargetAtTime(1500, from + 0.12, 0.3);
        filter.connect(out);
        for (const detune of [-12, 0, 12]) this.tone('sawtooth', f, from, until + 0.5, filter, detune);
        break;
      }
      case 'bell': {
        const out = this.envelope(target, v, from, 0.002, from + 0.01, 0.38);
        this.tone('sine', f, from, from + 2.2, out);
        this.tone('sine', f * 2.76, from, from + 0.9, this.envelope(out, 0.4, from, 0.002, from, 0.12));
        this.tone('sine', f * 5.4, from, from + 0.4, this.envelope(out, 0.2, from, 0.002, from, 0.05));
        break;
      }
    }
  }

  /**
   * 打楽器を並べる。
   * @param hits 打楽器の並び
   */
  private scheduleDrums(hits: readonly Hit[]): void {
    const { context, beat, materials } = this;
    const channels = new Map<DrumId, AudioNode>();
    for (const hit of hits) {
      const buffer = materials.drums.get(hit.drum);
      if (!buffer) continue;
      let target = channels.get(hit.drum);
      if (!target) {
        const mix = DRUM_MIX[hit.drum];
        const panner = context.createStereoPanner();
        panner.pan.value = mix.pan;
        panner.connect(this.master);
        const level = this.gain(mix.gain, panner);
        level.connect(this.gain(mix.reverb, this.reverb));
        target = level;
        channels.set(hit.drum, target);
      }
      const from = (hit.at - this.start) * beat;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(this.gain(hit.velocity, target));
      source.start(from);
      if (hit.drum === 'kick') {
        const { gain } = this.ducked;
        gain.setValueAtTime(1 - 0.45 * hit.velocity, from);
        gain.linearRampToValueAtTime(1, from + Math.min(0.2, beat * 0.24));
      }
    }
  }

  /**
   * この区切りの音を合成する。
   * @returns 余韻を含む音
   */
  render(): Promise<AudioBuffer> {
    const end = this.start + SECTION_BARS * 4;
    const inside = (item: { readonly at: number }): boolean => item.at >= this.start && item.at < end;
    for (const [instrument, notes] of Object.entries(this.song.parts) as [InstrumentId, readonly Note[]][]) {
      const here = notes.filter(inside);
      if (here.length === 0) continue;
      const target = this.channel(MIX[instrument]);
      for (const note of here) this.play(instrument, note, target);
    }
    this.scheduleDrums(this.song.drums.filter(inside));
    return this.context.startRendering();
  }
}

/**
 * 区切りの音を、曲の中の決まった位置に足す。曲の終わりを越えた余韻は、始まりに回り込ませる。
 * @param loop 曲全体の音（この値に足し込む）
 * @param section 区切りの音
 * @param offset 区切りの始まりの位置（標本数）
 */
export function mixInto(loop: Float32Array, section: Float32Array, offset: number): void {
  let position = offset % loop.length;
  for (let i = 0; i < section.length; i++) {
    loop[position]! += section[i] as number;
    position++;
    if (position === loop.length) position = 0;
  }
}

/**
 * 左右の音の最大値をそろえる。
 * @param channels 左右の音（この値を書き換える）
 * @param peak そろえる最大値
 */
export function normalize(channels: readonly Float32Array[], peak: number): void {
  let highest = 1e-6;
  for (const channel of channels) for (const value of channel) highest = Math.max(highest, Math.abs(value));
  for (const channel of channels) for (let i = 0; i < channel.length; i++) channel[i]! *= peak / highest;
}

/**
 * 音の強弱の差を整えて、小さな音量でも聴きやすくする。
 * @param channels 左右の音
 * @param rate 1 秒あたりの標本数
 * @returns 整えた音
 */
function master(channels: readonly Float32Array<ArrayBuffer>[], rate: number): Promise<AudioBuffer> {
  const length = channels[0]?.length ?? 1;
  const context = new OfflineAudioContext(2, length, rate);
  const buffer = context.createBuffer(2, length, rate);
  channels.forEach((data, i) => buffer.copyToChannel(data, i));
  const source = context.createBufferSource();
  source.buffer = buffer;
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -15;
  compressor.ratio.value = 3.2;
  compressor.attack.value = 0.006;
  compressor.release.value = 0.16;
  source.connect(compressor);
  compressor.connect(context.destination);
  source.start();
  return context.startRendering();
}

/**
 * 譜面から、途切れずに繰り返せる音を作る。
 * @param song 譜面
 * @param rate 1 秒あたりの標本数
 * @returns 音
 */
export async function renderSong(song: Song, rate: number): Promise<AudioBuffer> {
  const barLength = (4 * 60 * rate) / song.bpm;
  const loopLength = Math.round(song.bars * barLength);
  const loop = [new Float32Array(loopLength), new Float32Array(loopLength)];
  const materials = createMaterials(song, rate);
  const starts = Array.from({ length: Math.ceil(song.bars / SECTION_BARS) }, (_, i) => i * SECTION_BARS);
  const worker = async (): Promise<void> => {
    for (let bar = starts.shift(); bar !== undefined; bar = starts.shift()) {
      const context = new OfflineAudioContext(2, Math.ceil(SECTION_BARS * barLength + TAIL * rate), rate);
      const section = await new SectionRenderer(context, song, materials, bar).render();
      const offset = Math.round(bar * barLength);
      loop.forEach((channel, i) => mixInto(channel, section.getChannelData(i), offset));
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  normalize(loop, 0.95);
  const finished = await master(loop, rate);
  normalize([finished.getChannelData(0), finished.getChannelData(1)], 0.86);
  return finished;
}
