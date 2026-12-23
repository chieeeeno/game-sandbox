// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { SaveStore } from '../core/storage';
import type { StorageLike } from '../core/storage';
import { BREAD_KINDS } from '../game/breads';
import { keepAddress, offerSave, receiveSave } from './handoff';

const PAGE = 'https://game.test/play/?from=friend';

function memory(): StorageLike & { text: string | null } {
  const box: StorageLike & { text: string | null } = { text: null, getItem: () => box.text, setItem: (_key, value) => void (box.text = value) };
  return box;
}

/** 全部のパンを集めて、よく育てた記録。 */
function veteran(): StorageLike {
  const storage = memory();
  const save = new SaveStore(storage);
  save.data.coins = 99_999;
  for (const kind of BREAD_KINDS) save.buy(kind);
  save.finish({ lead: 'tsuna', score: 654_321, coins: 321, stats: { chain: 14, combo: 88, fevers: 5, skills: 6, bombs: 9, guests: 7, popped: { tsuna: 900, moka: 250 } } }, '2026-12-23');
  save.markTaught();
  return storage;
}

const visit = (url: string): void => (window as unknown as { happyDOM: { setURL: (url: string) => void } }).happyDOM.setURL(url);

describe('ホーム画面への記録の引き継ぎ', () => {
  beforeEach(() => visit(PAGE));

  it('追加したアイコンから初めて開くと、Safari で遊んだ続きから始まる', () => {
    const safari = veteran();
    offerSave(safari);
    // アイコンに残るのは、アドレスだけ
    const saved = location.href;
    expect(saved).toMatch(/^https:\/\/game\.test\/play\/\?from=friend&save=[\w-]+$/);
    const home = memory();
    visit(saved);
    receiveSave(home, true);
    expect(new SaveStore(home).data).toEqual(new SaveStore(safari).data);
    expect(new SaveStore(home).owned).toEqual(BREAD_KINDS);
    expect(location.href).toBe(PAGE);
  });

  it('アイコンから 2 回目に開いたときは、そのあと遊んだ記録をそのまま使う', () => {
    offerSave(veteran());
    const home = memory();
    new SaveStore(home).markTaught();
    const played = home.text;
    receiveSave(home, true);
    expect(home.text).toBe(played);
  });

  it('続けて遊んだら、アドレスの記録も新しくなる', () => {
    const safari = memory();
    const save = new SaveStore(safari);
    save.markTaught();
    offerSave(safari);
    save.onSave = () => offerSave(safari);
    save.data.coins = 300;
    save.buy('berry');
    const home = memory();
    receiveSave(home, true);
    expect(new SaveStore(home).owns('berry')).toBe(true);
  });

  it('まだ遊んでいなければ、アドレスには何も書かない', () => {
    offerSave(memory());
    expect(location.href).toBe(PAGE);
    expect(() => offerSave(null)).not.toThrow();
  });

  it('人からもらったリンクに記録がついていても、ブラウザでは受け取らない', () => {
    offerSave(veteran());
    const mine = memory();
    receiveSave(mine, false);
    expect(mine.text).toBeNull();
    expect(location.href).toBe(PAGE);
  });

  it.each(['こわれた', 'e30', '%%%', 'A'])('読めない記録 %s がついていても、最初から遊べる', (broken) => {
    visit(`https://game.test/?save=${encodeURIComponent(broken)}`);
    const home = memory();
    expect(() => receiveSave(home, true)).not.toThrow();
    expect(new SaveStore(home).data.lead).toBe('tsuna');
  });

  it('保存領域が使えなくても止まらない', () => {
    offerSave(veteran());
    const refuse = (): never => { throw new Error('使えない'); };
    expect(() => receiveSave({ getItem: refuse, setItem: refuse }, true)).not.toThrow();
    visit(PAGE);
    expect(() => receiveSave(null, true)).not.toThrow();
  });

  it('manifest を外して、開いているアドレスがアイコンに残るようにする', () => {
    document.head.innerHTML = '<link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="./apple-touch-icon.png">';
    keepAddress();
    expect([...document.querySelectorAll('link')].map((link) => link.rel)).toEqual(['apple-touch-icon']);
    expect(keepAddress).not.toThrow();
  });
});
