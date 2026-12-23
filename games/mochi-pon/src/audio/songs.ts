/** 曲。お祭りの笛やお琴を思わせる、五音音階の旋律にしている。 */
import { parseVoice } from './score';
import type { Note } from './score';

/** 音色。 */
export type Instrument = 'marimba' | 'koto' | 'flute' | 'bass' | 'bell';

/** 曲の 1 つの声部。 */
export interface Voice {
  readonly instrument: Instrument;
  readonly gain: number;
  readonly notes: readonly Note[];
}

/** 曲。 */
export interface Song {
  /** 1 分間の 4 分音符の数。 */
  readonly tempo: number;
  /** 全体の長さ（8 分音符の数）。 */
  readonly length: number;
  /** 繰り返すか。 */
  readonly loop: boolean;
  readonly voices: readonly Voice[];
  /** 1 小節ぶんの打楽器。k: 太鼓、w: 拍子木、s: 鈴。 */
  readonly drums: string;
}

/** 曲の名前。 */
export type SongId = 'title' | 'spring' | 'moon' | 'snow' | 'summer' | 'autumn' | 'bamboo' | 'ocean' | 'volcano' | 'heaven' | 'lunar' | 'boss' | 'clear' | 'fail';

function song(tempo: number, loop: boolean, drums: string, voices: readonly (readonly [Instrument, number, string])[]): Song {
  const parsed = voices.map(([instrument, gain, text]) => ({ instrument, gain, ...parseVoice(text, 8) }));
  const length = parsed[0]!.length;
  for (const voice of parsed) if (voice.length !== length) throw new Error(`声部の長さがそろっていません: ${voice.length} と ${length}`);
  return { tempo, loop, drums, length, voices: parsed };
}

/** 和音の名前を並べて書くと、1 小節ずつの伴奏をつなげる。bars は、和音ごとの 1 小節。 */
function chords(progression: string, bars: Readonly<Record<string, string>>): string {
  return progression.split(' ').map((name) => {
    const bar = bars[name];
    if (!bar) throw new Error(`和音 ${name} の弾き方がありません`);
    return bar;
  }).join(' | ');
}

