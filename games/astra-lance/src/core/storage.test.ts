/** 保存まわりのテスト。 */
import { describe, expect, it } from 'vitest';
import { createDefaultSave, sanitizeSave, SaveStore, STORAGE_KEY } from './storage';
import type { StorageLike } from './storage';

/**
 * メモリ上だけの保存領域を作る。
 * @param initial 最初に入れておく文字列
 * @returns 保存領域と中身
 */
function memoryStorage(initial?: string): StorageLike & { readonly items: Map<string, string> } {
  const items = new Map<string, string>();
  if (initial !== undefined) items.set(STORAGE_KEY, initial);
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
  };
}

describe('sanitizeSave', () => {
  it('空や想定外の型なら初期状態になる', () => {
    expect(sanitizeSave(null)).toEqual(createDefaultSave());
    expect(sanitizeSave('こわれた値')).toEqual(createDefaultSave());
  });

  it('おかしな項目だけを既定値に置き換える', () => {
    const save = sanitizeSave({
      settings: { difficulty: 'impossible', music: 9, effects: 'loud', invertY: true, quality: 'low' },
      progress: { unlocked: 7, best: { 1: { score: 1200.7, rank: 'A' }, 2: { score: -5, rank: 'S' } } },
    });
    expect(save.settings.difficulty).toBe('normal');
    expect(save.settings.music).toBe(1);
    expect(save.settings.effects).toBe(0.8);
    expect(save.settings.invertY).toBe(true);
    expect(save.settings.quality).toBe('low');
    expect(save.progress.unlocked).toBe(1);
    expect(save.progress.best).toEqual({ 1: { score: 1200, rank: 'A' } });
  });
});

describe('SaveStore', () => {
  it('保存した内容を読み直せる', () => {
    const storage = memoryStorage();
    const store = new SaveStore(storage);
    store.data.settings.difficulty = 'hard';
    store.save();
    expect(new SaveStore(storage).data.settings.difficulty).toBe('hard');
  });

  it('壊れた文字列や使えない保存領域でも動く', () => {
    expect(new SaveStore(memoryStorage('{壊れ')).data).toEqual(createDefaultSave());
    expect(() => new SaveStore(null).save()).not.toThrow();
    const broken: StorageLike = {
      getItem: () => {
        throw new Error('使えません');
      },
      setItem: () => {
        throw new Error('使えません');
      },
    };
    expect(() => new SaveStore(broken).save()).not.toThrow();
  });

  it('クリアすると次のステージが開き、良い記録だけを残す', () => {
    const store = new SaveStore(memoryStorage());
    expect(store.recordClear(1, 5000, 'B')).toBe(true);
    expect(store.data.progress.unlocked).toBe(2);
    expect(store.recordClear(1, 3000, 'A')).toBe(false);
    expect(store.data.progress.best[1]).toEqual({ score: 5000, rank: 'A' });
    store.recordClear(3, 100, 'D');
    expect(store.data.progress.completed).toBe(true);
    expect(store.data.progress.unlocked).toBe(2);
  });
});
