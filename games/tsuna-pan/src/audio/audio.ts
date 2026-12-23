/** 音の出力。曲と効果音の入り切り、スマホで音を出すための準備を受け持つ。 */
import type { GameEvent } from '../game/events';
import { cuesBetween, playCue, stepSeconds } from './player';
import { SONGS } from './songs';
import type { SongId } from './songs';
import * as sounds from './sounds';
import { Synth } from './synth';

/** 何秒先まで音を予約するか。画面の処理が一瞬詰まっても、曲が途切れないようにする。 */
const LOOKAHEAD = 0.4;

/** 残り時間が少ないときに、曲を何倍に速めるか。 */
const RUSH = 1.18;

/** 速めてもよい曲。 */
const HURRIED: readonly SongId[] = ['play', 'fever'];

/** 同じ瞬間に重ねて鳴らす、着地の音の上限。 */
const MAX_LANDINGS = 2;

/** 鳴らしている曲。 */
interface Playing {
  readonly id: SongId;
  readonly bus: GainNode;
  readonly synth: Synth;
  /** 曲の頭が、音声出力の時計で何秒にあたるか。 */
  origin: number;
  /** 楽譜どおりの速さを 1 とした、演奏の速さ。 */
  rate: number;
  /** どこまで予約したか。曲の頭からの、楽譜の上での秒数。 */
  scheduled: number;
}

/** 音の出力。 */
export class GameAudio {
  private context: AudioContext | null = null;
  private effects: Synth | null = null;
  private musicBus: GainNode | null = null;
  private playing: Playing | null = null;
  /** 音が出せるようになったら鳴らす曲。 */
  private wanted: SongId | null = null;
  private landings = 0;
  private rush = false;

  /**
   * @param settings 曲と効果音を鳴らすか。外で変わったら refresh を呼ぶ
   * @param createContext 音声出力の作り方。テストで差し替える
   */
  constructor(
    private readonly settings: { readonly music: boolean; readonly sound: boolean },
    private readonly createContext: () => AudioContext = () => new AudioContext(),
  ) {
    setInterval(() => this.tick(), 90);
  }

  /** 画面に触れたときに呼ぶ。ブラウザは、触れられるまで音を出させてくれない。 */
  unlock(): void {
    // 指で触れた瞬間はまだ「操作」と認められず、離したときに認められる
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    if (!this.context) {
      try {
        this.context = this.createContext();
      } catch {
        return;
      }
      const limiter = this.context.createDynamicsCompressor();
      limiter.connect(this.context.destination);
      const effectsBus = this.context.createGain();
      effectsBus.gain.value = 0.85;
      effectsBus.connect(limiter);
      this.effects = new Synth(this.context, effectsBus);
      this.musicBus = this.context.createGain();
      this.musicBus.gain.value = 0.5;
      this.musicBus.connect(limiter);
    }
    if (this.context.state !== 'running') void this.context.resume().catch(() => undefined);
    if (this.wanted) this.playSong(this.wanted);
  }

  /** 別のアプリやタブに移ったら黙り、戻ったら続ける。 */
  setHidden(hidden: boolean): void {
    if (!this.context) return;
    void (hidden ? this.context.suspend() : this.context.resume()).catch(() => undefined);
  }

  /** 曲を切り替える。同じ曲ならそのまま続ける。 */
  playSong(id: SongId): void {
    this.wanted = id;
    if (!this.context || !this.musicBus || !this.settings.music || this.playing?.id === id) return;
    this.stopSong();
    this.wanted = id;
    const bus = this.context.createGain();
    bus.connect(this.musicBus);
    this.playing = { id, bus, synth: new Synth(this.context, bus), origin: this.context.currentTime + 0.12, rate: this.rateOf(id), scheduled: 0 };
    this.tick();
  }

  /** 残り時間が少なくなったら、曲を速める。鳴っている所はそのままで、速さだけが変わる。 */
  setRush(on: boolean): void {
    this.rush = on;
    const { context, playing } = this;
    if (!context || !playing) return;
    const rate = this.rateOf(playing.id);
    if (rate === playing.rate) return;
    const position = (context.currentTime - playing.origin) * playing.rate;
    playing.rate = rate;
    playing.origin = context.currentTime - position / rate;
  }

