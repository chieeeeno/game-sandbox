// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { OUTFIT_SLOTS, outfitArt } from '../art/outfits';
import { toSvg } from '../art/svg';
import { MOCHI } from '../game/mochi';
import type { MochiKind } from '../game/mochi';
import { STAGES } from '../game/stages/index';
import { describeNeed, findOutfit, isOwned, newlyOwned, nextStarOutfit, OUTFITS } from './outfits';

const none = { stars: 0, chain: 0, stamps: 0 };

describe('おめかし', () => {
  it('最初は 1 つも持っていない。すべての条件が、遊んでいれば満たせる', () => {
    expect(OUTFITS.filter((o) => isOwned(o, none))).toEqual([]);
    const most = Math.max(...OUTFITS.filter((o) => o.need.of === 'stars').map((o) => o.need.goal));
    expect(most).toBe(STAGES.length * 3);
    // れんさは、いちばんたぬきの多いステージで出せる数まで
    const crowd = Math.max(...STAGES.map((s) => s.layout.pieces.filter((p) => p.type === 'tanuki').length));
    for (const { need } of OUTFITS) if (need.of === 'chain') expect(need.goal).toBeLessThanOrEqual(crowd);
  });

  it('前からあるおめかしの条件は、きびしくしない（もらった人から取り上げない）', () => {
    const goals = Object.fromEntries(OUTFITS.map((o) => [o.id, o.need.goal]));
    expect(goals).toMatchObject({ ribbon: 3, santa: 6, straw: 10, kitsune: 1, glasses: 15, ninja: 4, flower: 21, scarf: 28, headphone: 5, wizard: 36, leaf: 46, crown: 60 });
  });

  it('最初の 2 ステージのうちに、1 つはもらえる', () => {
    expect(OUTFITS.some((o) => isOwned(o, { ...none, stars: 4 }))).toBe(true);
  });

  it('今回新しくもらえたものだけを知らせる', () => {
    const [first, second] = OUTFITS;
    expect(newlyOwned(none, { ...none, stars: 6 })).toEqual([first, second]);
    expect(newlyOwned({ ...none, stars: 4 }, { ...none, stars: 6 })).toEqual([second]);
    expect(newlyOwned({ ...none, stars: 6 }, { ...none, stars: 6 })).toEqual([]);
  });

  it('次の星のごほうびまで、あといくつかを教える。全部もらったら null', () => {
    expect(nextStarOutfit(0)).toMatchObject({ outfit: { id: 'ribbon' }, left: 3 });
    expect(nextStarOutfit(59)).toMatchObject({ outfit: { id: 'crown' }, left: 1 });
    expect(nextStarOutfit(60)).toMatchObject({ outfit: { id: 'acorn' }, left: 12 });
    expect(nextStarOutfit(150)).toBeNull();
  });

  it('名前も条件も重ならず、言葉で説明できる', () => {
    expect(new Set(OUTFITS.map((o) => o.name)).size).toBe(OUTFITS.length);
    expect(new Set(OUTFITS.map((o) => describeNeed(o))).size).toBe(OUTFITS.length);
    expect(findOutfit('tuxedo')).toBeUndefined();
  });
});

describe.each(OUTFITS.map((o) => [o.name, o.id] as const))('%s の絵', (_name, id) => {
  it.each(Object.keys(MOCHI) as MochiKind[])('%s に着せて描ける', (kind) => {
    const svg = toSvg(outfitArt(id, kind), 200);
    expect(OUTFIT_SLOTS[id]).toBeDefined();
    expect(svg).not.toMatch(/NaN|undefined|Infinity|\[object/);
    expect(new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')).toBeNull();
    expect(svg.match(/<[a-zA-Z][^>]*[^/]>/g)?.length ?? 0).toBe(svg.match(/<\/[a-zA-Z]+>/g)?.length ?? 0);
  });
});
