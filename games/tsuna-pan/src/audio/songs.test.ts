import { describe, expect, it } from 'vitest';
import { frequency, parsePitch, parseVoice } from './score';
import { SONGS } from './songs';

describe('楽譜の読み取り', () => {
  it('音の名前を高さに直す', () => {
    expect(parsePitch('c4')).toBe(60);
    expect(parsePitch('a4')).toBe(69);
    expect(parsePitch('f#4')).toBe(66);
    expect(parsePitch('bb3')).toBe(58);
    expect(frequency(69)).toBe(440);
    expect(frequency(57)).toBe(220);
  });

  it('のばす・休む・重ねる', () => {
    const { notes, length } = parseVoice('c4 - . e4+g4 | - . . c5', 4);
    expect(length).toBe(8);
    expect(notes).toEqual([
      { at: 0, length: 2, pitch: 60 },
      { at: 3, length: 2, pitch: 64 },
      { at: 3, length: 2, pitch: 67 },
      { at: 7, length: 1, pitch: 72 },
    ]);
  });

  it('書き間違いは、どの小節かを添えて知らせる', () => {
    expect(() => parseVoice('c4 d4 | e4', 2)).toThrow('2 小節目');
    expect(() => parseVoice('h4', 1)).toThrow('h4');
  });
});

describe.each(Object.entries(SONGS))('曲 %s', (_id, song) => {
  it('音が、曲の長さと鳴らせる高さに収まっている', () => {
    for (const { notes } of song.voices) {
      expect(notes.length).toBeGreaterThan(0);
      for (const note of notes) {
        expect(note.at + note.length).toBeLessThanOrEqual(song.length);
        expect(note.pitch).toBeGreaterThanOrEqual(36);
        expect(note.pitch).toBeLessThanOrEqual(92);
      }
    }
  });

  it('打楽器は 1 小節ぶん書いてあり、曲は小節の切れ目で終わる', () => {
    expect(song.length % song.drums.split(' ').length).toBe(0);
  });
});
