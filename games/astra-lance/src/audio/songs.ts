/**
 * 曲の譜面。
 *
 * コード進行と旋律を短い文字で書き、音符の並びに展開する。
 * 主題となる旋律を、ステージや結末で調や速さを変えて何度も登場させている。
 */
import type { TrackId } from '../game/stages/types';
import type { DrumId } from './dsp';

/** 楽器の名前。 */
export type InstrumentId = 'pad' | 'strings' | 'bass' | 'arp' | 'lead' | 'brass' | 'choir' | 'bell';

/** 音符。時刻と長さは拍で表す。 */
export interface Note {
  /** 始まる拍。 */
  readonly at: number;
  /** 長さ（拍）。 */
  readonly length: number;
  /** 音の高さ（MIDI 番号）。 */
  readonly pitch: number;
  /** 強さ（0〜1）。 */
  readonly velocity: number;
}

/** 打楽器の 1 打。 */
export interface Hit {
  /** 始まる拍。 */
  readonly at: number;
  /** 打楽器の名前。 */
  readonly drum: DrumId;
  /** 強さ（0〜1）。 */
  readonly velocity: number;
}

/** 曲。 */
export interface Song {
  /** 1 分あたりの拍数。 */
  readonly bpm: number;
  /** 長さ（小節）。最後まで来たら最初に戻る。 */
  readonly bars: number;
  /** 楽器ごとの音符。 */
  readonly parts: Readonly<Partial<Record<InstrumentId, readonly Note[]>>>;
  /** 打楽器。 */
  readonly drums: readonly Hit[];
}

/** 音名と、ハ音からの半音の数。 */
const PITCH_CLASS: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/**
 * 音名を MIDI 番号に変える。
 * @param name 音名（例：F#4、Eb5）
 * @returns MIDI 番号
 */
export function noteToMidi(name: string): number {
  const match = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!match) throw new Error(`音名が正しくありません: ${name}`);
  const [, letter, accidental, octave] = match as unknown as [string, string, string, string];
  return (Number(octave) + 1) * 12 + (PITCH_CLASS[letter] as number) + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0);
}

/**
 * MIDI 番号を周波数に変える。
 * @param midi MIDI 番号
 * @returns 周波数（ヘルツ）
 */
export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/**
 * コード名を、根音から順に並べた音の種類に変える。
 * @param name コード名（例：Em、C、F#m、Gsus）
 * @returns 根音・3 度・5 度（0〜11）
 */