/** すべての曲。 */
export const SONGS: Readonly<Record<SongId, Song>> = {
  // 題名の画面。スキップするような明るい曲
  title: song(126, true, 'k . w . k . w s', [
    ['marimba', 0.5, `
      g4 - c5 d5 e5 - d5 c5 | a4 - c5 a4 g4 - - . | g4 - c5 d5 e5 - g5 e5 | d5 - - - - - . . |
      e5 - g5 e5 d5 - c5 d5 | e5 - c5 a4 g4 - - . | a4 - c5 d5 e5 d5 c5 a4 | c5 - - - - - . . |
      a5 - g5 e5 a5 - g5 e5 | d5 - e5 g5 e5 - - . | a5 - g5 e5 d5 - c5 a4 | g4 - a4 c5 d5 - - . |
      g4 - c5 d5 e5 - d5 c5 | a4 - c5 d5 e5 - g5 - | a5 - g5 e5 d5 - e5 d5 | c5 - - - c5 - . .`],
    ['koto', 0.3, `
      c4 . e4 . g4 . e4 . | f4 . a4 . c5 . a4 . | c4 . e4 . g4 . e4 . | g4 . b4 . d5 . b4 . |
      a3 . c4 . e4 . c4 . | f4 . a4 . c5 . a4 . | d4 . f4 . g4 . b4 . | c4 . e4 . g4 . e4 . |
      f4 . a4 . c5 . a4 . | c4 . e4 . g4 . e4 . | f4 . a4 . c5 . a4 . | g4 . b4 . d5 . b4 . |
      c4 . e4 . g4 . e4 . | a3 . c4 . e4 . c4 . | f4 . a4 . g4 . b4 . | c4 . g4 . c4 . . .`],
    ['bass', 0.5, `
      c3 - . . g2 - . . | f2 - . . c3 - . . | c3 - . . g2 - . . | g2 - . . d3 - . . |
      a2 - . . e3 - . . | f2 - . . c3 - . . | d3 - . . g2 - . . | c3 - . . g2 - . . |
      f2 - . . c3 - . . | c3 - . . g2 - . . | f2 - . . c3 - . . | g2 - . . d3 - . . |
      c3 - . . g2 - . . | a2 - . . e3 - . . | f2 - . . g2 - . . | c3 - . . c3 - . .`],
  ]),
  // 春の原っぱ。のどかに歩く曲
  spring: song(112, true, 'k . . w . . w .', [
    ['flute', 0.26, `
      e5 - - d5 c5 - d5 - | e5 - g5 - e5 - - . | a5 - - g5 e5 - d5 - | e5 - - - . . . . |
      g5 - - e5 d5 - c5 - | a4 - c5 - d5 - - . | c5 - d5 - e5 d5 c5 a4 | c5 - - - . . . . |
      a4 - c5 - d5 - - c5 | e5 - d5 - c5 - - . | a4 - c5 - d5 e5 g5 e5 | d5 - - - . . . . |
      e5 - - d5 c5 - d5 - | e5 - g5 - a5 - - . | g5 - e5 - d5 - e5 d5 | c5 - - - . . . .`],
    ['marimba', 0.32, `
      c4 g4 e4 g4 c4 g4 e4 g4 | c4 g4 e4 g4 c4 g4 e4 g4 | f4 c5 a4 c5 f4 c5 a4 c5 | c4 g4 e4 g4 c4 g4 e4 g4 |
      g4 d5 b4 d5 g4 d5 b4 d5 | f4 c5 a4 c5 g4 d5 b4 d5 | a3 e4 c4 e4 g3 d4 b3 d4 | c4 g4 e4 g4 c4 g4 e4 g4 |
      f4 c5 a4 c5 f4 c5 a4 c5 | c4 g4 e4 g4 c4 g4 e4 g4 | f4 c5 a4 c5 f4 c5 a4 c5 | g4 d5 b4 d5 g4 d5 b4 d5 |
      c4 g4 e4 g4 c4 g4 e4 g4 | a3 e4 c4 e4 f4 c5 a4 c5 | g4 d5 b4 d5 g4 d5 b4 d5 | c4 g4 e4 g4 c4 g4 e4 .`],
    ['bass', 0.46, `
      c3 - - - g2 - - - | c3 - - - g2 - - - | f2 - - - c3 - - - | c3 - - - g2 - - - |
      g2 - - - d3 - - - | f2 - - - g2 - - - | a2 - - - g2 - - - | c3 - - - g2 - - - |
      f2 - - - c3 - - - | c3 - - - g2 - - - | f2 - - - c3 - - - | g2 - - - d3 - - - |
      c3 - - - g2 - - - | a2 - - - f2 - - - | g2 - - - g2 - - - | c3 - - - c3 - . .`],
  ]),
  // お月見の丘。お琴がぽろんと鳴る静かな曲
  moon: song(92, true, 'k . . . s . . .', [
    ['koto', 0.44, `
      a4 - bb4 a4 f4 - e4 - | d4 - - - . . a4 - | d5 - - c5 a4 - bb4 a4 | f4 - e4 - . . . . |
      d4 - f4 - a4 - bb4 - | a4 - - - f4 - e4 - | f4 - a4 bb4 a4 - f4 - | d4 - - - . . . . |
      d5 - - f5 e5 - d5 - | bb4 - a4 - . . a4 - | bb4 - d5 - a4 - f4 - | e4 - - - . . . . |
      a4 - bb4 a4 f4 - e4 - | d4 - f4 - a4 - d5 - | bb4 - a4 - f4 - e4 - | d4 - - - . . . .`],
    ['marimba', 0.24, `
      d4 . a4 . f4 . a4 . | d4 . a4 . f4 . a4 . | bb3 . f4 . d4 . f4 . | a3 . e4 . c4 . e4 . |
      d4 . a4 . f4 . a4 . | f3 . c4 . a3 . c4 . | bb3 . f4 . c4 . e4 . | d4 . a4 . f4 . a4 . |
      bb3 . f4 . d4 . f4 . | f3 . c4 . a3 . c4 . | g3 . d4 . bb3 . d4 . | a3 . e4 . c4 . e4 . |
      d4 . a4 . f4 . a4 . | bb3 . f4 . d4 . f4 . | g3 . d4 . a3 . e4 . | d4 . a4 . d4 . . .`],
    ['bass', 0.42, `
      d3 - - - - - - - | d3 - - - - - - - | bb2 - - - - - - - | a2 - - - - - - - |
      d3 - - - - - - - | f2 - - - - - - - | bb2 - - - c3 - - - | d3 - - - - - - - |
      bb2 - - - - - - - | f2 - - - - - - - | g2 - - - - - - - | a2 - - - - - - - |
      d3 - - - - - - - | bb2 - - - - - - - | g2 - - - a2 - - - | d3 - - - - - . .`],
  ]),
  // 雪国の山。鈴が鳴る、きらきらした曲
  snow: song(118, true, 'k s . s k s . s', [
    ['bell', 0.3, `
      g5 - d5 - e5 - g5 - | a5 - - g5 e5 - - . | d5 - e5 - g5 - e5 d5 | b4 - - - . . . . |
      g5 - d5 - e5 - g5 - | a5 - b5 - d6 - - . | b5 - a5 - g5 - e5 - | g5 - - - . . . . |
      e5 - g5 - a5 - - g5 | b5 - a5 g5 e5 - - . | d5 - e5 - g5 - a5 - | b5 - - - a5 - . . |
      g5 - d5 - e5 - g5 - | a5 - - g5 e5 - d5 - | e5 - g5 - a5 - f#5 - | g5 - - - . . . .`],
    ['marimba', 0.3, `
      g3 d4 b3 d4 g3 d4 b3 d4 | c4 g4 e4 g4 c4 g4 e4 g4 | g3 d4 b3 d4 g3 d4 b3 d4 | e3 b3 g3 b3 e3 b3 g3 b3 |
      g3 d4 b3 d4 g3 d4 b3 d4 | c4 g4 e4 g4 d4 a4 f#4 a4 | e3 b3 g3 b3 c4 g4 e4 g4 | g3 d4 b3 d4 g3 d4 b3 d4 |
      c4 g4 e4 g4 c4 g4 e4 g4 | g3 d4 b3 d4 g3 d4 b3 d4 | c4 g4 e4 g4 c4 g4 e4 g4 | d4 a4 f#4 a4 d4 a4 f#4 a4 |
      g3 d4 b3 d4 g3 d4 b3 d4 | c4 g4 e4 g4 c4 g4 e4 g4 | c4 g4 e4 g4 d4 a4 f#4 a4 | g3 d4 b3 d4 g3 d4 b3 .`],
    ['bass', 0.46, `
      g2 - . g2 d3 - . . | c3 - . c3 g2 - . . | g2 - . g2 d3 - . . | e2 - . e2 b2 - . . |
      g2 - . g2 d3 - . . | c3 - . c3 d3 - . . | e2 - . e2 c3 - . . | g2 - . g2 d3 - . . |
      c3 - . c3 g2 - . . | g2 - . g2 d3 - . . | c3 - . c3 g2 - . . | d3 - . d3 a2 - . . |
      g2 - . g2 d3 - . . | c3 - . c3 g2 - . . | c3 - . c3 d3 - . . | g2 - . g2 g2 - . .`],
  ]),
  // 夏祭りの浜。三線がはねる、沖縄の音階（ド・ミ・ファ・ソ・シ）の曲
  summer: song(132, true, 'k . w k k . w s', [
    ['koto', 0.46, `
      c5 - e5 f5 g5 - g5 f5 | e5 f5 e5 c5 b4 - c5 . | e5 - f5 g5 b5 - c6 b5 | g5 - - - . . g5 . |
      c6 - b5 g5 f5 - g5 f5 | e5 - f5 e5 c5 - b4 . | c5 - e5 f5 g5 f5 e5 c5 | c5 - - - . . . . |
      f5 - f5 g5 f5 e5 c5 - | e5 f5 g5 f5 e5 - c5 . | b4 - c5 e5 f5 - e5 f5 | g5 - - - . . b5 . |
      c6 - b5 g5 b5 - g5 f5 | e5 - f5 g5 f5 e5 c5 b4 | c5 - e5 f5 g5 f5 e5 b4 | c5 - - - c5 . c5 .`],
    ['marimba', 0.3, `
      c4 . g4 e4 . g4 c4 . | c4 . g4 e4 . g4 b3 . | c4 . g4 e4 . g4 c4 . | e4 . b4 g4 . b4 e4 . |
      f4 . c5 a4 . c5 f4 . | c4 . g4 e4 . g4 c4 . | f4 . c5 g4 . b4 g4 . | c4 . g4 e4 . g4 c4 . |
      f4 . c5 a4 . c5 f4 . | c4 . g4 e4 . g4 c4 . | g4 . d5 b4 . d5 g4 . | e4 . b4 g4 . b4 e4 . |
      f4 . c5 a4 . c5 f4 . | c4 . g4 e4 . g4 c4 . | f4 . c5 g4 . b4 g4 . | c4 . g4 e4 . g4 c4 .`],
    ['flute', 0.14, `
      . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . g5 b5 c6 - |
      . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . e5 f5 g5 - |
      a5 - - - g5 - - - | g5 - - - e5 - - - | f5 - - - g5 - - - | b5 - - - g5 - - - |
      a5 - - - c6 - - - | g5 - - - e5 - - - | f5 - - - g5 - - - | e5 - - - . . . .`],
    ['bass', 0.5, `
      c3 - . c3 g2 - . g2 | c3 - . c3 g2 - . g2 | c3 - . c3 g2 - . g2 | e3 - . e3 b2 - . b2 |
      f2 - . f2 c3 - . c3 | c3 - . c3 g2 - . g2 | f2 - . f2 g2 - . g2 | c3 - . c3 g2 - . g2 |
      f2 - . f2 c3 - . c3 | c3 - . c3 g2 - . g2 | g2 - . g2 d3 - . d3 | e3 - . e3 b2 - . b2 |
      f2 - . f2 c3 - . c3 | c3 - . c3 g2 - . g2 | f2 - . f2 g2 - . g2 | c3 - . g2 c3 . c3 .`],
  ]),
  // 紅葉の山里。夕暮れの帰り道のような、なつかしい曲
  autumn: song(104, true, 'k . . w . . s .', [
    ['flute', 0.28, `
      d5 - b4 d5 e5 - d5 - | e5 - g5 - e5 d5 - . | b4 - d5 - a4 - b4 - | g4 - - - . . . . |
      b4 - d5 e5 g5 - e5 - | e5 - d5 b4 a4 - - . | a4 - b4 d5 e5 - d5 b4 | a4 - - - . . . . |
      e5 - g5 - a5 - g5 e5 | d5 - e5 d5 b4 - - . | e5 - g5 e5 d5 - b4 - | a4 - - - b4 - d5 - |
      d5 - b4 d5 e5 - d5 - | e5 - g5 - b5 - - . | a5 - g5 e5 d5 - a4 - | g4 - - - . . . .`],
    ['koto', 0.3, chords('G C D G Em C D D C G C D G Em D G', {
      G: 'g3 . d4 b3 . d4 g4 .', C: 'c4 . g4 e4 . g4 c5 .', D: 'd4 . a4 f#4 . a4 d5 .', Em: 'e3 . b3 g3 . b3 e4 .',
    })],
    ['bass', 0.44, chords('G C D G Em C D D C G C D G Em D G', {
      G: 'g2 - - - d3 - - -', C: 'c3 - - - g2 - - -', D: 'd3 - - - a2 - - -', Em: 'e2 - - - b2 - - -',
    })],
  ]),
  // おばけの竹やぶ。そろりそろりと歩く、こわくておかしな曲
  bamboo: song(108, true, 'k . w . k . w s', [
    ['marimba', 0.5, `
      a4 . c5 . e5 . c5 . | d5 . f5 e5 c5 . a4 . | g#4 . b4 . e5 . d5 . | c5 . b4 . a4 . . . |
      a4 . c5 . e5 . c5 . | d5 . f5 . a5 . g5 f5 | e5 . d#5 . e5 . g#4 . | a4 - - . . . . . |
      f5 - e5 . d5 . c5 . | e5 - d5 . c5 . b4 . | d5 - c5 . b4 . a4 . | g#4 . a4 . b4 - . . |
      a4 . c5 . e5 . c5 . | d5 . f5 e5 c5 . a4 . | g#4 . b4 . d5 . g#4 . | a4 . e4 . a4 . . .`],
    ['flute', 0.15, `
      . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . e5 - f5 - |
      e5 - - - - - - - | d5 - - - f5 - - - | e5 - - - d5 - - - | c5 - - - . . . . |
      a5 - - - - - - - | g5 - - - - - - - | f5 - - - - - - - | e5 - - - g#5 - - - |
      a5 - - - - - - - | f5 - - - - - - - | e5 - - - - - - - | a4 - - - . . . .`],
    ['bass', 0.5, chords('Am Dm E Am Am Dm E Am F C Dm E Am Dm E Am', {
      Am: 'a2 . e3 . a2 . e3 .', Dm: 'd3 . a3 . d3 . a3 .', E: 'e2 . b2 . e2 . g#2 .', F: 'f2 . c3 . f2 . c3 .', C: 'c3 . g3 . c3 . g3 .',
    })],
  ]),
  // 竜宮の海。泡がのぼっていくような、ゆったりした曲
  ocean: song(96, true, 'k . s . . . s .', [
    ['bell', 0.28, `
      a5 - f#5 - e5 - d5 - | b4 - d5 - e5 - - . | f#5 - e5 d5 b4 - a4 - | d5 - - - . . . . |
      a5 - f#5 - a5 - b5 - | d6 - b5 - a5 - - . | f#5 - a5 f#5 e5 - d5 - | e5 - - - . . . . |
      b5 - a5 - f#5 - a5 - | b5 - d6 - a5 - - . | f#5 - e5 - d5 - b4 - | a4 - - - e5 - - - |
      a5 - f#5 - e5 - d5 - | b4 - d5 - f#5 - - . | e5 - f#5 e5 d5 - e5 - | d5 - - - . . . .`],
    ['koto', 0.27, chords('D G Bm D D G D A G G Bm A D G A D', {
      D: 'd4 a4 f#4 a4 d5 a4 f#4 a4', G: 'g3 d4 b3 d4 g4 d4 b3 d4', Bm: 'b3 f#4 d4 f#4 b4 f#4 d4 f#4', A: 'a3 e4 c#4 e4 a4 e4 c#4 e4',
    })],
    ['bass', 0.42, chords('D G Bm D D G D A G G Bm A D G A D', {
      D: 'd3 - - - a2 - - -', G: 'g2 - - - d3 - - -', Bm: 'b2 - - - f#2 - - -', A: 'a2 - - - e2 - - -',
    })],
  ]),
  // 湯けむりの火山。太鼓が鳴りひびく、いさましい曲
  volcano: song(138, true, 'k . k w k . k w', [
    ['koto', 0.46, `
      e5 - e5 d5 e5 - g5 - | a5 - g5 e5 d5 - e5 . | b4 - d5 e5 g5 e5 d5 b4 | e5 - - - . . . . |
      e5 - e5 d5 e5 - g5 - | a5 - b5 - d6 b5 a5 g5 | a5 - g5 e5 d5 - b4 d5 | e5 - - - e5 . e5 . |
      b5 - b5 a5 b5 - d6 - | b5 a5 g5 - a5 - - . | g5 - g5 e5 g5 - a5 - | b5 - - - . . b5 . |
      a5 - g5 e5 a5 - g5 e5 | d5 - e5 g5 e5 - - . | b4 d5 e5 g5 a5 g5 e5 d5 | e5 - - - e5 . e5 .`],
    ['marimba', 0.3, chords('Em D G Em Em D Am Em G D C Em Am G D Em', {
      Em: 'e4 . b4 e4 . b4 e4 .', D: 'd4 . a4 d4 . a4 d4 .', G: 'g3 . d4 g3 . d4 g3 .', Am: 'a3 . e4 a3 . e4 a3 .', C: 'c4 . g4 c4 . g4 c4 .',
    })],
    ['bass', 0.52, chords('Em D G Em Em D Am Em G D C Em Am G D Em', {
      Em: 'e2 - . e2 b2 - . b2', D: 'd3 - . d3 a2 - . a2', G: 'g2 - . g2 d3 - . d3', Am: 'a2 - . a2 e3 - . e3', C: 'c3 - . c3 g2 - . g2',
    })],
  ]),
  // 雲の上の都。風に乗ってのびやかに飛ぶ曲
  heaven: song(120, true, 'k . s . w . s .', [
    ['flute', 0.27, `
      c5 - f5 - a5 - g5 f5 | g5 - a5 - c6 - - . | d6 - c6 - a5 - f5 - | g5 - - - . . . . |
      a5 - a5 g5 f5 - d5 - | c5 - d5 - f5 - - . | g5 - a5 g5 f5 - d5 - | f5 - - - . . . . |
      a5 - c6 - d6 - c6 a5 | c6 - a5 - g5 - - . | a5 - g5 f5 d5 - f5 - | g5 - - - a5 - g5 - |
      c5 - f5 - a5 - g5 f5 | g5 - a5 - c6 - d6 - | c6 - a5 g5 f5 - g5 - | f5 - - - . . . .`],
    ['marimba', 0.3, chords('F C Bb C Dm Bb C F Bb F Dm C F C BbC F', {
      F: 'f4 c5 a4 c5 f4 c5 a4 c5', C: 'c4 g4 e4 g4 c4 g4 e4 g4', Bb: 'bb3 f4 d4 f4 bb3 f4 d4 f4', Dm: 'd4 a4 f4 a4 d4 a4 f4 a4', BbC: 'bb3 f4 d4 f4 c4 g4 e4 g4',
    })],
    ['bell', 0.13, `
      . . . . . . . . | . . . . . . c6 f6 | . . . . . . . . | . . . . g5 c6 e6 - |
      . . . . . . . . | . . . . . . f5 a5 | . . . . . . . . | . . . . a5 c6 f6 - |
      . . . . . . . . | . . . . . . c6 f6 | . . . . . . . . | . . . . g5 c6 e6 - |
      . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . a5 c6 f6 -`],
    ['bass', 0.46, chords('F C Bb C Dm Bb C F Bb F Dm C F C BbC F', {
      F: 'f2 - - - c3 - - -', C: 'c3 - - - g2 - - -', Bb: 'bb2 - - - f2 - - -', Dm: 'd3 - - - a2 - - -', BbC: 'bb2 - - - c3 - - -',
    })],
  ]),
  // お月さま。星がまたたくような、ふしぎで静かな曲
  lunar: song(100, true, 'k . . s . . s .', [
    ['bell', 0.32, `
      a4 - b4 - c5 - b4 a4 | e5 - - - c5 - b4 - | a4 - f4 - e4 - f4 a4 | b4 - - - . . . . |
      a4 - b4 - c5 - e5 - | f5 - e5 c5 b4 - - . | c5 - b4 a4 f4 - a4 - | e4 - - - . . e5 - |
      a5 - - g5 e5 - f5 - | e5 - - - c5 - e5 - | f5 - e5 c5 b4 - c5 - | e5 - - - . . . . |
      a4 - b4 - c5 - b4 a4 | f5 - e5 - c5 - a4 - | b4 - c5 b4 a4 - f4 - | a4 - - - . . . .`],
    ['koto', 0.28, chords('Am Am F E Am F F E Am Am F E Am F E Am', {
      Am: 'a3 e4 c4 e4 a4 e4 c4 e4', F: 'f3 c4 a3 c4 f4 c4 a3 c4', E: 'e3 b3 e4 b3 f4 b3 e4 b3',
    })],
    ['flute', 0.12, `
      . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . e5 - f5 - |
      a5 - - - - - - - | a5 - - - - - - - | f5 - - - - - - - | e5 - - - . . . . |
      c6 - - - - - - - | b5 - - - - - - - | a5 - - - - - - - | b5 - - - . . . . |
      a5 - - - - - - - | a5 - - - - - - - | f5 - - - e5 - - - | a5 - - - . . . .`],
    ['bass', 0.44, chords('Am Am F E Am F F E Am Am F E Am F E Am', {
      Am: 'a2 - - - e3 - - -', F: 'f2 - - - c3 - - -', E: 'e2 - - - b2 - - -',
    })],
  ]),
  // ボスとの対決。はやる気持ちをあおる曲
  boss: song(152, true, 'k . w k k . w w', [
    ['koto', 0.44, `
      d5 . d5 f5 e5 - d5 . | a5 - g5 f5 e5 - . . | d5 . d5 f5 g5 - a5 . | bb5 - a5 g5 a5 - . . |
      d6 - c6 a5 bb5 - a5 g5 | a5 - f5 . d5 - . . | g5 - f5 e5 f5 - e5 d5 | e5 - - - a4 . c#5 . |
      d5 . d5 f5 e5 - d5 . | a5 - g5 f5 g5 - . . | bb5 - a5 g5 a5 - g5 f5 | g5 - f5 e5 f5 - . . |
      d6 - c6 a5 bb5 - a5 g5 | a5 - f5 . g5 - e5 . | f5 - e5 d5 e5 - c#5 . | d5 - - - d5 . d5 .`],
    ['marimba', 0.3, chords('Dm Dm Bb Dm Bb Dm Gm A Dm Gm Bb C Bb Dm A Dm', {
      Dm: 'd4 a4 d4 a4 f4 a4 d4 a4', Gm: 'g3 d4 g3 d4 bb3 d4 g3 d4', A: 'a3 e4 a3 e4 c#4 e4 a3 e4', Bb: 'bb3 f4 bb3 f4 d4 f4 bb3 f4', C: 'c4 g4 c4 g4 e4 g4 c4 g4',
    })],
    ['bass', 0.54, chords('Dm Dm Bb Dm Bb Dm Gm A Dm Gm Bb C Bb Dm A Dm', {
      Dm: 'd3 . d3 d3 a2 . a2 .', Gm: 'g2 . g2 g2 d3 . d3 .', A: 'a2 . a2 a2 e2 . e2 .', Bb: 'bb2 . bb2 bb2 f2 . f2 .', C: 'c3 . c3 c3 g2 . g2 .',
    })],
  ]),
  clear: song(150, false, '. . . . . . . .', [
    ['marimba', 0.6, 'g4 c5 e5 g5 e5 g5 c6 - | a5 - c6 - d6 - c6 - | c6 - - - - - - .'],
    ['bell', 0.3, '. . . . . . e6 - | f5 - a5 - b5 - a5 - | e6 - - - - - - .'],
    ['bass', 0.6, 'c3 - . . g2 - . . | f2 - - - g2 - - - | c3 - - - - - - .'],
  ]),
  fail: song(100, false, '. . . . . . . .', [
    ['marimba', 0.5, 'e4 - eb4 - d4 - c#4 - | c4 - - - . . . .'],
    ['bass', 0.55, 'c3 - b2 - bb2 - a2 - | g2 - - - . . . .'],
  ]),
};
