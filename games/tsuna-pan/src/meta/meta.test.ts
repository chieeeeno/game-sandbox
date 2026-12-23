import { describe, expect, it } from 'vitest';
import { MEDAL_COUNT } from '../art/medals';
import { BOTS, playThrough } from '../game/bot';
import { BREADS, STARTERS } from '../game/breads';
import type { BreadKind } from '../game/breads';
import { MAX_LEVEL } from '../game/skills';
import { growthOf, needAt } from './levels';
import { advance, ordersOf } from './orders';
import type { PlayResult } from './orders';
import { rankOf, rankProgress, rankReward, RANKS } from './ranks';
import { CARDS, doneLines, FIRST_STAMPS, isComplete, LINES, stampCard, turnCard } from './stamps';
import type { StampState } from './stamps';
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
  const result = (more: Partial<PlayResult['stats']> = {}, score = 70_000): PlayResult => ({ lead: 'tsuna', score, coins: 50, stats: { chain: 6, combo: 16, fevers: 2, skills: 2, bombs: 2, guests: 2, popped: { tsuna: 30 }, ...more } });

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

describe('ランク', () => {
  it('上のランクほど、高い点が要り、もらえるコインも多い。メダルも同じ数だけある', () => {
    RANKS.slice(1).forEach((rank, i) => {
      expect(rank.score).toBeGreaterThan(RANKS[i]!.score);
      expect(rank.reward).toBeGreaterThan(RANKS[i]!.reward);
    });
    expect(RANKS[0]).toMatchObject({ score: 0, reward: 0 });
    expect(MEDAL_COUNT).toBe(RANKS.length);
  });

  it('ちょうどの点で上がり、次までの近さが分かる', () => {
    const [, second, third] = RANKS;
    expect([rankOf(0), rankOf(second!.score - 1), rankOf(second!.score), rankOf(1e9)]).toEqual([0, 0, 1, RANKS.length - 1]);
    expect(rankProgress(second!.score)).toEqual({ next: third, rate: 0, left: third!.score - second!.score });
    expect(rankProgress((second!.score + third!.score) / 2).rate).toBeCloseTo(0.5);
    expect(rankProgress(1e9)).toEqual({ next: null, rate: 1, left: 0 });
  });

  it('飛びこえたランクのコインも、まとめてもらえる', () => {
    expect(rankReward(0, RANKS[3]!.score)).toBe(RANKS[1]!.reward + RANKS[2]!.reward + RANKS[3]!.reward);
    expect(rankReward(RANKS[3]!.score, RANKS[3]!.score + 5)).toBe(0);
  });

  it('初めての人は下の方、慣れた人は上の方のランクになる', () => {
    const rank = (style: keyof typeof BOTS): number => rankOf(playThrough({ lead: 'tsuna', others: STARTERS.filter((k) => k !== 'tsuna'), seed: 6 }, BOTS[style]).score);
    expect(rank('beginner')).toBeGreaterThanOrEqual(1);
    expect(rank('beginner')).toBeLessThanOrEqual(4);
    expect(rank('skilled')).toBeGreaterThanOrEqual(6);
  });
});

describe('スタンプカード', () => {
  const play = (more: Partial<PlayResult> = {}, stats: Partial<PlayResult['stats']> = {}): PlayResult => ({ lead: 'tsuna', score: 0, coins: 0, ...more, stats: { chain: 0, combo: 0, fevers: 0, skills: 0, bombs: 0, guests: 0, popped: {}, ...stats } });
  const full = (card: number): StampState => ({ card, progress: CARDS[card]!.missions.map(({ goal }) => goal) });
  /** どの目標にも足りる、すごい回。 */
  const great = (lead: BreadKind): PlayResult => play({ lead, score: 2e6, coins: 9999 }, { chain: 50, combo: 500, fevers: 99, skills: 99, bombs: 99, guests: 99, popped: Object.fromEntries(STARTERS.map((kind) => [kind, 9999])) });

  it('どのカードも 9 ますで、初めから持っているパンだけで、すべて押せる', () => {
    CARDS.forEach((card, index) => {
      expect(card.missions, card.name).toHaveLength(9);
      expect(new Set(card.missions.map(({ text }) => text)).size, card.name).toBe(9);
      let state: StampState = { card: index, progress: FIRST_STAMPS.progress };
      // plays のように、何回も遊ばないと終わらないものもある
      for (let i = 0; i < 60 && !isComplete(state); i++) state = stampCard(state, great(STARTERS[i % STARTERS.length]!)).state;
      expect(isComplete(state), card.name).toBe(true);
    });
  });

  it('パンの名前は、図鑑の名前と同じ', () => {
    for (const { picture, text } of CARDS.flatMap(({ missions }) => missions)) if (picture in BREADS) expect(text).toContain(BREADS[picture as BreadKind].name);
  });

  it('後のカードほど、もらえるコインが多い', () => {
    CARDS.slice(1).forEach((card, i) => {
      expect(card.line).toBeGreaterThan(CARDS[i]!.line);
      expect(card.all).toBeGreaterThan(CARDS[i]!.all);
    });
  });

  it('列がそろうごとにコインがもらえ、同じ列では 2 回もらえない', () => {
    const first = stampCard(FIRST_STAMPS, play({ score: 45_000 }, { chain: 5, combo: 12 }));
    expect(first.news).toEqual({ stamped: [0, 1, 2], lines: 1, complete: false, reward: CARDS[0]!.line });
    expect(stampCard(first.state, play({ score: 45_000 }, { chain: 5, combo: 12 })).news).toMatchObject({ stamped: [], lines: 0, reward: 0 });
    expect(doneLines(first.state)).toEqual([LINES[0]]);
  });

  it('最後の 1 ますで、列とカード全部のぶんがまとめてもらえる', () => {
    const almost: StampState = { card: 0, progress: full(0).progress.map((goal, i) => (i === 4 ? goal - 1 : goal)) };
    // まんなかのますは、縦・横・ななめの 4 列にふくまれる
    expect(stampCard(almost, play()).news).toEqual({ stamped: [4], lines: 4, complete: true, reward: CARDS[0]!.line * 4 + CARDS[0]!.all });
  });

  it('そろったあとに遊んだぶんは、次のカードに押される。最後のカードでは止まる', () => {
    expect(turnCard(FIRST_STAMPS)).toBe(FIRST_STAMPS);
    expect(turnCard(full(0))).toEqual({ card: 1, progress: FIRST_STAMPS.progress });
    const next = stampCard(full(0), play({}, { chain: 7 }));
    expect(next.state.card).toBe(1);
    expect(next.news.stamped).toEqual([2]);
    const last = full(CARDS.length - 1);
    expect(turnCard(last)).toBe(last);
    expect(stampCard(last, great('tsuna')).news).toMatchObject({ stamped: [], complete: false, reward: 0 });
  });
});
