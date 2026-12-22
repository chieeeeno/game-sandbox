// @vitest-environment happy-dom
import { Container } from 'pixi.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY } from '../core/storage';
import { STAGES } from '../game/stages/index';
import type { Renderer } from '../gfx/renderer';
import { FakeStore, stubCanvas } from '../testing/fakes';
import { App } from './app';

let store: FakeStore;
vi.mock('../gfx/textures', () => ({ TextureStore: function TextureStore() { return store; } }));

/** 指定した数のステージをクリアした記録を入れておく。 */
function saveCleared(count: number): void {
  const best = Object.fromEntries(STAGES.slice(0, count).map(({ id }) => [id, { score: 30000, stars: 3 }]));
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ storySeen: true, best }));
}

describe('App', () => {
  let ui: HTMLElement;
  let canvas: HTMLCanvasElement;
  let app: App;
  const has = (selector: string): boolean => ui.querySelector(selector) !== null;
  const press = (selector: string): void => ui.querySelector<HTMLButtonElement>(selector)!.click();
  const appears = (selector: string): Promise<void> => vi.waitFor(() => expect(has(selector)).toBe(true));
  const boot = (): void => {
    store = new FakeStore();
    canvas = document.createElement('canvas');
    ui = document.createElement('div');
    const root = document.createElement('main');
    root.append(canvas, ui);
    document.body.replaceChildren(root);
    const renderer = { viewport: { width: 844, height: 390 }, resolution: 1, root: new Container(), render: vi.fn(), resize: vi.fn() };
    app = new App(renderer as unknown as Renderer, canvas, ui);
  };

  beforeEach(() => {
    localStorage.clear();
    stubCanvas();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('初めて遊ぶときは、お話のあとすぐに最初のステージが始まる', async () => {
    boot();
    await app.openTitle();
    press('.pill.big');
    for (let i = 0; i < 3; i++) press('.story .pill');
    await appears('.hud');
    expect(app.current?.session.stage.id).toBe('1-1');
  });

  it('2 回目からは、お話を飛ばしてステージ選択が開く。続きの世界から始まる', async () => {
    saveCleared(6);
    boot();
    await app.openTitle();
    press('.pill.big');
    await appears('.map-screen');
    expect(ui.querySelector('.sign')?.textContent).toContain('おつきみの おか');
  });

  it('新しい世界に入るときは、お話を 1 回だけ見せる', async () => {
    saveCleared(5);
    boot();
    await app.openMap(2);
    press('.spot.is-next');
    expect(ui.querySelector('.story-text')?.textContent).toContain('おつきみの おか');
    for (let i = 0; i < 2; i++) press('.story .pill');
    await appears('.hud');
    expect(app.current?.session.stage.id).toBe('2-1');
    // やりなおしや、2 回目からは出さない
    await app.openMap(2);
    press('.spot.is-next');
    await appears('.hud');
    expect(has('.story')).toBe(false);
  });

  it('ボスをクリアして「つぎへ」を押すと、結果の小窓が閉じて次の世界のお話になる', async () => {
    saveCleared(4);
    boot();
    const play = await app.startStage('1-5');
    vi.useFakeTimers();
    play!.session.world.tanukis.forEach((t) => t.body.setTransform({ x: 60, y: 1 }, 0));
    for (let i = 0; i < 900 && !has('.result-panel'); i++) {
      play!.update(1 / 60);
      vi.advanceTimersByTime(1000 / 60);
    }
    vi.useRealTimers();
    [...ui.querySelectorAll('button')].find((b) => b.textContent === 'つぎへ')!.click();
    expect(has('.result-panel')).toBe(false);
    expect(ui.querySelectorAll('.overlay')).toHaveLength(1);
    expect(ui.querySelector('.story-text')?.textContent).toContain('おつきみの おか');
  });

  it('絵を用意している間に別の画面へ移ったら、あとから古い画面に戻ったりしない', async () => {
    boot();
    await app.openTitle();
    store.delay = 60;
    const slow = app.openMap(2);
    store.delay = 5;
    await app.openMap(3);
    await slow;
    expect(ui.querySelector('.sign')?.textContent).toContain('ゆきぐにの やま');
  });

  it('時間がかかるときは、準備中の表示を出す', async () => {
    boot();
    store.delay = 400;
    const opening = app.openMap(1);
    await appears('.loading');
    await opening;
    expect(has('.loading')).toBe(false);
  });

  it('世界を移ると、前の世界の背景を捨てる', async () => {
    boot();
    await app.openMap(1);
    expect(store.keys.has('scenery/1/far')).toBe(true);
    await app.openMap(2);
    expect(store.keys.has('scenery/1/far')).toBe(false);
    expect(store.keys.has('scenery/2/far')).toBe(true);
    await app.startStage('2-1');
    await app.startStage('2-2');
    expect([...store.keys].filter((k) => k.startsWith('terrain/'))).toEqual(['terrain/2-2/0']);
  });

  it('キーボードで、一時停止とやりなおしができる', async () => {
    boot();
    await app.startStage('1-1');
    const first = app.current;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    expect(has('.pause-panel')).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    expect(has('.pause-panel')).toBe(false);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }));
    await vi.waitFor(() => expect(app.current).not.toBe(first));
    expect(app.current?.session.stage.id).toBe('1-1');
  });

  it('別のアプリへ移ると、自動で一時停止する', async () => {
    boot();
    await app.startStage('1-1');
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(ui.querySelectorAll('.pause-panel')).toHaveLength(1);
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(has('.pause-panel')).toBe(true);
  });

  it('設定を切り替えると保存される', async () => {
    boot();
    await app.openTitle();
    press('[aria-label="せってい"]');
    press('.setting');
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toMatchObject({ music: false, sound: true });
    press('.settings-panel .pill');
    await vi.waitFor(() => expect(has('.settings-panel')).toBe(false));
  });

  it('記録を消すと、本当に最初からになる。新しい世界のお話も、もう一度見られる', async () => {
    saveCleared(5);
    boot();
    await app.openMap(2);
    press('.spot.is-next');
    expect(has('.story')).toBe(true);
    await app.openTitle();
    press('[aria-label="せってい"]');
    press('.quiet');
    press('.eraser .pill.pink');
    await vi.waitFor(() => expect(ui.querySelector('.pill.big')?.textContent).toContain('あそぶ'));
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).best).toEqual({});
    await app.openMap(2);
    expect(ui.querySelectorAll('.spot.is-locked')).toHaveLength(5);
    // 全部のステージを開けて、もう一度 2-1 に入ると、またお話から始まる
    await app.openTitle();
    press('[aria-label="せってい"]');
    [...ui.querySelectorAll<HTMLButtonElement>('.setting')].at(-1)!.click();
    await app.openMap(2);
    press('.spot');
    expect(has('.story')).toBe(true);
  });

  it('おだいを選ぶと、今日のおだいが始まる。やりなおしても、おだいのまま', async () => {
    saveCleared(3);
    boot();
    await app.openDaily();
    expect(has('.daily-screen')).toBe(true);
    press('.daily-card .pill');
    await appears('.hud');
    const first = app.current;
    expect(first?.session.stage.name).toBe('きょうの おだい');
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }));
    await vi.waitFor(() => expect(app.current).not.toBe(first));
    expect(app.current?.session.stage.name).toBe('きょうの おだい');
  });

  it('おめかしを替えて題名に戻ると、並んでいるもちうさも着替えている', async () => {
    saveCleared(5);
    boot();
    await app.openTitle();
    expect(store.keys.has('outfit/santa/shiro')).toBe(false);
    await app.openDress();
    [...ui.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'サンタぼうし')!.click();
    press('.map-head button');
    await appears('.title-screen');
    expect(store.keys.has('outfit/santa/shiro')).toBe(true);
  });
});
