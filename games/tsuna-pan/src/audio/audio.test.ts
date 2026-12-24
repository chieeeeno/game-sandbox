import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameEvent } from '../game/events';
import { GameAudio } from './audio';
import * as sounds from './sounds';

/** 鳴らした音の数だけを数える、偽の音声出力。 */
class FakeContext {
  state: AudioContextState = 'suspended';
  currentTime = 0;
  readonly sampleRate = 8000;
  readonly destination = {};
  started = 0;

  private node(): object {
    const param = (): object => ({ value: 0, setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined });
    const node = {
      gain: param(), frequency: param(), Q: param(), playbackRate: param(),
      connect: (to: object) => to, disconnect: () => undefined,
      start: () => void this.started++, stop: () => undefined,
    };
    return node;
  }

  createGain = (): object => this.node();
  createOscillator = (): object => this.node();
  createBufferSource = (): object => this.node();
  createBiquadFilter = (): object => this.node();
  createDynamicsCompressor = (): object => this.node();
  createBuffer = (_channels: number, length: number): object => ({ getChannelData: () => new Float32Array(length) });
  resume = (): Promise<void> => {
    this.state = 'running';
    return Promise.resolve();
  };
  suspend = (): Promise<void> => {
    this.state = 'suspended';
    return Promise.resolve();
  };
}

describe('GameAudio', () => {
  const settings = { music: true, sound: true };
  let context: FakeContext;
  let audio: GameAudio;
  const pass = (seconds: number): void => {
    for (let t = 0; t < seconds; t += 0.09) {
      context.currentTime += 0.09;
      vi.advanceTimersByTime(90);
    }
  };

  beforeEach(() => {
    vi.useFakeTimers();
    Object.assign(settings, { music: true, sound: true });
    context = new FakeContext();
    audio = new GameAudio(settings, () => context as unknown as AudioContext);
  });
  afterEach(() => vi.useRealTimers());

  it('触れられるまでは黙っていて、触れたら頼まれていた曲が始まる', () => {
    audio.playSong('title');
    audio.play(sounds.press);
    expect(context.started).toBe(0);
    audio.unlock();
    pass(1);
    expect(context.started).toBeGreaterThan(3);
  });

  it('音楽を切ると止まり、入れ直すと同じ曲が戻る', () => {
    audio.unlock();
    audio.playSong('play');
    pass(1);
    settings.music = false;
    audio.refresh();
    const silent = context.started;
    pass(3);
    expect(context.started).toBe(silent);
    settings.music = true;
    audio.refresh();
    pass(1);
    expect(context.started).toBeGreaterThan(silent);
  });

  it('効果音を切ると、効果音だけが鳴らなくなる', () => {
    audio.unlock();
    settings.sound = false;
    audio.play(sounds.press);
    expect(context.started).toBe(0);
    settings.sound = true;
    audio.play(sounds.press);
    expect(context.started).toBeGreaterThan(0);
  });

  it('一度にたくさん落ちてきても、着地の音は数を絞る', () => {
    audio.unlock();
    const land: GameEvent = { type: 'land', strength: 0.8, x: 0 };
    audio.handle(land);
    const one = context.started;
    for (let i = 0; i < 50; i++) audio.handle(land);
    expect(context.started).toBeLessThanOrEqual(one * 2);
    pass(0.1);
    audio.handle(land);
    expect(context.started).toBeGreaterThan(one * 2);
  });

  it('別のアプリへ移ると黙り、戻ると続きから鳴る（たまった音を一度に鳴らさない）', () => {
    audio.unlock();
    audio.playSong('fever');
    pass(1);
    audio.setHidden(true);
    const before = context.started;
    pass(20);
    expect(context.started).toBe(before);
    audio.setHidden(false);
    pass(0.1);
    expect(context.started - before).toBeLessThan(30);
  });

  it('フィーバーの間だけ曲が変わり、時間切れで止まる', () => {
    audio.unlock();
    const played = vi.spyOn(audio, 'playSong');
    audio.handle({ type: 'fever' });
    audio.handle({ type: 'feverEnd' });
    expect(played.mock.calls).toEqual([['fever'], ['play']]);
    audio.handle({ type: 'timeUp' });
    pass(1);
    const silent = context.started;
    pass(3);
    expect(context.started).toBe(silent);
  });

  it('ラストスパートでは曲が速くなり、終わると元の速さに戻る。題名の曲は変わらない', () => {
    // 10 秒の間に、楽譜の上で何秒ぶん進むか
    const speed = (id: 'play' | 'title', rush: boolean): number => {
      const at = (): number => (audio as unknown as { playing: { scheduled: number } }).playing.scheduled;
      audio.playSong(id);
      audio.setRush(rush);
      pass(1);
      const [before, start] = [at(), context.currentTime];
      pass(10);
      return (at() - before) / (context.currentTime - start);
    };
    audio.unlock();
    expect([speed('play', false), speed('play', true), speed('play', false), speed('title', true)].map((v) => Number(v.toFixed(2)))).toEqual([1, 1.18, 1, 1]);
  });

  it('速さを変えても、音が抜けたり、同じ所をもう一度鳴らしたりしない', () => {
    const count = (change: boolean): number => {
      context.started = 0;
      audio.stopSong();
      audio.setRush(false);
      audio.playSong('play');
      // どちらも、曲のちょうど同じ所まで進める
      const { origin } = (audio as unknown as { playing: { origin: number } }).playing;
      pass(2);
      if (change) audio.setRush(true);
      const playing = (): { origin: number; rate: number; scheduled: number } => (audio as unknown as { playing: { origin: number; rate: number; scheduled: number } }).playing;
      while (playing().scheduled < 12) pass(0.05);
      expect(playing().origin).toBeGreaterThanOrEqual(origin);
      return context.started / playing().scheduled;
    };
    audio.unlock();
    expect(count(true)).toBeCloseTo(count(false), 0);
  });

  it('音を出せない端末でも、ゲームは止まらない', () => {
    const broken = new GameAudio(settings, () => {
      throw new Error('音が出せない');
    });
    expect(() => {
      broken.playSong('title');
      broken.unlock();
      broken.play(sounds.press);
      broken.setHidden(true);
      broken.setRush(true);
      broken.stopSong();
    }).not.toThrow();
  });
});
