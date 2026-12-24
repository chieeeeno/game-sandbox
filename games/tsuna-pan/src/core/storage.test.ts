import { describe, expect, it } from 'vitest';
import { BREAD_KINDS, BREADS, STARTERS } from '../game/breads';
import type { Stats } from '../game/session';
import { needAt } from '../meta/levels';
import type { PlayResult } from '../meta/orders';
import { rankReward, RANKS } from '../meta/ranks';
import { CARDS } from '../meta/stamps';
import { sanitizeSave, SaveStore, STORAGE_KEY } from './storage';
import type { StorageLike } from './storage';

function memory(initial?: string): StorageLike {
  let text = initial ?? null;
  return { getItem: () => text, setItem: (_key, value) => void (text = value) };
}

const stats = (more: Partial<Stats> = {}): Stats => ({ chain: 5, combo: 10, fevers: 1, skills: 1, bombs: 1, guests: 1, popped: {}, ...more });
const FRESH = sanitizeSave(null);

describe('読み込みの検査', () => {
  it('初めは、5 種類のパンを持っている', () => {
    expect(new SaveStore(null).owned).toEqual(STARTERS);
    expect(STARTERS).toHaveLength(5);
    expect(FRESH).toMatchObject({ coins: 0, lead: 'tsuna', taught: false, plays: 0, fullscreen: false });
  });

  it.each([null, 42, 'x', [], { breads: 'x' }, { best: 7, orders: null }, { lead: 'いない', coins: -5 }])('おかしな内容 %j は既定値に戻す', (raw) => {
    expect(sanitizeSave(raw)).toEqual(FRESH);
  });

  it('一部だけ壊れていても、残りは生かす', () => {
    const save = sanitizeSave({ coins: 120.8, music: false, lead: 'berry', breads: { berry: 33.3, tsuna: Number.NaN, だれか: 5 }, best: { score: 5000, chain: 'x' }, orders: { date: 'きのう', progress: [3, 'x'] } });
    expect(save).toMatchObject({ coins: 120, music: false, lead: 'berry', best: { score: 5000, chain: 0, combo: 0 }, orders: { date: '', progress: [3, 0, 0] } });
    expect(save.breads).toEqual({ tsuna: 0, moka: 0, piyo: 0, miru: 0, kame: 0, berry: 33 });
  });

  it('持っていないパンは、自分のパンにできない', () => {
    expect(sanitizeSave({ lead: 'korone' }).lead).toBe('tsuna');
    const store = new SaveStore(null);
    store.choose('korone');
    expect(store.data.lead).toBe('tsuna');
    store.choose('moka');
    expect(store.data.lead).toBe('moka');
  });
});

describe('レシピを買う', () => {
  it('コインが足りれば買えて、すぐに自分のパンになる。同じものは 2 回買えない', () => {
    const store = new SaveStore(null);
    expect([store.canBuy, store.buy('berry')]).toEqual([false, false]);
    store.data.coins = BREADS.berry.price + 10;
    expect(store.canBuy).toBe(true);
    expect(store.buy('berry')).toBe(true);
    expect([store.data.coins, store.owns('berry'), store.data.lead]).toEqual([10, true, 'berry']);
    expect(store.buy('berry')).toBe(false);
  });

  it('全部買うのに要るコインは、遊んでいれば届く額', () => {
    const total = BREAD_KINDS.reduce((sum, kind) => sum + BREADS[kind].price, 0);
    expect(total).toBeGreaterThan(3000);
    expect(total).toBeLessThan(12_000);
  });

  it('足りないときは使えない', () => {
    const store = new SaveStore(null);
    store.data.coins = 50;
    expect([store.spend(60), store.data.coins, store.spend(50), store.data.coins]).toEqual([false, 50, true, 0]);
  });
});

describe('もようがえ', () => {
  it('買ったものだけが残り、使えない模様は選べない', () => {
    const storage = memory();
    const store = new SaveStore(storage);
    expect([store.themeOn('2026-12-23'), store.themeOn('2026-05-01')]).toEqual(['xmas', 'asa']);
    expect(store.decorate('hoshi', '2026-12-23')).toBe(false);
    expect(store.buyTheme('hoshi')).toBe(false);
    store.data.coins = 2000;
    expect([store.buyTheme('hoshi'), store.buyTheme('hoshi'), store.buyTheme('asa')]).toEqual([true, false, false]);
    expect(new SaveStore(storage).data).toMatchObject({ coins: 1100, theme: 'hoshi', themes: ['hoshi'] });
    expect(store.decorate('auto', '2026-12-23')).toBe(true);
    expect(store.themeOn('2026-12-23')).toBe('xmas');
  });

  it('知らない模様や、おかしな名前は取り除く', () => {
    expect(sanitizeSave({ theme: 'uchu', themes: ['umi', 'uchu', 'umi', 3, 'toString'] })).toMatchObject({ theme: 'auto', themes: ['umi'] });
    expect(sanitizeSave({ lead: 'toString', breads: { constructor: 5 } }).lead).toBe('tsuna');
  });
});