export function chordTones(name: string): [number, number, number] {
  const match = /^([A-G][#b]?)(m|sus)?$/.exec(name);
  if (!match) throw new Error(`コード名が正しくありません: ${name}`);
  const root = (noteToMidi(`${match[1]}4`) + 120) % 12;
  const third = match[2] === 'm' ? 3 : match[2] === 'sus' ? 5 : 4;
  return [root, (root + third) % 12, (root + 7) % 12];
}

/**
 * 音の種類を、指定した音域の中の高さにする。
 * @param tone 音の種類（0〜11）
 * @param lowest 音域の最も低い音（MIDI 番号）
 * @returns MIDI 番号
 */
function placeAbove(tone: number, lowest: number): number {
  return lowest + ((((tone - lowest) % 12) + 12) % 12);
}

/**
 * 空白で区切ったコード進行を配列にする。
 * @param text コード進行（1 つが 1 小節）
 * @returns コード名の一覧
 */
function progression(text: string): string[] {
  return text.trim().split(/\s+/);
}

/**
 * 旋律を音符に変える。「音名:長さ」を空白で区切り、休符は「-:長さ」と書く。
 * @param text 旋律
 * @param startBar 始まる小節
 * @param velocity 強さ
 * @param transpose 移調する半音の数
 * @returns 音符
 */
export function melody(text: string, startBar: number, velocity = 0.9, transpose = 0): Note[] {
  const notes: Note[] = [];
  let at = startBar * 4;
  for (const token of text.trim().split(/\s+/)) {
    const [name, length] = token.split(':') as [string, string];
    const beats = Number(length);
    if (!(beats > 0)) throw new Error(`長さが正しくありません: ${token}`);
    if (name !== '-') notes.push({ at, length: beats, pitch: noteToMidi(name) + transpose, velocity });
    at += beats;
  }
  return notes;
}

/**
 * コードを長く伸ばす伴奏を作る。
 * @param chords コード進行
 * @param startBar 始まる小節
 * @param lowest 最も低い音
 * @param velocity 強さ
 * @returns 音符
 */
function sustain(chords: readonly string[], startBar: number, lowest: number, velocity: number): Note[] {
  return chords.flatMap((chord, bar) =>
    chordTones(chord).map((tone) => ({ at: (startBar + bar) * 4, length: 4, pitch: placeAbove(tone, lowest), velocity })),
  );
}

/**
 * 決まったリズムで根音を刻む低音を作る。
 *
 * リズムは 1 小節を 16 に分けた文字で書く。x は根音、o は 1 オクターブ上、5 は 5 度上。
 * @param chords コード進行
 * @param startBar 始まる小節
 * @param rhythm リズム
 * @param velocity 強さ
 * @returns 音符
 */
function bassline(chords: readonly string[], startBar: number, rhythm: string, velocity: number): Note[] {
  return chords.flatMap((chord, bar) => {
    const [root] = chordTones(chord);
    const base = placeAbove(root, 28);
    return [...rhythm].flatMap((mark, step) => {
      if (mark === '.') return [];
      const pitch = mark === 'o' ? base + 12 : mark === '5' ? base + 7 : base;
      return [{ at: (startBar + bar) * 4 + step / 4, length: 0.24, pitch, velocity: velocity * (step % 4 === 0 ? 1 : 0.82) }];
    });
  });
}

/**
 * コードの音を順に鳴らす分散和音を作る。
 *
 * 並びは 0〜5 の数字で書く。0・1・2 が低い 3 音、3・4・5 が 1 オクターブ上の 3 音。点は休み。
 * @param chords コード進行
 * @param startBar 始まる小節
 * @param pattern 並び（1 小節を等分する）
 * @param lowest 最も低い音
 * @param velocity 強さ
 * @returns 音符
 */
function arpeggio(chords: readonly string[], startBar: number, pattern: string, lowest: number, velocity: number): Note[] {
  const step = 4 / pattern.length;
  return chords.flatMap((chord, bar) => {
    const tones = chordTones(chord)
      .map((tone) => placeAbove(tone, lowest))
      .sort((a, b) => a - b);
    return [...pattern].flatMap((mark, i) => {
      if (mark === '.') return [];
      const index = Number(mark);
      const pitch = (tones[index % 3] as number) + Math.floor(index / 3) * 12;
      return [{ at: (startBar + bar) * 4 + i * step, length: step, pitch, velocity: velocity * (i % 4 === 0 ? 1 : 0.8) }];
    });
  });
}

/**
 * 打楽器のリズムを作る。1 小節を 16 に分け、X は強く、x は普通、o は弱く打つ。
 * @param rows 打楽器ごとのリズム
 * @param startBar 始まる小節
 * @param bars 繰り返す小節数
 * @returns 打楽器の並び
 */
function beat(rows: Readonly<Partial<Record<DrumId, string>>>, startBar: number, bars: number): Hit[] {
  const strength: Readonly<Record<string, number>> = { X: 1, x: 0.75, o: 0.42 };
  return Object.entries(rows).flatMap(([drum, pattern]) =>
    Array.from({ length: bars }, (_, bar) =>
      [...pattern].flatMap((mark, step) => {
        const velocity = strength[mark];
        return velocity === undefined ? [] : [{ at: (startBar + bar) * 4 + step / 4, drum: drum as DrumId, velocity }];
      }),
    ).flat(),
  );
}

/** 主題の旋律（ホ短調、8 小節）。ほかの曲では移調して使う。 */
const THEME_MINOR = `
  E4:1.5 F#4:0.5 G4:1 B4:1
  C5:2 B4:1 G4:1
  D5:2.5 C5:0.5 B4:1
  A4:3 F#4:1
  E4:1.5 F#4:0.5 G4:1 B4:1
  E5:2 D5:1 C5:1
  B4:1 C5:1 E5:1 A4:1
  B4:3 D#5:1`;

/** 主題の旋律を長調にしたもの（ト長調、8 小節）。 */
const THEME_MAJOR = `
  G4:1.5 A4:0.5 B4:1 D5:1
  E5:2 D5:1 B4:1
  G5:2.5 F#5:0.5 E5:1
  D5:3 B4:1
  G4:1.5 A4:0.5 B4:1 D5:1
  E5:2 G5:1 F#5:1
  E5:1 D5:1 C5:1 E5:1
  D5:3 -:1`;

/**
 * タイトルの曲。静かに主題を聴かせる。
 * @returns 曲
 */
function titleSong(): Song {
  const chords = progression('Em C G D Em C Am B Em C G D Em C Am B');
  return {
    bpm: 80,
    bars: 16,
    parts: {
      pad: sustain(chords, 0, 52, 0.7),
      choir: sustain(chords.slice(8), 8, 57, 0.5),
      bass: chords.map((chord, bar) => ({ at: bar * 4, length: 3.8, pitch: placeAbove(chordTones(chord)[0], 28), velocity: 0.62 })),
      bell: arpeggio(chords, 0, '0.1.2.3.', 64, 0.5),
      brass: melody(THEME_MINOR, 8, 0.62),
      lead: melody(THEME_MINOR, 0, 0.42),
    },
    drums: beat({ taiko: 'o.......o.......' }, 8, 8),
  };
}

/**
 * ステージ 1 の曲。冒険の始まりを感じさせる、疾走感のある曲。
 * @returns 曲
 */
function stage1Song(): Song {
  const intro = progression('Em Em C D Em Em C B');
  const verse = progression('Em C G D Em C Am B');
  const bridge = progression('C D Em G C D B B');
  const all = [...intro, ...verse, ...bridge, ...verse];
  return {
    bpm: 138,
    bars: 32,
    parts: {
      pad: sustain(all, 0, 52, 0.55),
      bass: [
        ...bassline(intro, 0, 'x.xx.xx.x.xx.xo.', 0.85),
        ...bassline(verse, 8, 'x.xx.xx.x.xx.xo.', 0.9),
        ...bassline(bridge, 16, 'x...x...x...x.5.', 0.85),
        ...bassline(verse, 24, 'xxoxxxoxxxoxxxox', 0.9),
      ],
      arp: [
        ...arpeggio(intro, 0, '0123432101234321', 64, 0.6),
        ...arpeggio(verse, 8, '0.2.3.2.0.2.3.2.', 64, 0.45),
        ...arpeggio(bridge, 16, '0123451234512345', 60, 0.55),
        ...arpeggio(verse, 24, '0123432101234321', 64, 0.5),
      ],
      strings: [
        ...arpeggio(intro.slice(4), 4, '0.00.0.00.00.0.0', 52, 0.6),
        ...arpeggio(verse, 24, '0.00.0.00.00.0.0', 52, 0.6),
      ],
      lead: [
        ...melody(THEME_MINOR, 8, 0.85),
        ...melody(
          `E5:1 D5:0.5 C5:0.5 G4:2 F#5:1 E5:0.5 D5:0.5 A4:2 G5:1.5 F#5:0.5 E5:1 B4:1 D5:3 B4:1
           E5:1 D5:0.5 C5:0.5 G4:2 F#5:1 E5:0.5 D5:0.5 A5:2 F#5:2 D#5:2 B4:4`,
          16,
          0.85,
        ),
        ...melody(THEME_MINOR, 24, 0.85, 12),
      ],
      brass: melody(THEME_MINOR, 24, 0.7),
    },
    drums: [
      ...beat({ kick: 'X.......x.......', hat: 'x.x.x.x.x.x.x.x.' }, 0, 4),
      ...beat({ kick: 'X...x...x...x...', snare: '....x.......x...', hat: 'xoxoxoxoxoxoxoxo' }, 4, 12),
      ...beat({ taiko: 'X..x..x.X..x..x.', hat: 'x...x...x...x...' }, 16, 6),
      ...beat({ taiko: 'X.x.X.x.X.x.X.x.', snare: 'o.o.o.o.x.x.X.X.' }, 22, 2),
      ...beat({ kick: 'X...x..xx...x...', snare: '....X.......X..o', hat: 'xoxoxoxoxoxoxoxo' }, 24, 7),
      ...beat({ kick: 'X...x...X.......', tom: '........x.xxx.xx', snare: '....X.......X.XX' }, 31, 1),
      ...beat({ crash: 'X...............' }, 4, 1),
      ...beat({ crash: 'X...............' }, 8, 1),
      ...beat({ crash: 'X...............' }, 24, 1),
    ],
  };
}

/**
 * ステージ 2 の曲。艦隊戦らしい、行進曲のように力強い曲。
 * @returns 曲
 */
function stage2Song(): Song {
  const intro = progression('Cm Cm Ab Bb Cm Cm Ab G');
  const verse = progression('Cm Ab Eb Bb Cm Ab Fm G');
  const bridge = progression('Fm G Ab Bb Fm G Ab G');
  const all = [...intro, ...verse, ...bridge, ...verse];
  const march = `
    C5:1 G4:0.5 C5:0.5 D5:1 Eb5:1  C5:2 Ab4:1 C5:1  Bb4:1.5 C5:0.5 Bb4:1 G4:1  F4:2 Bb4:1 D5:1
    Eb5:1.5 D5:0.5 C5:1 G4:1  Ab4:1 C5:1 Eb5:2  F5:1.5 Eb5:0.5 D5:1 C5:1  D5:2 B4:2`;
  return {
    bpm: 150,
    bars: 32,
    parts: {
      pad: sustain(all, 0, 51, 0.5),
      bass: [
        ...bassline(intro, 0, 'x.x.xxx.x.x.xxx.', 0.9),
        ...bassline(verse, 8, 'x.x.xxx.x.x.xxx.', 0.9),
        ...bassline(bridge, 16, 'x..x..x.x..x..x.', 0.9),
        ...bassline(verse, 24, 'xxxxxxxxxxxxxxxx', 0.85),
      ],
      strings: [
        ...arpeggio(intro, 0, '0.0120.00.01210.', 55, 0.7),
        ...arpeggio(verse, 8, '0.0120.00.01210.', 55, 0.62),
        ...arpeggio(bridge, 16, '0123210123432123', 55, 0.62),
        ...arpeggio(verse, 24, '0.0120.00.01210.', 55, 0.7),
      ],
      brass: [
        ...melody('C4:3 Eb4:1 D4:2 G3:2 Ab3:2 C4:2 Bb3:3 D4:1 C4:3 Eb4:1 G4:2 D4:2 Eb4:2 C4:2 B3:4', 0, 0.62),
        ...melody(march, 8, 0.85),
        ...melody(march, 24, 0.9),
      ],
      lead: [
        ...melody(
          `Ab4:1 C5:1 F5:2 G5:1.5 F5:0.5 D5:1 B4:1 C5:1 Eb5:1 Ab5:2 Bb5:1.5 Ab5:0.5 F5:1 D5:1
           Ab4:1 C5:1 F5:2 G5:1.5 F5:0.5 D5:1 B4:1 Ab5:2 G5:1 F5:1 G5:4`,
          16,
          0.85,
        ),
        ...melody(march, 24, 0.7, 12),
      ],
      choir: sustain(bridge, 16, 60, 0.5),
    },
    drums: [
      ...beat({ kick: 'X...x...X...x...', snare: 'x.xxx.x.x.xxx.xx', hat: 'x.x.x.x.x.x.x.x.' }, 0, 8),
      ...beat({ kick: 'X..x..x.X..x..x.', snare: '....X..o....X.oo', hat: 'xoxoxoxoxoxoxoxo' }, 8, 8),
      ...beat({ kick: 'X...x...X...x...', taiko: 'X..x..x.X..x..x.', hat: 'x.x.x.x.x.x.x.x.' }, 16, 7),
      ...beat({ snare: 'x.x.x.x.xxxxXXXX', tom: 'x...x...x.x.x.x.' }, 23, 1),
      ...beat({ kick: 'X.x.X.x.X.x.X.x.', snare: '....X.......X..x', hat: 'xoxoxoxoxoxoxoxo' }, 24, 8),
      ...[0, 8, 16, 24].flatMap((bar) => beat({ crash: 'X...............' }, bar, 1)),
    ],
  };
}

/**
 * ステージ 3 の曲。敵の要塞の奥へ進む、不穏で機械的な曲。
 * @returns 曲
 */
function stage3Song(): Song {
  const a = progression('F#m F#m G F#m F#m F#m D C#');
  const b = progression('Bm D A E Bm D C# C#');
  const all = [...a, ...a, ...b, ...a];
  const drift = 'F#5:3 G5:1 F#5:2 C#5:2 D5:3 E5:1 C#5:4 F#5:3 A5:1 G#5:2 F#5:2 F#5:1 E5:1 D5:2 C#5:4';
  return {
    bpm: 128,
    bars: 32,
    parts: {
      pad: sustain(all, 0, 49, 0.6),
      choir: [...sustain(a, 8, 54, 0.55), ...sustain(b, 16, 57, 0.6)],
      bass: [
        ...bassline(a, 0, 'x.xxx.x.x.xxx.xo', 0.95),
        ...bassline(a, 8, 'x.xxx.x.x.xxx.xo', 0.95),
        ...bassline(b, 16, 'x.x.x.x.x.x.x.xo', 0.9),
        ...bassline(a, 24, 'xxxoxxxoxxxoxxxo', 0.95),
      ],
      bell: [...arpeggio(a, 0, '3..4..5.3..4..5.', 66, 0.5), ...arpeggio(a, 24, '3..4..5.3..4..5.', 66, 0.5)],
      arp: [...arpeggio(a, 8, '0102010301020103', 54, 0.5), ...arpeggio(b, 16, '0123210123432101', 59, 0.55)],
      lead: [
        ...melody(drift, 8, 0.7),
        ...melody(
          'B4:1 D5:1 F#5:2 A5:1.5 G5:0.5 F#5:1 D5:1 E5:3 C#5:1 B4:2 G#4:2 B4:1 D5:1 F#5:2 D5:1 F#5:1 A5:2 G#5:4 F5:4',
          16,
          0.8,
        ),
      ],
      brass: [...melody(drift, 24, 0.72, -12), ...melody('F#3:4 F#3:4 G3:4 F#3:4 F#3:4 F#3:4 D3:4 C#3:4', 0, 0.6)],
    },
    drums: [
      ...beat({ kick: 'X.....x.x.......', clap: '........x.......', hat: 'x.o.x.o.x.o.x.oo' }, 0, 8),
      ...beat({ kick: 'X...X...X...X...', clap: '....x.......x...', hat: 'xoxoxoxoxoxoxoxo', open: '..x...x...x...x.' }, 8, 8),
      ...beat({ kick: 'X...X...X...X...', snare: '....X.......X...', taiko: 'X......xX......x', hat: 'xoxoxoxoxoxoxoxo' }, 16, 8),
      ...beat({ kick: 'X..xX..xX..xX..x', snare: '....X.......X..o', hat: 'xoxoxoxoxoxoxoxo' }, 24, 8),
      ...[8, 16, 24].flatMap((bar) => beat({ crash: 'X...............' }, bar, 1)),
    ],
  };
}

/**
 * ボス戦の曲。速く激しい。
 * @returns 曲
 */
function bossSong(): Song {
  const a = progression('Dm Dm Bb A Dm Eb Gm A');
  const b = progression('Gm Dm Eb Bb Gm Dm A A');
  const all = [...a, ...a, ...b, ...a];
  const hook = `
    D5:0.75 D5:0.25 F5:0.5 E5:0.5 D5:1 A4:1  D5:0.75 D5:0.25 F5:0.5 G5:0.5 A5:2
    Bb5:1.5 A5:0.5 F5:1 D5:1  E5:1.5 F5:0.5 E5:1 C#5:1
    D5:0.75 D5:0.25 F5:0.5 E5:0.5 D5:1 A4:1  Eb5:1.5 G5:0.5 Bb5:2
    A5:1 G5:1 F5:0.5 E5:0.5 D5:1  C#5:2 E5:1 A5:1`;
  return {
    bpm: 164,
    bars: 32,
    parts: {
      pad: sustain(all, 0, 50, 0.5),
      bass: [
        ...bassline(a, 0, 'xxxxxxxxxxxxxxox', 0.95),
        ...bassline(a, 8, 'xxxxxxxxxxxxxxox', 0.95),
        ...bassline(b, 16, 'x.xxx.xxx.xxx.xx', 0.95),
        ...bassline(a, 24, 'xxxxxxxxxxxxxxox', 0.95),
      ],
      strings: [
        ...arpeggio(a, 0, '0010002000100121', 50, 0.75),
        ...arpeggio(a, 8, '0010002000100121', 50, 0.62),
        ...arpeggio(b, 16, '0123454301234543', 50, 0.65),
        ...arpeggio(a, 24, '0010002000100121', 62, 0.65),
      ],
      brass: [
        ...melody('D4:3 -:1 D4:1 F4:1 E4:2 Bb3:4 A3:3 C#4:1 D4:3 -:1 Eb4:3 -:1 G4:2 F4:2 E4:4', 0, 0.8),
        ...melody(hook, 24, 0.8, -12),
      ],
      lead: [
        ...melody(hook, 8, 0.9),
        ...melody(
          'Bb5:1.5 A5:0.5 G5:2 F5:1.5 E5:0.5 D5:2 Eb5:1.5 F5:0.5 G5:2 F5:3 D5:1 Bb5:1.5 A5:0.5 G5:2 A5:1.5 G5:0.5 F5:2 E5:4 C#5:2 E5:2',
          16,
          0.85,
        ),
        ...melody(hook, 24, 0.9),
      ],
      choir: [...sustain(b, 16, 57, 0.65), ...sustain(a, 24, 57, 0.5)],
    },
    drums: [
      ...beat({ kick: 'X.x.x.x.X.x.x.x.', snare: '....X.......X...', hat: 'xoxoxoxoxoxoxoxo', taiko: 'X.......X..x..x.' }, 0, 8),
      ...beat({ kick: 'X.xxX.x.X.xxX.x.', snare: '....X..o....X.o.', hat: 'xoxoxoxoxoxoxoxo' }, 8, 8),
      ...beat({ kick: 'X...X...X...X...', taiko: 'X..x..x.X..x.xx.', snare: '....X.......X...', open: '..x...x...x...x.' }, 16, 7),
      ...beat({ kick: 'X...X...X...X...', snare: 'x.x.x.x.xxxxXXXX', tom: 'x..x..x.x.x.x.x.' }, 23, 1),
      ...beat({ kick: 'X.xxX.x.X.xxX.x.', snare: '....X..o....X.oo', hat: 'xoxoxoxoxoxoxoxo' }, 24, 8),
      ...[0, 8, 16, 24].flatMap((bar) => beat({ crash: 'X...............' }, bar, 1)),
    ],
  };
}

/**
 * 最終決戦の曲。主題が、合唱とともに短調で帰ってくる。
 * @returns 曲
 */
function finalSong(): Song {
  const verse = progression('Am F C G Am F Dm E');
  const lift = progression('F G Am C F G E E');
  const all = [...verse, ...verse, ...lift, ...verse];
  return {
    bpm: 170,
    bars: 32,
    parts: {
      pad: sustain(all, 0, 52, 0.55),
      choir: sustain(all, 0, 57, 0.72),
      bass: [
        ...bassline(verse, 0, 'x..x..x.x..x..x.', 0.95),
        ...bassline(verse, 8, 'xxxxxxxxxxxxxxox', 0.95),
        ...bassline(lift, 16, 'x.xxx.xxx.xxx.xx', 0.95),
        ...bassline(verse, 24, 'xxoxxxoxxxoxxxox', 0.95),
      ],
      strings: [
        ...arpeggio(verse, 0, '0121012101210121', 57, 0.7),
        ...arpeggio(verse, 8, '0123454301234543', 57, 0.62),
        ...arpeggio(lift, 16, '0123454301234543', 57, 0.66),
        ...arpeggio(verse, 24, '0123454301234543', 57, 0.7),
      ],
      brass: [...melody(THEME_MINOR, 8, 0.85, 5), ...melody(THEME_MINOR, 24, 0.9, 5)],
      lead: [
        ...melody(
          'A5:1.5 G5:0.5 F5:1 C5:1 B4:1 D5:1 G5:2 E5:1.5 D5:0.5 C5:1 A4:1 G5:3 E5:1 A5:1.5 G5:0.5 F5:1 C5:1 B4:1 D5:1 G5:2 G#5:4 B5:4',
          16,
          0.9,
        ),
        ...melody(THEME_MINOR, 24, 0.8, 17),
      ],
      bell: arpeggio(verse, 0, '3...4...5...4...', 69, 0.45),
    },
    drums: [
      ...beat({ taiko: 'X..x..x.X..x..x.', kick: 'X.......X.......', hat: 'x.x.x.x.x.x.x.x.' }, 0, 8),
      ...beat({ kick: 'X.xxX.xxX.xxX.xx', snare: '....X.......X..o', hat: 'xoxoxoxoxoxoxoxo' }, 8, 8),
      ...beat({ kick: 'X...X...X...X...', taiko: 'X.xxX.xxX.xxX.xx', snare: '....X.......X...' }, 16, 7),
      ...beat({ snare: 'xxxxxxxxXXXXXXXX', tom: 'x.x.x.x.x.x.x.x.' }, 23, 1),
      ...beat({ kick: 'XxxxXxxxXxxxXxxx', snare: '....X.......X.oo', hat: 'xoxoxoxoxoxoxoxo' }, 24, 8),
      ...[0, 8, 16, 24].flatMap((bar) => beat({ crash: 'X...............' }, bar, 1)),
    ],
  };
}

/**
 * 脱出の曲。主題が長調に変わり、希望へ向かって駆け抜ける。
 * @returns 曲
 */
function escapeSong(): Song {
  const a = progression('G C G D Em C Am D');
  const b = progression('Em D C D Em D C D');
  const all = [...b, ...a, ...a];
  return {
    bpm: 178,
    bars: 24,
    parts: {
      pad: sustain(all, 0, 55, 0.6),
      bass: [
        ...bassline(b, 0, 'xxxxxxxxxxxxxxxx', 0.92),
        ...bassline(a, 8, 'x.xxx.xxx.xxx.xo', 0.92),
        ...bassline(a, 16, 'xxoxxxoxxxoxxxox', 0.92),
      ],
      strings: [
        ...arpeggio(b, 0, '0121012101210121', 59, 0.7),
        ...arpeggio(a, 8, '0123454301234543', 55, 0.62),
        ...arpeggio(a, 16, '0123454301234543', 55, 0.66),
      ],
      lead: [...melody(THEME_MAJOR, 8, 0.9), ...melody(THEME_MAJOR, 16, 0.85, 12)],
      brass: [...melody('E4:3 G4:1 F#4:4 E4:2 G4:2 A4:4 E4:3 G4:1 F#4:4 G4:2 E4:2 D4:4', 0, 0.75), ...melody(THEME_MAJOR, 16, 0.8)],
      choir: sustain(a, 16, 59, 0.6),
    },
    drums: [
      ...beat({ kick: 'X.x.X.x.X.x.X.x.', snare: 'o.o.x.o.o.o.x.oo', hat: 'xoxoxoxoxoxoxoxo' }, 0, 8),
      ...beat({ kick: 'X...X...X...X...', snare: '....X.......X..o', hat: 'xoxoxoxoxoxoxoxo', open: '..x...x...x...x.' }, 8, 8),
      ...beat({ kick: 'X.xxX.x.X.xxX.x.', snare: '....X..o....X.oo', hat: 'xoxoxoxoxoxoxoxo' }, 16, 8),
      ...[0, 8, 16].flatMap((bar) => beat({ crash: 'X...............' }, bar, 1)),
    ],
  };
}

/**
 * 結末の曲。長調の主題を、ゆったりと聴かせる。
 * @returns 曲
 */
function endingSong(): Song {
  const chords = progression('G C G D Em C Am D G C G D Em C D G');
  return {
    bpm: 92,
    bars: 16,
    parts: {
      pad: sustain(chords, 0, 55, 0.7),
      choir: sustain(chords.slice(8), 8, 59, 0.5),
      bass: chords.map((chord, bar) => ({ at: bar * 4, length: 3.8, pitch: placeAbove(chordTones(chord)[0], 31), velocity: 0.62 })),
      bell: arpeggio(chords, 0, '01230123', 67, 0.5),
      lead: melody(THEME_MAJOR, 0, 0.55),
      brass: melody(THEME_MAJOR, 8, 0.6),
    },
    drums: beat({ kick: 'x.......x.......', hat: 'o...o...o...o...', snare: '........o.......' }, 8, 8),
  };
}

/** 曲ごとの作り方。 */
const SONGS: Readonly<Record<TrackId, () => Song>> = {
  title: titleSong,
  stage1: stage1Song,
  stage2: stage2Song,
  stage3: stage3Song,
  boss: bossSong,
  final: finalSong,
  escape: escapeSong,
  ending: endingSong,
};

/** すべての曲の名前。 */
export const TRACK_IDS = Object.keys(SONGS) as TrackId[];

/**
 * 曲の譜面を作る。
 * @param id 曲の名前
 * @returns 譜面
 */
export function composeSong(id: TrackId): Song {
  return SONGS[id]();
}
