import { describe, expect, it } from 'vitest';
import { STARTERS } from '../game/breads';
import { MAX_LEVEL } from '../game/skills';
import { growthOf, needAt } from './levels';
import { advance, ordersOf } from './orders';
import type { PlayResult } from './orders';
import { canUse, seasonOf, THEME_IDS, themeOn, THEMES } from './themes';

describe('レベル', () => {
  it('消した数だけ育ち、いちばん上で止まる', () => {
    expect(growthOf(0)).toEqual({ level: 1, into: 0, need: needAt(1) });
    expect(growthOf(needAt(1) - 1).level).toBe(1);
    expect(growthOf(needAt(1) + 5)).toEqual({ level: 2, into: 5, need: needAt(2) });
    expect(growthOf(1e9)).toEqual({ level: MAX_LEVEL, into: 0, need: 0 });
  });

  it('上のレベルほど、たくさん要る', () => {
    for (let level = 2; level < MAX_LEVEL; level++) expect(needAt(level)).toBeGreaterThan(needAt(level - 1));
  });
});

describe('きょうの ちゅうもん', () => {
  const days = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));
  const result = (more: Partial<PlayResult['stats']> = {}, score = 70_000): PlayResult => ({ score, stats: { chain: 6, combo: 16, fevers: 2, skills: 2, bombs: 2, guests: 2, popped: { tsuna: 30 }, ...more } });

  it('毎日 3 つ。同じ日なら同じ内容で、むずかしいほどコインが多い', () => {
    for (const day of days) {
      const orders = ordersOf(day, STARTERS);
      expect(orders).toHaveLength(3);
      expect(new Set(orders.map((o) => o.text)).size).toBe(3);
      expect(orders.map((o) => o.text)).toEqual(ordersOf(day, STARTERS).map((o) => o.text));
      expect(orders[0]!.reward).toBeLessThan(orders[2]!.reward);
      for (const order of orders) expect(order.goal).toBeGreaterThan(0);
    }
    expect(new Set(days.map((day) => ordersOf(day, STARTERS).map((o) => o.text).join())).size).toBeGreaterThan(40);
  });

  it('足していく注文は積み重なり、1 回でやりとげる注文はいちばん良い回だけを見る', () => {
    const all = days.flatMap((day) => ordersOf(day, STARTERS));
    const adding = all.find((o) => o.adds && o.text.startsWith('フィーバー'))!;
    expect(advance(adding, 1, result())).toBe(Math.min(adding.goal, 3));
    const single = all.find((o) => !o.adds && o.text.startsWith('コンボ'))!;
    expect(advance(single, 12, result({ combo: 5 }))).toBe(12);
    expect(advance(single, 0, result({ combo: 999 }))).toBe(single.goal);
  });

  it('どの注文も、遊んだ結果から進み具合を読める', () => {
    for (const order of days.flatMap((day) => ordersOf(day, STARTERS))) {
      const step = order.read(result({ popped: Object.fromEntries(STARTERS.map((kind) => [kind, 10])) }));
      expect(step, order.text).toBeGreaterThan(0);
    }
  });
});

describe('もようがえ', () => {
  const YEAR = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));

  it('季節の始まりと終わりの日も、その季節の模様になる', () => {
    expect(['2026-12-01', '2026-12-25', '2026-12-26', '2027-03-15', '2027-04-20', '2027-04-21', '2027-07-01', '2027-08-31', '2027-10-31', '2027-11-01'].map(seasonOf)).toEqual(['xmas', 'xmas', null, 'sakura', 'sakura', null, 'umi', 'umi', 'hallo', null]);
  });

  it('季節どうしは重ならない', () => {
    for (const day of YEAR) expect(THEME_IDS.filter((id) => { const { season } = THEMES[id]; return season && season[0] <= day.slice(5) && day.slice(5) <= season[1]; }).length).toBeLessThanOrEqual(1);
  });

  it('おまかせなら季節に合わせ、選んだ模様が使えなくなったら、おまかせに戻る', () => {
    expect([themeOn('auto', [], '2026-12-10'), themeOn('auto', [], '2027-02-10')]).toEqual(['xmas', 'asa']);
    expect([themeOn('xmas', [], '2026-12-10'), themeOn('xmas', [], '2027-02-10'), themeOn('xmas', ['xmas'], '2027-02-10')]).toEqual(['xmas', 'asa', 'xmas']);
    // 季節の間でも、いつもの模様を選べる
    expect(themeOn('asa', [], '2026-12-10')).toBe('asa');
    expect([canUse('hoshi', [], '2026-12-10'), canUse('hoshi', ['hoshi'], '2026-12-10')]).toEqual([false, true]);
  });
});
