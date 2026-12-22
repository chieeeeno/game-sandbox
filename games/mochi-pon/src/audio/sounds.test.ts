import { describe, expect, it } from 'vitest';
import type { Surface } from '../game/events';
import * as sounds from './sounds';
import type { Noise, Synth, Tone } from './synth';

/** 鳴らそうとした音を記録する。 */
function record(play: (s: Synth) => void): (Tone | Noise)[] {
  const made: (Tone | Noise)[] = [];
  play({ tone: (t: Tone) => made.push(t), noise: (n: Noise) => made.push(n), pluck: () => undefined } as unknown as Synth);
  return made;
}

const ALL: readonly (readonly [string, (s: Synth) => void])[] = [
  ['引く', (s) => sounds.stretch(s, 1)],
  ['発射', (s) => sounds.launch(s, 1)],
  ...(['split', 'dash', 'puff', 'stomp', 'turn'] as const).map((a) => [`技 ${a}`, (s: Synth) => sounds.ability(s, a)] as const),
  ...(['wood', 'ice', 'stone', 'snow', 'ground', 'tanuki', 'mochi', 'bell', 'firework', 'sand', 'melon'] satisfies Surface[]).map((m) => [`衝突 ${m}`, (s: Synth) => sounds.impact(s, m, 1)] as const),
  ...(['wood', 'ice', 'stone', 'snow', 'sand', 'melon'] as const).flatMap((m) => [[`破壊 ${m}`, (s: Synth) => sounds.broken(s, m)], [`ひび ${m}`, (s: Synth) => sounds.crack(s, m)]] as const),
  ...(['firework', 'puff', 'stomp'] as const).map((c) => [`爆発 ${c}`, (s: Synth) => sounds.blast(s, c)] as const),
  ...[2, 3, 4, 9].map((n) => [`${n} れんさ`, (s: Synth) => sounds.chain(s, n)] as const),
  ['とどめ', sounds.finish], ['太鼓', (s) => sounds.drum(s, 1)], ['ぽんっ', sounds.pon], ['風船', sounds.pop], ['導火線', sounds.fuse], ['消える', sounds.vanish], ['次', sounds.hop],
  ['ボーナス', (s) => sounds.bonus(s, 4)], ['星', (s) => sounds.star(s, 2)], ['ボタン', sounds.press], ['だめ', sounds.denied], ['ぷにっ', sounds.squish], ['きらきら', sounds.sparkle], ['ごほうび', sounds.gift], ['はんこ', sounds.stamp],
];

describe('効果音', () => {
  it.each(ALL)('%s は、音割れしない大きさで、長引かずに鳴る', (_name, play) => {
    const made = record(play);
    expect(made.length).toBeGreaterThan(0);
    for (const sound of made) {
      expect(sound.gain).toBeGreaterThan(0);
      expect(sound.gain).toBeLessThan(1);
      expect(sound.from).toBeGreaterThan(20);
      expect(sound.from).toBeLessThan(20000);
      expect((sound.delay ?? 0) + sound.time).toBeLessThan(3.5);
    }
  });

  it('れんさは、続くほど高く駆け上がる', () => {
    const top = (count: number): number => Math.max(...record((s) => sounds.chain(s, count)).map((t) => t.from));
    expect(top(3)).toBeGreaterThan(top(2));
    expect(top(4)).toBeGreaterThan(top(3));
  });

  it('強くぶつかるほど大きな音になる', () => {
    const gain = (strength: number): number => Math.max(...record((s) => sounds.impact(s, 'wood', strength)).map((t) => t.gain));
    expect(gain(1)).toBeGreaterThan(gain(0.2) * 2);
  });
});
