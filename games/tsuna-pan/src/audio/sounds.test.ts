import { describe, expect, it } from 'vitest';
import { BREAD_KINDS, BREADS } from '../game/breads';
import * as sounds from './sounds';
import type { Noise, Synth, Tone } from './synth';

/** 鳴らそうとした音を記録する。 */
function record(play: (s: Synth) => void): (Tone | Noise)[] {
  const made: (Tone | Noise)[] = [];
  play({ tone: (t: Tone) => made.push(t), noise: (n: Noise) => made.push(n), pluck: () => undefined } as unknown as Synth);
  return made;
}

const ALL: readonly (readonly [string, (s: Synth) => void])[] = [
  ...[1, 5, 12, 30].map((n) => [`${n} つめをつなぐ`, (s: Synth) => sounds.link(s, n)] as const),
  ...[0, 8, 30].map((n) => [`${n} 番目が消える`, (s: Synth) => sounds.pop(s, n)] as const),
  ...[5, 9, 20].map((n) => [`${n} つなぎ`, (s: Synth) => sounds.cheer(s, n)] as const),
  ...BREAD_KINDS.map((kind) => [BREADS[kind].skill.name, (s: Synth) => sounds.skill(s, BREADS[kind].skill.id)] as const),
  ['戻す', (s) => sounds.unlink(s, 2)], ['足りない', sounds.refuse], ['ボム', sounds.bomb], ['はじける', sounds.blast], ['フィーバー', sounds.fever], ['たまった', sounds.ready], ['絵が出る', sounds.cutIn],
  ['ゆする', sounds.shake], ['着地', (s) => sounds.land(s, 1)], ['残り 10', (s) => sounds.tick(s, 10)], ['残り 1', (s) => sounds.tick(s, 1)], ['チーン', sounds.oven], ['スタート', sounds.start], ['時間が増える', sounds.extra],
  ['お客さん', sounds.guest], ['届く', sounds.serve], ['お礼', sounds.thanks], ['帰る', sounds.goodbye], ['コイン', sounds.coin], ['レベル', sounds.levelUp], ['ボタン', sounds.press], ['だめ', sounds.denied], ['ぷにっ', sounds.squish],
];

describe('効果音', () => {
  it.each(ALL)('%s は、音割れしない大きさで、長引かずに鳴る', (_name, play) => {
    const made = record(play);
    expect(made.length).toBeGreaterThan(0);
    for (const sound of made) {
      expect(sound.gain).toBeGreaterThan(0);
      expect(sound.gain).toBeLessThan(0.6);
      expect(sound.from).toBeGreaterThan(20);
      expect(sound.from).toBeLessThan(20000);
      expect((sound.delay ?? 0) + sound.time).toBeLessThan(3);
    }
  });

  it('つなぐほど、音階を上っていく', () => {
    const pitch = (count: number): number => record((s) => sounds.link(s, count))[0]!.from;
    for (let n = 2; n <= 16; n++) expect(pitch(n)).toBeGreaterThan(pitch(n - 1));
    // 1 オクターブ上がるのに 5 段。どこで離しても、にごらない音だけを使う
    expect(sounds.step(5) / sounds.step(0)).toBeCloseTo(2);
  });
});
