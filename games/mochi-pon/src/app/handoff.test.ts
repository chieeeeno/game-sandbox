// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { SaveStore } from '../core/storage';
import type { StorageLike } from '../core/storage';
import { STAGES } from '../game/stages/index';
import { keepAddress, offerSave, receiveSave } from './handoff';

const PAGE = 'https://game.test/play/?from=friend';

function memory(): StorageLike & { text: string | null } {
  const box: StorageLike & { text: string | null } = { text: null, getItem: () => box.text, setItem: (_key, value) => void (box.text = value) };
  return box;
}

/** 全部のステージを遊んで、1 年分のスタンプを集めた記録。 */
function veteran(): StorageLike {
  const storage = memory();
  const save = new SaveStore(storage);
  for (const { id } of STAGES) save.record(id, { cleared: true, score: 34567, bonus: 0, stars: 3 });
  for (let day = 0; day < 365; day++) save.stamp(new Date(Date.UTC(2026, 0, 1 + day)).toISOString().slice(0, 10));
  save.dress('shiro', 'santa');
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
    expect(new SaveStore(home).totalStars).toBe(STAGES.length * 3);
    expect(location.href).toBe(PAGE);
  });

  it('アイコンから 2 回目に開いたときは、そのあと遊んだ記録をそのまま使う', () => {
    offerSave(veteran());
    const home = memory();
    new SaveStore(home).recordChain(4);
    const played = home.text;
    receiveSave(home, true);
    expect(home.text).toBe(played);
  });

  it('続けて遊んだら、アドレスの記録も新しくなる', () => {
    const safari = memory();
    const save = new SaveStore(safari);
    save.record('1-1', { cleared: true, score: 20000, bonus: 0, stars: 2 });
    offerSave(safari);
    save.onSave = () => offerSave(safari);
    save.record('1-2', { cleared: true, score: 30000, bonus: 0, stars: 3 });
    const home = memory();
    receiveSave(home, true);
    expect(new SaveStore(home).totalStars).toBe(5);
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
    expect(new SaveStore(home).nextToPlay).toBe('1-1');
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
