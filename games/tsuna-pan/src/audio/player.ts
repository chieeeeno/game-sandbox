/** 曲の演奏。少し先までの音を予約しながら進める。 */
import { frequency } from './score';
import type { Instrument, Song } from './songs';
import type { Synth } from './synth';

/** 鳴らす 1 つの音。 */
export interface Cue {
  /** 曲の頭からの秒数。繰り返しの 2 周目以降は、1 周ぶんずつ増える。 */
  readonly time: number;
  /** 鳴らす秒数。 */
  readonly length: number;
  readonly pitch: number;
  readonly instrument: Instrument | 'k' | 'w' | 's';
  readonly gain: number;
}

/** 8 分音符 1 つぶんの秒数。 */
export function stepSeconds(song: Song): number {
  return 30 / song.tempo;
}

/** from 秒以上 to 秒未満に鳴り始める音をすべて求める。 */
export function cuesBetween(song: Song, from: number, to: number): Cue[] {
  const step = stepSeconds(song);
  const total = song.length * step;
  const drums = song.drums.split(' ');
  const cues: Cue[] = [];
  const firstLap = Math.floor(from / total);
  const lastLap = song.loop ? Math.floor(to / total) : 0;
  for (let lap = song.loop ? firstLap : 0; lap <= lastLap; lap++) {
    const base = lap * total;
    const add = (at: number, cue: Omit<Cue, 'time'>): void => {
      const time = base + at * step;
      if (time >= from && time < to) cues.push({ ...cue, time });
    };
    for (const { instrument, gain, notes } of song.voices) {
      for (const note of notes) add(note.at, { length: note.length * step, pitch: note.pitch, instrument, gain });
    }
    for (let at = 0; at < song.length; at++) {
      const hit = drums[at % drums.length];
      if (hit === 'k' || hit === 'w' || hit === 's') add(at, { length: 0.2, pitch: 0, instrument: hit, gain: 0.5 });
    }
  }
  return cues;
}

/** 音色ごとに 1 音を鳴らす。 */
export function playCue(s: Synth, { instrument, pitch, length, gain }: Cue, delay: number): void {
  const f = frequency(pitch);
  switch (instrument) {
    case 'marimba':
      s.tone({ from: f, time: 0.5, gain: gain * 0.5, delay });
      s.tone({ from: f * 4, time: 0.09, gain: gain * 0.16, delay });
      break;
    case 'ukulele':
      s.pluck(f, gain * 0.7, delay);
      break;
    case 'whistle':
      s.tone({ type: 'triangle', from: f, time: length + 0.12, gain: gain * 0.5, delay, attack: 0.05, vibrato: [5.4, f * 0.007] });
      s.tone({ from: f * 2, time: length, gain: gain * 0.1, delay, attack: 0.06 });
      break;
    case 'bass':
      s.tone({ type: 'triangle', from: f, time: Math.min(0.9, length + 0.1), gain: gain * 0.62, delay, attack: 0.01 });
      break;
    case 'bell':
      s.tone({ from: f, time: 0.9, gain: gain * 0.42, delay });
      s.tone({ from: f * 2.76, time: 0.3, gain: gain * 0.1, delay });
      break;
    case 'k':
      s.tone({ from: 130, to: 52, time: 0.2, gain: gain * 0.5, delay });
      break;
    case 'w':
      s.tone({ type: 'triangle', from: 1080, to: 900, time: 0.05, gain: gain * 0.16, delay });
      break;
    case 's':
      s.noise({ filter: 'highpass', from: 7200, time: 0.07, gain: gain * 0.09, delay });
      break;
  }
}
