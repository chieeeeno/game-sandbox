import { describe, expect, it } from 'vitest';
import type { StageResult } from '../game/scoring';
import { sanitizeSave, SaveStore, STORAGE_KEY } from './storage';
import type { SaveData, StorageLike } from './storage';

function memory(initial?: string): StorageLike & { text: () => string | null } {
  let text = initial ?? null;
  return { getItem: () => text, setItem: (_key, value) => (text = value), text: () => text };
}

const FRESH: SaveData = { music: true, sound: true, vibration: true, fullscreen: false, storySeen: false, openAll: false, best: {}, chain: 0, stamps: [], outfits: {}, outfitsSeen: [] };

const win = (score: number, stars: 1 | 2 | 3): StageResult => ({ cleared: true, score, bonus: 0, stars });

describe('読み込みの検査', () => {
  it.each([null, 42, 'x', [], { best: 'x' }, { best: { '9-9': { score: 1 } } }])('おかしな内容 %j は既定値に戻す', (raw) => {
    expect(sanitizeSave(raw)).toEqual(FRESH);
  });

  it('一部だけ壊れていても、残りは生かす', () => {
    const save = sanitizeSave({ music: false, best: { '1-1': { score: 12000.7, stars: 9 }, '1-2': { score: Number.NaN, stars: 3 }, '1-3': { score: 5, stars: 3 } } });
    expect(save).toEqual({ ...FRESH, music: false, best: { '1-1': { score: 12000, stars: 1 }, '1-3': { score: 5, stars: 3 } } });
  });
});

describe('ごほうびの記録', () => {
  it('おかしな日付・知らないおめかし・負の数は捨てる', () => {
    const save = sanitizeSave({ chain: -3, stamps: ['2026-12-02', 'きのう', '2026-12-01', '2026-12-01', 5], outfits: { shiro: 'santa', sakura: 'tuxedo', だれか: 'ribbon' }, outfitsSeen: ['crown', 'ribbon', 7] });
    expect(save).toEqual({ ...FRESH, stamps: ['2026-12-01', '2026-12-02'], outfits: { shiro: 'santa' }, outfitsSeen: ['ribbon', 'crown'] });
  });

  it('前の版の記録も、そのまま読める', () => {
    const save = sanitizeSave({ music: true, sound: false, storySeen: true, best: { '1-1': { score: 20000, stars: 2 } } });
    expect(save).toEqual({ ...FRESH, sound: false, storySeen: true, best: { '1-1': { score: 20000, stars: 2 } } });
  });

  it('スタンプは 1 日 1 つ。れんさは長い方を残す', () => {
    const store = new SaveStore(null);
    expect([store.stamp('2026-12-23'), store.stamp('2026-12-23'), store.stamp('2026-12-22')]).toEqual([true, false, true]);
    store.recordChain(3);
    store.recordChain(2);
    expect(store.progress).toEqual({ stars: 0, chain: 3, stamps: 2 });
  });

  it('まだもらっていないおめかしは着られない。記録を消したら、着ていたものも脱ぐ', () => {
    const storage = memory();
    const store = new SaveStore(storage);
    store.dress('shiro', 'ribbon');
    expect(store.outfitOf('shiro')).toBeNull();
    store.record('1-1', win(1, 3));
    store.dress('shiro', 'ribbon');
    expect(new SaveStore(storage).outfitOf('shiro')).toBe('ribbon');
    store.toggle('music');
    store.setFullscreen(true);
    store.reset();
    expect(new SaveStore(storage).data).toEqual({ ...FRESH, music: false, fullscreen: true });
  });

  it('全部のステージを開けても、図鑑や進み具合は変わらない', () => {
    const store = new SaveStore(null);
    store.toggle('openAll');
    expect([store.isUnlocked('10-5'), store.isReached('10-5')]).toEqual([true, false]);
    expect(store.nextToPlay).toBe('1-1');
  });
});

describe('世界が増えたあとの記録', () => {
  it('4 つめの世界まで終えた人は、続きの 5 つめから始まる。前にもらったものは、そのまま使える', () => {
    const best = Object.fromEntries([1, 2, 3, 4].flatMap((w) => [1, 2, 3, 4, 5].map((n) => [`${w}-${n}`, { score: 50000, stars: 3 }])));
    const store = new SaveStore(memory(JSON.stringify({ storySeen: true, best, outfits: { shiro: 'crown' } })));
    expect(store.nextToPlay).toBe('5-1');
    expect([store.isUnlocked('5-1'), store.isUnlocked('5-2')]).toEqual([true, false]);
    expect(store.outfitOf('shiro')).toBe('crown');
    store.record('10-3', win(1000, 2));
    expect(store.data.best['10-3']).toEqual({ score: 1000, stars: 2 });
  });

  it('会ったもちうさは、たどり着いたステージで決まる', () => {
    const store = new SaveStore(null);
    expect([...store.metMochi]).toEqual(['shiro']);
    store.record('5-1', win(1, 1));
    expect(store.metMochi.has('kabo')).toBe(true);
    expect(store.metMochi.has('kashiwa')).toBe(false);
  });
});

describe('SaveStore', () => {
  it('壊れた文字列や、使えない保存領域でも遊べる', () => {
    expect(new SaveStore(memory('{こわれた')).nextToPlay).toBe('1-1');
    const broken: StorageLike = {
      getItem: () => { throw new Error('使えない'); },
      setItem: () => { throw new Error('いっぱい'); },
    };
    const store = new SaveStore(broken);
    expect(store.record('1-1', win(1000, 1))).toBe(true);
    expect(store.isUnlocked('1-2')).toBe(true);
    expect(new SaveStore(null).toggle('music')).toBe(false);
  });

  it('保存した内容を、次に開いたときに読み戻せる', () => {
    const storage = memory();
    const store = new SaveStore(storage);
    store.record('1-1', win(20000, 2));
    store.toggle('sound');
    store.markStorySeen();
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull();
    expect(new SaveStore(storage).data).toEqual(store.data);
  });

  it('得点と星は、それぞれ良い方を残す', () => {
    const store = new SaveStore(null);
    expect(store.record('1-1', win(20000, 3))).toBe(true);
    expect(store.record('1-1', win(15000, 1))).toBe(false);
    expect(store.data.best['1-1']).toEqual({ score: 20000, stars: 3 });
    expect(store.totalStars).toBe(3);
  });

  it('失敗した結果は記録しない', () => {
    const store = new SaveStore(null);
    expect(store.record('1-1', { cleared: false, score: 99999, bonus: 0, stars: 0 })).toBe(false);
    expect(store.data.best).toEqual({});
  });

  it('クリアすると次のステージだけが開く。世界をまたいでも続く', () => {
    const store = new SaveStore(null);
    expect([store.isUnlocked('1-1'), store.isUnlocked('1-2')]).toEqual([true, false]);
    store.record('1-1', win(1, 1));
    expect([store.isUnlocked('1-2'), store.isUnlocked('1-3')]).toEqual([true, false]);
    expect(store.nextToPlay).toBe('1-2');
    store.record('1-5', win(1, 1));
    expect(store.isUnlocked('2-1')).toBe(true);
  });
});
