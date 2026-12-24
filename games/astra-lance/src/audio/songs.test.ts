/** 曲の譜面のテスト。 */
import { describe, expect, it } from 'vitest';
import { chordTones, composeSong, melody, midiToFrequency, noteToMidi, TRACK_IDS } from './songs';

describe('音名とコード', () => {
  it('音名を正しい高さに変える', () => {
    expect(noteToMidi('A4')).toBe(69);
    expect(noteToMidi('C4')).toBe(60);
    expect(noteToMidi('F#4')).toBe(66);
    expect(noteToMidi('Eb5')).toBe(75);
    expect(() => noteToMidi('H4')).toThrow();
    expect(midiToFrequency(69)).toBe(440);
    expect(midiToFrequency(81)).toBeCloseTo(880);
  });

  it('コードの音を正しく並べる', () => {
    expect(chordTones('C')).toEqual([0, 4, 7]);
    expect(chordTones('Em')).toEqual([4, 7, 11]);
    expect(chordTones('Bb')).toEqual([10, 2, 5]);
    expect(() => chordTones('X9')).toThrow();
  });

  it('旋律の書き間違いに気づける', () => {
    expect(melody('A4:1 -:1 B4:2', 1)).toEqual([
      { at: 4, length: 1, pitch: 69, velocity: 0.9 },
      { at: 6, length: 2, pitch: 71, velocity: 0.9 },
    ]);
    expect(() => melody('A4', 0)).toThrow();
  });
});

describe.each(TRACK_IDS)('曲 %s', (id) => {
  const song = composeSong(id);
  const beats = song.bars * 4;
  const notes = Object.values(song.parts).flat();

  it('音符が曲の長さと、聴こえる音域に収まる', () => {
    for (const note of notes) {
      expect(note.at).toBeGreaterThanOrEqual(0);
      expect(note.at + note.length).toBeLessThanOrEqual(beats + 1e-6);
      expect(note.pitch).toBeGreaterThanOrEqual(26);
      expect(note.pitch).toBeLessThanOrEqual(100);
      expect(note.velocity).toBeGreaterThan(0);
      expect(note.velocity).toBeLessThanOrEqual(1);
    }
    for (const hit of song.drums) expect(hit.at).toBeLessThan(beats);
  });

  it('伴奏が途切れる小節がない', () => {
    const covered = new Set(notes.map((note) => Math.floor(note.at / 4)));
    for (let bar = 0; bar < song.bars; bar++) expect(covered.has(bar), `${bar + 1} 小節目`).toBe(true);
  });

  it('同時に鳴る音が多すぎない', () => {
    let most = 0;
    for (let beat = 0.05; beat < beats; beat += 0.5) {
      most = Math.max(most, notes.filter((note) => note.at <= beat && note.at + note.length > beat).length);
    }
    expect(most).toBeLessThan(18);
  });

  it('旋律の終わりが小節の終わりとそろう', () => {
    for (const part of ['lead', 'brass'] as const) {
      const line = song.parts[part];
      if (!line) continue;
      for (const note of line) {
        // 小節をまたぐ音符があると、旋律の長さを数え間違えている
        const end = note.at + note.length;
        expect(Math.floor(note.at / 4), `${part} の ${note.at} 拍目`).toBe(Math.floor((end - 1e-6) / 4));
      }
    }
  });
});
