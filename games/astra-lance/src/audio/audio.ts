/** ゲームの音。効果音・音楽・噴射音をまとめて受け持つ。 */
import type { TrackId } from '../game/stages/types';
import { renderEngineLoop, renderSound, SOUND_IDS } from './dsp';
import { SoundLimiter } from './limiter';
import { renderSong } from './music';
import type { AudioOutput } from './output';
import type { SoundId } from './soundIds';
import { composeSong } from './songs';

/** 再生中の音楽。 */
interface PlayingTrack {
  /** 名前。 */
  readonly id: TrackId;
  /** 音の出所。 */
  readonly source: AudioBufferSourceNode;
  /** 音量。 */
  readonly gain: GainNode;
}

/** ブラウザの音声機能を使った音の出口。 */
export class GameAudio implements AudioOutput {
  /** 音声機能。画面を触るまでは使えないので、それまでは null。 */
  private context: AudioContext | null = null;
  /** 効果音の音量。 */
  private effectsGain: GainNode | null = null;
  /** 音楽の音量。 */
  private musicGain: GainNode | null = null;
  /** 噴射音。 */
  private engine: { readonly source: AudioBufferSourceNode; readonly gain: GainNode } | null = null;
  /** 出来上がった効果音。 */
  private readonly sounds = new Map<SoundId, AudioBuffer>();
  /** 出来上がった音楽。 */
  private readonly tracks = new Map<TrackId, AudioBuffer>();
  /** 合成中の音楽。 */
  private readonly rendering = new Map<TrackId, Promise<void>>();
  /** 再生中の音楽。 */
  private playing: PlayingTrack | null = null;
  /** 流したい音楽。まだ出来ていなければ、出来しだい流す。 */
  private wanted: TrackId | null = null;
  /** 重なりすぎを防ぐ。 */
  private readonly limiter = new SoundLimiter();
  /** 音楽の音量の設定（0〜1）。 */
  private musicVolume = 0.7;
  /** 効果音の音量の設定（0〜1）。 */
  private effectsVolume = 0.8;

  /**
   * @param rate 1 秒あたりの標本数。スマホでは小さくして、メモリを節約する
   */
  constructor(private readonly rate: number) {}