  /** 曲を止める。 */
  stopSong(): void {
    this.wanted = null;
    if (!this.playing || !this.context) return;
    const { bus } = this.playing;
    const now = this.context.currentTime;
    bus.gain.setValueAtTime(1, now);
    bus.gain.linearRampToValueAtTime(0, now + 0.25);
    setTimeout(() => bus.disconnect(), 400);
    this.playing = null;
  }

  /** 設定が変わったときに呼ぶ。 */
  refresh(): void {
    if (this.settings.music) {
      if (this.wanted) this.playSong(this.wanted);
      return;
    }
    const { wanted } = this;
    this.stopSong();
    this.wanted = wanted;
  }

  /** 効果音を鳴らす。 */
  play(sound: (synth: Synth) => void): void {
    if (this.effects && this.settings.sound && this.context?.state === 'running') sound(this.effects);
  }

  /** ゲームの中で起きたことに合った音を鳴らす。 */
  handle(event: GameEvent): void {
    switch (event.type) {
      case 'start':
        this.play(sounds.start);
        break;
      case 'land':
        // たくさん落ちてきたときに、音が割れないようにする
        if (this.landings >= MAX_LANDINGS) break;
        this.landings++;
        this.play((s) => sounds.land(s, event.strength));
        break;
      case 'link':
        this.play((s) => sounds.link(s, event.count));
        break;
      case 'unlink':
        this.play((s) => sounds.unlink(s, event.count));
        break;
      case 'refuse':
        this.play(sounds.refuse);
        break;
      case 'pop':
        this.play((s) => sounds.pop(s, event.index));
        break;
      case 'cleared':
        if (event.count >= 5) this.play((s) => sounds.cheer(s, event.count));
        break;
      case 'bomb':
      case 'grow':
        this.play(sounds.bomb);
        break;
      case 'blast':
        this.play(sounds.blast);
        break;
      case 'extra':
        this.play(sounds.extra);
        break;
      case 'coins':
        this.play(sounds.coin);
        break;
      case 'fever':
        this.play(sounds.fever);
        this.playSong('fever');
        break;
      case 'feverEnd':
        this.playSong('play');
        break;
      case 'ready':
        this.play(sounds.ready);
        break;
      case 'cutIn':
        this.play(sounds.cutIn);
        break;
      case 'skill':
        this.play((s) => sounds.skill(s, event.skill));
        break;
      case 'shake':
        this.play(sounds.shake);
        break;
      case 'guest':
        this.play(sounds.guest);
        break;
      case 'serve':
        this.play(sounds.serve);
        break;
      case 'thanks':
        this.play(sounds.thanks);
        break;
      case 'goodbye':
        this.play(sounds.goodbye);
        break;
      case 'tick':
        this.play((s) => sounds.tick(s, event.left));
        break;
      case 'timeUp':
        this.stopSong();
        this.play(sounds.oven);
        break;
      default:
        break;
    }
  }

  private rateOf(id: SongId): number {
    return this.rush && HURRIED.includes(id) ? RUSH : 1;
  }

  private tick(): void {
    this.landings = 0;
    const { context, playing } = this;
    if (!context || !playing || context.state !== 'running') return;
    const song = SONGS[playing.id];
    const { rate } = playing;
    const now = (context.currentTime - playing.origin) * rate;
    // 長く止まっていたあとは、たまった音を一度に鳴らさずに飛ばす
    const from = Math.max(playing.scheduled, now - 0.05);
    const to = now + LOOKAHEAD * rate;
    if (to <= from) return;
    for (const cue of cuesBetween(song, from, to)) playCue(playing.synth, { ...cue, length: cue.length / rate }, Math.max(0, (cue.time - now) / rate));
    playing.scheduled = to;
    if (!song.loop && now > song.length * stepSeconds(song) + 1.5) this.stopSong();
  }
}
