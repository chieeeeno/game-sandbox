import { describe, expect, it } from 'vitest';
import { EMOTE_KINDS } from '../art/emotes';
import { FakeStore } from '../testing/fakes';
import { Emotes } from './emotes';
import type { TextureStore } from './textures';

function setup(): { emotes: Emotes; pass: (seconds: number) => void } {
  const store = new FakeStore();
  for (const kind of EMOTE_KINDS) void store.bake(`emote/${kind}`);
  const emotes = new Emotes(store as unknown as TextureStore);
  return { emotes, pass: (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) emotes.update(1 / 60, 40); } };
}

describe('ふきだし', () => {
  it('相手の頭について行き、時間がたつと消える', () => {
    const { emotes, pass } = setup();
    const head = { x: 3, y: 2 };
    emotes.show('note', head, () => head, 1);
    pass(0.3);
    head.x = 5;
    pass(0.1);
    expect(emotes.root.children[0]?.position.x).toBe(5);
    expect(emotes.root.children[0]?.position.y).toBe(-2);
    pass(1);
    expect(emotes.root.children).toHaveLength(0);
  });

  it('1 人につき 1 つだけ。新しいものと入れ替わる', () => {
    const { emotes, pass } = setup();
    const who = {};
    emotes.show('alert', who, () => ({ x: 0, y: 0 }));
    emotes.show('sweat', who, () => ({ x: 0, y: 0 }));
    pass(0.1);
    expect(emotes.root.children).toHaveLength(1);
  });

  it('相手がいなくなったら、すぐに消える', () => {
    const { emotes, pass } = setup();
    let here = true;
    const who = {};
    emotes.show('sleep', who, () => (here ? { x: 0, y: 0 } : null), 5);
    pass(0.2);
    expect(emotes.has(who)).toBe(true);
    here = false;
    pass(0.05);
    expect(emotes.has(who)).toBe(false);
  });

  it('遅らせて出すものは、そのときまで見えない', () => {
    const { emotes, pass } = setup();
    emotes.show('heart', {}, () => ({ x: 0, y: 0 }), 1, 0.5);
    pass(0.3);
    expect(emotes.root.children[0]?.visible).toBe(false);
    pass(0.4);
    expect(emotes.root.children[0]?.visible).toBe(true);
  });
});
