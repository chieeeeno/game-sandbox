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
    audio.playSong('spring');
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
    audio.play(sounds.pon);
    expect(context.started).toBe(0);
    settings.sound = true;
    audio.play(sounds.pon);
    expect(context.started).toBeGreaterThan(0);
  });

  it('一度にたくさん崩れても、ぶつかる音は数を絞る', () => {
    audio.unlock();
    const impact: GameEvent = { type: 'impact', x: 0, y: 0, strength: 0.8, surface: 'ground', mochi: null };
    audio.handle(impact);
    const one = context.started;
    for (let i = 0; i < 50; i++) audio.handle(impact);
    expect(context.started).toBeLessThanOrEqual(one * 4);
    pass(0.1);
    audio.handle(impact);
    expect(context.started).toBeGreaterThan(one * 4);
  });

  it('別のアプリへ移ると黙り、戻ると続きから鳴る（たまった音を一度に鳴らさない）', () => {
    audio.unlock();
    audio.playSong('snow');
    pass(1);
    audio.setHidden(true);
    const before = context.started;
    pass(20);
    expect(context.started).toBe(before);
    audio.setHidden(false);
    pass(0.1);
    expect(context.started - before).toBeLessThan(30);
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
      broken.stopSong();
    }).not.toThrow();
  });
});
