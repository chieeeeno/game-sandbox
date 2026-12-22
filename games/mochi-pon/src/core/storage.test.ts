import { describe, expect, it } from 'vitest';
import type { StageResult } from '../game/scoring';
import { sanitizeSave, SaveStore, STORAGE_KEY } from './storage';
import type { StorageLike } from './storage';

function memory(initial?: string): StorageLike & { text: () => string | null } {
  let text = initial ?? null;
  return { getItem: () => text, setItem: (_key, value) => (text = value), text: () => text };
}

const win = (score: number, stars: 1 | 2 | 3): StageResult => ({ cleared: true, score, bonus: 0, stars });

describe('読み込みの検査', () => {
  it.each([null, 42, 'x', [], { best: 'x' }, { best: { '9-9': { score: 1 } } }])('おかしな内容 %j は既定値に戻す', (raw) => {
    expect(sanitizeSave(raw)).toEqual({ music: true, sound: true, vibration: true, storySeen: false, best: {} });
  });

  it('一部だけ壊れていても、残りは生かす', () => {
    const save = sanitizeSave({ music: false, best: { '1-1': { score: 12000.7, stars: 9 }, '1-2': { score: Number.NaN, stars: 3 }, '1-3': { score: 5, stars: 3 } } });
    expect(save).toEqual({ music: false, sound: true, vibration: true, storySeen: false, best: { '1-1': { score: 12000, stars: 1 }, '1-3': { score: 5, stars: 3 } } });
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
