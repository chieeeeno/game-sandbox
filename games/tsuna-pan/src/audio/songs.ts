/** 曲。小さなパン屋さんに流れていそうな、ウクレレと木琴の明るい曲にしている。 */
import { parseVoice } from './score';
import type { Note } from './score';

/** 音色。 */
export type Instrument = 'marimba' | 'ukulele' | 'whistle' | 'bass' | 'bell';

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
  /** 1 小節ぶんの打楽器。k: 太鼓、w: 拍子木、s: シェイカー。 */
  readonly drums: string;
}

/** 曲の名前。 */
export type SongId = 'title' | 'play' | 'fever' | 'result';

function song(tempo: number, loop: boolean, drums: string, voices: readonly (readonly [Instrument, number, string])[]): Song {
  const bar = drums.split(' ').length;
  const parsed = voices.map(([instrument, gain, text]) => ({ instrument, gain, ...parseVoice(text, bar) }));
  const length = parsed[0]!.length;
  for (const voice of parsed) if (voice.length !== length) throw new Error(`声部の長さがそろっていません: ${voice.length} と ${length}`);
  return { tempo, loop, drums, length, voices: parsed };
}

/** すべての曲。 */
export const SONGS: Readonly<Record<SongId, Song>> = {
  // 題名の画面。朝のパン屋さんの、ゆったりしたワルツ
  title: song(132, true, 'k . s . s .', [
    ['whistle', 0.24, `
      e5 - g5 - e5 - | f5 - d5 - - . | d5 - f5 - d5 - | e5 - c5 - - . |
      c5 - e5 - g5 - | a5 - g5 - f5 - | e5 - d5 - c5 - | d5 - - - - . |
      e5 - g5 - e5 - | f5 - a5 - - . | a5 - g5 - f5 - | e5 - c5 - - . |
      f5 - e5 - d5 - | g5 - e5 - c5 - | d5 - e5 - b4 - | c5 - - - . . |
      a5 - - - g5 - | f5 - a5 - - . | g5 - - - e5 - | c5 - e5 - - . |
      f5 - - - e5 - | d5 - f5 - a5 - | g5 - - - - - | g5 - a5 - b5 . |
      c6 - g5 - e5 - | f5 - a5 - - . | g5 - e5 - c5 - | d5 - f5 - - . |
      e5 - g5 - c6 - | a5 - f5 - d5 - | e5 - d5 - b4 - | c5 - - - . .`],
    ['ukulele', 0.3, `
      . . e4+g4 . e4+g4 . | . . f4+a4 . f4+a4 . | . . f4+b4 . f4+b4 . | . . e4+g4 . e4+g4 . |
      . . e4+g4 . e4+g4 . | . . f4+a4 . f4+a4 . | . . e4+g4 . e4+a4 . | . . f4+b4 . f4+b4 . |
      . . e4+g4 . e4+g4 . | . . f4+a4 . f4+a4 . | . . f4+b4 . f4+b4 . | . . e4+a4 . e4+a4 . |
      . . f4+a4 . f4+a4 . | . . e4+g4 . e4+g4 . | . . f4+b4 . f4+b4 . | . . e4+g4 . e4+g4 . |
      . . f4+a4 . f4+a4 . | . . f4+a4 . f4+a4 . | . . e4+g4 . e4+g4 . | . . e4+a4 . e4+a4 . |
      . . f4+a4 . f4+a4 . | . . d4+a4 . d4+a4 . | . . f4+b4 . f4+b4 . | . . f4+b4 . d4+g4 . |
      . . e4+g4 . e4+g4 . | . . f4+a4 . f4+a4 . | . . e4+g4 . e4+g4 . | . . f4+b4 . f4+b4 . |
      . . e4+g4 . e4+g4 . | . . f4+a4 . f4+a4 . | . . f4+b4 . f4+b4 . | . . e4+g4 . . .`],
    ['bass', 0.44, `
      c3 - - - - . | d3 - - - - . | g2 - - - - . | c3 - - - - . | c3 - - - - . | f2 - - - - . | c3 - - - a2 - | g2 - - - - . |
      c3 - - - - . | f2 - - - - . | g2 - - - - . | a2 - - - - . | d3 - - - - . | c3 - - - - . | g2 - - - - . | c3 - - - - . |
      f2 - - - - . | f2 - - - - . | c3 - - - - . | a2 - - - - . | f2 - - - - . | d3 - - - - . | g2 - - - - . | g2 - - - - . |
      c3 - - - - . | f2 - - - - . | c3 - - - - . | g2 - - - - . | c3 - - - - . | f2 - - - - . | g2 - - - - . | c3 - - - - .`],
  ]),
  // 遊んでいる間。はずむような、いそがしい厨房の曲
  play: song(142, true, 'k s w s k k w s', [
    ['marimba', 0.46, `
      g5 . e5 g5 . a5 g5 . | e5 . c5 e5 . g5 - . | a5 . f5 a5 . b5 a5 . | g5 - - . d5 . e5 . |
      g5 . e5 g5 . a5 g5 . | c6 . a5 e5 . c5 - . | f5 . a5 g5 . f5 d5 . | e5 - c5 - . . . . |
      g5 . e5 g5 . a5 g5 . | e5 . c5 e5 . g5 - . | a5 . f5 a5 . b5 a5 . | g5 - - . b5 . d6 . |
      c6 . g5 e5 . g5 c6 . | a5 . f5 d5 . f5 a5 . | g5 . f5 e5 . d5 b4 . | c5 - e5 - g5 . . . |
      a5 . a5 c6 . a5 f5 . | g5 . g5 c6 . g5 e5 . | f5 . f5 a5 . f5 d5 . | g5 . b5 d6 - . g5 . |
      a5 . a5 c6 . a5 f5 . | g5 . e5 c5 . e5 g5 . | f5 . d5 f5 . a5 g5 . | g5 - f5 - e5 - d5 - |
      a5 . a5 c6 . a5 f5 . | g5 . g5 c6 . g5 e5 . | f5 . a5 d6 . c6 a5 . | b5 - g5 - . . g5 . |
      c6 . g5 e5 . g5 a5 . | f5 . a5 g5 . e5 c5 . | d5 . e5 f5 . d5 b4 . | c5 - . g5 c6 . . .`],
    ['ukulele', 0.27, `
      . e4+g4 . e4+g4 . e4+g4 . e4+g4 | . e4+g4 . e4+g4 . e4+g4 . e4+g4 | . f4+a4 . f4+a4 . f4+a4 . f4+a4 | . d4+g4 . d4+g4 . d4+g4 . d4+g4 |
      . e4+g4 . e4+g4 . e4+g4 . e4+g4 | . e4+a4 . e4+a4 . e4+a4 . e4+a4 | . f4+a4 . f4+a4 . f4+b4 . f4+b4 | . e4+g4 . e4+g4 . e4+g4 . e4+g4 |
      . e4+g4 . e4+g4 . e4+g4 . e4+g4 | . e4+g4 . e4+g4 . e4+g4 . e4+g4 | . f4+a4 . f4+a4 . f4+a4 . f4+a4 | . d4+g4 . d4+g4 . d4+g4 . d4+g4 |
      . e4+g4 . e4+g4 . e4+g4 . e4+g4 | . f4+a4 . f4+a4 . f4+a4 . f4+a4 | . f4+b4 . f4+b4 . f4+b4 . f4+b4 | . e4+g4 . e4+g4 . e4+g4 . e4+g4 |
      . f4+a4 . f4+a4 . f4+a4 . f4+a4 | . e4+g4 . e4+g4 . e4+g4 . e4+g4 | . d4+f4 . d4+f4 . d4+f4 . d4+f4 | . d4+g4 . d4+g4 . d4+g4 . d4+g4 |
      . f4+a4 . f4+a4 . f4+a4 . f4+a4 | . e4+g4 . e4+g4 . e4+g4 . e4+g4 | . d4+f4 . d4+f4 . d4+f4 . d4+f4 | . d4+g4 . d4+g4 . f4+b4 . f4+b4 |
      . f4+a4 . f4+a4 . f4+a4 . f4+a4 | . e4+g4 . e4+g4 . e4+g4 . e4+g4 | . d4+f4 . d4+f4 . d4+f4 . d4+f4 | . d4+g4 . d4+g4 . d4+g4 . d4+g4 |
      . e4+g4 . e4+g4 . e4+a4 . e4+a4 | . f4+a4 . f4+a4 . e4+g4 . e4+g4 | . d4+f4 . d4+f4 . f4+b4 . f4+b4 | . e4+g4 . e4+g4 e4+g4 . . .`],
    ['bass', 0.5, `
      c3 . g2 . c3 . g2 . | c3 . g2 . c3 . e3 . | f2 . c3 . f2 . c3 . | g2 . d3 . g2 . b2 . |
      c3 . g2 . c3 . g2 . | a2 . e3 . a2 . e3 . | d3 . a2 . g2 . d3 . | c3 . g2 . c3 . . . |
      c3 . g2 . c3 . g2 . | c3 . g2 . c3 . e3 . | f2 . c3 . f2 . c3 . | g2 . d3 . g2 . b2 . |
      c3 . g2 . c3 . g2 . | f2 . c3 . d3 . a2 . | g2 . d3 . g2 . d3 . | c3 . g2 . c3 . . . |
      f2 . c3 . f2 . c3 . | c3 . g2 . c3 . g2 . | d3 . a2 . d3 . a2 . | g2 . d3 . g2 . b2 . |
      f2 . c3 . f2 . c3 . | c3 . g2 . e3 . g2 . | d3 . a2 . d3 . a2 . | g2 . d3 . g2 . g2 . |
      f2 . c3 . f2 . c3 . | c3 . g2 . c3 . g2 . | d3 . a2 . d3 . a2 . | g2 . d3 . g2 . b2 . |
      c3 . g2 . a2 . e3 . | f2 . c3 . c3 . g2 . | d3 . a2 . g2 . d3 . | c3 . g2 . c3 . . .`],
  ]),
  // フィーバー。4 度上げて、速くたたみかける
  fever: song(172, true, 'k s w s k s w w', [
    ['marimba', 0.46, `
      c6 . a5 c6 . d6 c6 . | a5 . f5 a5 . c6 - . | d6 . bb5 d6 . e6 d6 . | c6 - g5 . c6 . e6 . |
      f6 . c6 a5 . c6 f6 . | d6 . bb5 g5 . bb5 d6 . | c6 . bb5 a5 . g5 e5 . | f5 a5 c6 f6 c6 . . . |
      c6 . a5 c6 . d6 c6 . | a5 . f5 a5 . c6 - . | d6 . bb5 d6 . e6 d6 . | c6 - g5 . c6 . e6 . |
      f6 e6 d6 c6 d6 c6 bb5 a5 | bb5 a5 g5 bb5 d6 - bb5 . | c6 . e6 c6 . bb5 g5 . | f5 - a5 - c6 - f6 .`],
    ['bell', 0.16, `
      f5 . c6 . f5 . c6 . | f5 . c6 . f5 . c6 . | bb5 . d6 . bb5 . d6 . | c6 . e6 . c6 . e6 . |
      f5 . c6 . f5 . c6 . | bb5 . d6 . bb5 . d6 . | c6 . e6 . c6 . e6 . | f5 . c6 . f5 . . . |
      f5 . c6 . f5 . c6 . | f5 . c6 . f5 . c6 . | bb5 . d6 . bb5 . d6 . | c6 . e6 . c6 . e6 . |
      f5 . c6 . f5 . c6 . | bb5 . d6 . bb5 . d6 . | c6 . e6 . c6 . e6 . | f5 . c6 . f5 . . .`],
    ['ukulele', 0.26, `
      f4+a4 . a4+c5 . f4+a4 . a4+c5 . | f4+a4 . a4+c5 . f4+a4 . a4+c5 . | f4+bb4 . bb4+d5 . f4+bb4 . bb4+d5 . | e4+g4 . g4+c5 . e4+g4 . g4+c5 . |
      f4+a4 . a4+c5 . f4+a4 . a4+c5 . | d4+g4 . g4+bb4 . d4+g4 . g4+bb4 . | e4+g4 . g4+c5 . e4+g4 . g4+c5 . | f4+a4 . a4+c5 . f4+a4 . . . |
      f4+a4 . a4+c5 . f4+a4 . a4+c5 . | f4+a4 . a4+c5 . f4+a4 . a4+c5 . | f4+bb4 . bb4+d5 . f4+bb4 . bb4+d5 . | e4+g4 . g4+c5 . e4+g4 . g4+c5 . |
      f4+a4 . a4+c5 . f4+a4 . a4+c5 . | d4+g4 . g4+bb4 . d4+g4 . g4+bb4 . | e4+g4 . g4+c5 . e4+g4 . g4+c5 . | f4+a4 . a4+c5 . f4+a4 . . .`],
    ['bass', 0.52, `
      f2 f2 . f3 f2 . f3 . | f2 f2 . f3 f2 . c3 . | bb2 bb2 . bb3 bb2 . bb3 . | c3 c3 . c4 c3 . g2 . |
      f2 f2 . f3 f2 . f3 . | g2 g2 . g3 g2 . g3 . | c3 c3 . c4 c3 . c4 . | f2 . c3 . f2 . . . |
      f2 f2 . f3 f2 . f3 . | f2 f2 . f3 f2 . c3 . | bb2 bb2 . bb3 bb2 . bb3 . | c3 c3 . c4 c3 . g2 . |
      f2 f2 . f3 f2 . f3 . | g2 g2 . g3 g2 . g3 . | c3 c3 . c4 c3 . c4 . | f2 . c3 . f2 . . .`],
  ]),
  // 結果が出たとき。1 回だけ鳴る
  result: song(140, false, '. . . . . . . .', [
    ['marimba', 0.56, 'g4 c5 e5 g5 - e5 g5 - | a5 - f5 a5 c6 - a5 - | b5 - d6 - g5 a5 b5 - | c6 - - - - - - .'],
    ['bell', 0.24, '. . . . e6 - - - | . . . . f6 - - - | . . . . d6 - - - | g6 - e6 - c6 - - .'],
    ['ukulele', 0.3, 'c4+e4+g4 . . . c4+e4+g4 . . . | f4+a4+c5 . . . f4+a4+c5 . . . | g4+b4+d5 . . . g4+b4+d5 . . . | c4+e4+g4 . e4+g4+c5 . g4+c5+e5 . . .'],
    ['bass', 0.55, 'c3 - - - g2 - - - | f2 - - - a2 - - - | g2 - - - g2 - - - | c3 - - - c3 - - .'],
  ]),
};
