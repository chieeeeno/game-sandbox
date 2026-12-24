/** 楽譜の読み取り。曲は文字で書いておき、演奏するときに音の並びへ直す。 */

/** 1 つの音。長さと始まりの単位は 8 分音符。 */
export interface Note {
  /** 曲の頭からの位置。 */
  readonly at: number;
  /** 長さ。 */
  readonly length: number;
  /** MIDI の音の高さ。60 が真ん中のド。 */
  readonly pitch: number;
}

const STEPS: Readonly<Record<string, number>> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

/** 'c4' や 'f#5'、'eb3' を MIDI の高さにする。 */
export function parsePitch(name: string): number {
  const match = /^([a-g])([#b]?)(\d)$/.exec(name);
  if (!match) throw new Error(`音の名前 ${name} が読めません`);
  const accidental = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0;
  return 12 * (Number(match[3]) + 1) + STEPS[match[1]!]! + accidental;
}

/**
 * 1 つの声部を読む。
 *
 * 空白区切りの 1 つが 8 分音符 1 つぶん。`-` は前の音をのばし、`.` は休み、
 * `c4+e4` は同時に鳴らす。`|` は小節の区切りで、数が合わないと間違いとして知らせる。
 * @param barLength 1 小節の 8 分音符の数
 */
export function parseVoice(text: string, barLength: number): { readonly notes: readonly Note[]; readonly length: number } {
  const notes: { at: number; length: number; pitch: number }[] = [];
  let at = 0;
  let sounding: typeof notes = [];
  const bars = text.trim().split('|').map((bar) => bar.trim()).filter(Boolean);
  bars.forEach((bar, index) => {
    const tokens = bar.split(/\s+/);
    if (tokens.length !== barLength) throw new Error(`${index + 1} 小節目の長さが ${tokens.length} です（${barLength} のはず）: ${bar}`);
    for (const token of tokens) {
      if (token === '-') for (const note of sounding) note.length++;
      else if (token === '.') sounding = [];
      else {
        sounding = token.split('+').map((name) => ({ at, length: 1, pitch: parsePitch(name) }));
        notes.push(...sounding);
      }
      at++;
    }
  });
  return { notes, length: at };
}

/** MIDI の高さを周波数にする。 */
export function frequency(pitch: number): number {
  return 440 * 2 ** ((pitch - 69) / 12);
}