  /** 効果音を作る。画面が固まらないよう、1 つずつ間を空けて計算する。 */
  async prepareEffects(): Promise<void> {
    for (const id of SOUND_IDS) {
      if (this.sounds.has(id)) continue;
      this.sounds.set(id, this.toBuffer(renderSound(id, this.rate)));
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  /**
   * 波形を再生できる形にする。
   * @param samples 波形
   * @returns 再生できる音
   */
  private toBuffer(samples: Float32Array): AudioBuffer {
    const buffer = new AudioBuffer({ length: samples.length, numberOfChannels: 1, sampleRate: this.rate });
    buffer.getChannelData(0).set(samples);
    return buffer;
  }

  /** 音を出せるようにする。ブラウザの決まりで、画面を触ったときに呼ぶ必要がある。 */
  unlock(): void {
    if (this.context) {
      if (this.context.state !== 'running' && !document.hidden) void this.context.resume().catch(() => undefined);
      return;
    }
    try {
      const context = new AudioContext({ latencyHint: 'interactive' });
      this.context = context;
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.ratio.value = 6;
      limiter.connect(context.destination);
      this.effectsGain = context.createGain();
      this.effectsGain.connect(limiter);
      this.musicGain = context.createGain();
      this.musicGain.connect(limiter);
      this.setVolumes(this.musicVolume, this.effectsVolume);
      this.startEngine(context);
      void context.resume().catch(() => undefined);
      this.syncMusic(1);
    } catch {
      // 音が使えない環境でも、音なしで遊べるようにする
      this.context = null;
    }
  }

  /**
   * 噴射音を鳴らし始める。最初は音量を 0 にしておく。
   * @param context 音声機能
   */
  private startEngine(context: AudioContext): void {
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(this.effectsGain as GainNode);
    const source = context.createBufferSource();
    source.buffer = this.toBuffer(renderEngineLoop(this.rate));
    source.loop = true;
    source.connect(gain);
    source.start();
    this.engine = { source, gain };
  }

  /**
   * 音量を変える。
   * @param music 音楽の音量（0〜1）
   * @param effects 効果音の音量（0〜1）
   */
  setVolumes(music: number, effects: number): void {
    this.musicVolume = music;
    this.effectsVolume = effects;
    if (!this.context) return;
    const now = this.context.currentTime;
    // 耳には音量の 2 乗くらいで自然に聞こえる
    this.musicGain?.gain.setTargetAtTime(music * music * 0.85, now, 0.05);
    this.effectsGain?.gain.setTargetAtTime(effects * effects, now, 0.05);
  }

  /** @inheritdoc */
  play(id: SoundId, volume: number, pan: number, pitch: number): void {
    const { context, effectsGain } = this;
    const buffer = this.sounds.get(id);
    if (!context || !effectsGain || !buffer || context.state !== 'running') return;
    if (!this.limiter.allow(id, context.currentTime, buffer.duration / pitch)) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    if (Math.abs(pan) > 0.02) {
      const panner = context.createStereoPanner();
      panner.pan.value = pan;
      gain.connect(panner);
      panner.connect(effectsGain);
    } else {
      gain.connect(effectsGain);
    }
    source.start();
  }

  /** @inheritdoc */
  playMusic(track: TrackId | null, fade = 1): void {
    this.wanted = track;
    if (track && !this.tracks.has(track)) void this.render(track);
    this.syncMusic(fade);
  }

  /**
   * 流したい音楽と、実際に流れている音楽を合わせる。
   * @param fade 切り替えにかける時間（秒）
   */
  private syncMusic(fade: number): void {
    const { context, musicGain, wanted, playing } = this;
    if (!context || !musicGain || playing?.id === wanted) return;
    const now = context.currentTime;
    if (playing) {
      playing.gain.gain.cancelScheduledValues(now);
      playing.gain.gain.setTargetAtTime(0, now, Math.max(0.05, fade / 3));
      playing.source.stop(now + fade + 0.6);
      this.playing = null;
    }
    const buffer = wanted ? this.tracks.get(wanted) : undefined;
    if (!wanted || !buffer) return;
    const gain = context.createGain();
    gain.gain.setValueAtTime(playing ? 0 : 0.6, now);
    gain.gain.linearRampToValueAtTime(1, now + Math.min(fade, 0.8));
    gain.connect(musicGain);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain);
    source.start();
    this.playing = { id: wanted, source, gain };
  }

  /** @inheritdoc */
  async prepareMusic(tracks: readonly TrackId[]): Promise<void> {
    // 使わなくなった曲を手放して、メモリを空ける
    for (const id of this.tracks.keys()) {
      if (!tracks.includes(id) && id !== this.wanted && id !== this.playing?.id) this.tracks.delete(id);
    }
    for (const id of tracks) await this.render(id);
  }

  /**
   * 曲を合成する。すでに出来ているか合成中なら、それを使う。
   * @param id 曲の名前
   */
  private render(id: TrackId): Promise<void> {
    if (this.tracks.has(id)) return Promise.resolve();
    let job = this.rendering.get(id);
    if (!job) {
      job = renderSong(composeSong(id), this.rate)
        .then((buffer) => {
          this.tracks.set(id, buffer);
          if (this.wanted === id) this.syncMusic(0.8);
        })
        .catch(() => {
          // 合成できない環境では、音楽なしで続ける
        })
        .finally(() => this.rendering.delete(id));
      this.rendering.set(id, job);
    }
    return job;
  }

  /** @inheritdoc */
  setEngine(level: number, pitch: number): void {
    if (!this.context || !this.engine) return;
    const now = this.context.currentTime;
    this.engine.gain.gain.setTargetAtTime(level * 0.34, now, 0.12);
    this.engine.source.playbackRate.setTargetAtTime(pitch, now, 0.12);
  }

  /** 画面が隠れている間、音を止める。 */
  suspend(): void {
    void this.context?.suspend().catch(() => undefined);
  }

  /** 止めていた音を戻す。 */
  resume(): void {
    void this.context?.resume().catch(() => undefined);
  }
}