describe('遊んだあと', () => {
  it('最高記録とコインが残り、消したパンが育つ', () => {
    const storage = memory();
    const store = new SaveStore(storage);
    const summary = store.finish({ lead: 'tsuna', score: 12_340, coins: 25, stats: stats({ chain: 8, popped: { tsuna: needAt(1), moka: 3, korone: 9 } }) }, '2026-12-23');
    expect(summary.isBest).toBe(true);
    expect(summary.levelUps).toEqual([{ kind: 'tsuna', level: 2 }]);
    const { data } = new SaveStore(storage);
    expect(data).toMatchObject({ plays: 1, guests: 1, best: { score: 12_340, chain: 8, combo: 10 } });
    expect(data.breads).toMatchObject({ tsuna: needAt(1), moka: 3 });
    // 持っていないパンは育たない
    expect(data.breads.korone).toBeUndefined();
    expect(store.finish({ lead: 'tsuna', score: 100, coins: 0, stats: stats() }, '2026-12-23').isBest).toBe(false);
    expect(store.data.best.score).toBe(12_340);
  });

  it('もらえるコインの合計は、注文・ランク・スタンプを足したものになる', () => {
    const store = new SaveStore(null);
    const summary = store.finish({ lead: 'tsuna', score: 50_000, coins: 30, stats: stats({ chain: 6, combo: 20 }) }, '2026-12-23');
    // 1 枚目の上の 1 列（5 つなぎ・10 コンボ・4 万点）がそろう
    expect(summary.stamps).toMatchObject({ stamped: [0, 1, 2], lines: 1, complete: false, reward: CARDS[0]!.line });
    const orders = summary.orders.reduce((sum, order) => sum + order.reward, 0);
    expect(summary.reward).toBe(CARDS[0]!.line + rankReward(0, 50_000) + orders);
    expect(store.data.coins).toBe(30 + summary.reward);
  });

  it('おかしなスタンプの記録は、最初の状態に直す', () => {
    expect(sanitizeSave({ stamps: { card: 99, progress: [3, 'x', -1] } }).stamps).toEqual({ card: CARDS.length - 1, progress: [3, 0, 0, 0, 0, 0, 0, 0, 0] });
    expect(sanitizeSave({ stamps: 'x' }).stamps).toEqual(FRESH.stamps);
  });

  it('最高点でランクが上がったときだけ、コインがもらえる', () => {
    const store = new SaveStore(null);
    const play = (score: number): number | null => store.finish({ lead: 'tsuna', score, coins: 0, stats: stats() }, '2026-12-23').rankUp;
    expect(play(RANKS[2]!.score)).toBe(RANKS[1]!.reward + RANKS[2]!.reward);
    expect([play(RANKS[2]!.score + 100), play(500)]).toEqual([null, null]);
    expect(play(RANKS[3]!.score)).toBe(RANKS[3]!.reward);
  });

  it('注文をこなすと 1 回だけごほうびがもらえ、次の日は新しい注文になる', () => {
    const store = new SaveStore(null);
    const day = '2026-12-23';
    const great: PlayResult = { lead: 'tsuna', score: 900_000, coins: 0, stats: stats({ chain: 20, combo: 99, fevers: 9, skills: 9, bombs: 9, popped: Object.fromEntries(BREAD_KINDS.map((kind) => [kind, 200])) }) };
    const orders = Array.from({ length: 5 }, () => store.finish(great, day).orders);
    // 何回か遊んでこなすものもあるが、どれも 1 回ずつしか出ない
    expect(new Set(orders.flat().map(({ text }) => text)).size).toBe(3);
    expect(orders.flat()).toHaveLength(3);
    const reward = orders.flat().reduce((sum, order) => sum + order.reward, 0);
    const total = store.ordersOn(day).reduce((sum, { order }) => sum + order.reward, 0);
    expect(reward).toBe(total);
    expect(store.ordersOn(day).every(({ order, progress }) => progress === order.goal)).toBe(true);
    expect(store.ordersOn('2026-12-24').every(({ progress }) => progress === 0)).toBe(true);
  });
});

describe('保存', () => {
  it('壊れた文字列や、使えない保存領域でも遊べる', () => {
    expect(new SaveStore(memory('{こわれた')).data).toEqual(FRESH);
    const refuse = (): never => { throw new Error('使えない'); };
    const store = new SaveStore({ getItem: refuse, setItem: refuse });
    expect(store.toggle('music')).toBe(false);
    expect(() => store.finish({ lead: 'tsuna', score: 1, coins: 1, stats: stats() }, '2026-12-23')).not.toThrow();
  });

  it('記録を消しても、音や全画面の設定は残る', () => {
    const storage = memory();
    const store = new SaveStore(storage);
    store.data.coins = 5000;
    store.buy('leo');
    store.toggle('sound');
    store.setFullscreen(true);
    store.markTaught();
    store.reset();
    expect(new SaveStore(storage).data).toEqual({ ...FRESH, sound: false, fullscreen: true });
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it('保存するたびに知らせる', () => {
    let count = 0;
    const store = new SaveStore(memory());
    store.onSave = () => void count++;
    store.markTaught();
    store.markTaught();
    store.toggle('music');
    expect(count).toBe(2);
  });
});
