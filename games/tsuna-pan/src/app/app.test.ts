// @vitest-environment happy-dom
import { Container } from 'pixi.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY } from '../core/storage';
import type { SaveData } from '../core/storage';
import { GUEST, LAST_SPURT, READY_TIME, STEP } from '../game/balance';
import { at } from '../game/board';
import { BOOSTS } from '../game/boosts';
import { clusters, longestPath } from '../game/links';
import { VOICES } from '../game/voices';
import type { Renderer } from '../gfx/renderer';
import type { ShopView } from '../gfx/shopView';
import { CARDS } from '../meta/stamps';
import { THEMES } from '../meta/themes';
import { FakeStore, stubCanvas, stubFullscreen } from '../testing/fakes';
import { App } from './app';
import type { Play } from './play';

let store: FakeStore;
vi.mock('../gfx/textures', () => ({ TextureStore: function TextureStore() { return store; } }));

const saved = (): SaveData => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as SaveData;
/** 一度遊んだことのある記録を入れておく。 */
const seed = (more: object = {}): void => localStorage.setItem(STORAGE_KEY, JSON.stringify({ taught: true, plays: 2, coins: 500, best: { score: 1000 }, ...more }));

describe('App', () => {
  let ui: HTMLElement;
  let app: App;
  const has = (selector: string): boolean => ui.querySelector(selector) !== null;
  const press = (selector: string): void => ui.querySelector<HTMLButtonElement>(selector)!.click();
  const pressText = (text: string): void => [...ui.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').includes(text))!.click();
  const appears = (selector: string): Promise<void> => vi.waitFor(() => expect(has(selector)).toBe(true));
  const boot = (size = { width: 390, height: 664 }): void => {
    store = new FakeStore();
    const canvas = document.createElement('canvas');
    ui = document.createElement('div');
    const root = document.createElement('main');
    root.append(canvas, ui);
    document.body.replaceChildren(root);
    const renderer = { viewport: size, resolution: 1, root: new Container(), render: vi.fn(), resize: vi.fn() };
    app = new App(renderer as unknown as Renderer, canvas, ui);
  };
  /** seconds 秒ぶん進める。 */
  const run = (play: Play, seconds: number): void => { for (let t = 0; t < seconds; t += STEP) play.update(STEP); };
  /** 1 回だけ、つないで消す。 */
  const clear = (play: Play): void => {
    const path = longestPath(clusters(play.session.board.pieces)[0]!).slice(0, 3);
    path.forEach((piece, i) => (i === 0 ? play.session.press(at(piece)) : play.session.move(at(piece))));
    play.session.release();
  };

  beforeEach(() => {
    localStorage.clear();
    stubCanvas();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('初めて「あそぶ」を押すと、パン選びを飛ばして、手引きつきの練習が始まる', async () => {
    boot();
    await app.openTitle();
    press('.pill.big');
    await appears('.hud');
    const play = app.current!;
    run(play, READY_TIME + 3);
    expect(ui.querySelector('.tip')?.textContent).toContain('なぞって');
    expect(ui.querySelector('.finger')?.classList.contains('is-on')).toBe(true);
    expect(play.session.timeLeft).toBe(60);
    clear(play);
    run(play, 1);
    expect(play.session.timeLeft).toBeLessThan(60);
    expect(ui.querySelector('.tip')?.textContent).toContain('そのちょうし');
    expect(ui.querySelector('.finger')?.classList.contains('is-on')).toBe(false);
  });

  it('手本の指は、つなげるパンの上を順番に通る。山が崩れても、今いる所をなぞる', async () => {
    boot();
    const play = (await app.play([], 12))!;
    run(play, READY_TIME + 2);
    // 途中でパンを動かしてみる
    play.session.board.shake();
    run(play, 3);
    const lesson = (): unknown => (play as unknown as { lessonPath: unknown }).lessonPath;
    const path = lesson();
    const finger = ui.querySelector<HTMLElement>('.finger')!;
    const spots: { x: number; y: number }[] = [];
    for (let t = 0; t < 4.4; t += STEP) {
      play.update(STEP);
      const [x, y] = finger.style.translate.split(' ').map(Number.parseFloat);
      if (finger.classList.contains('is-on')) spots.push(play.view.toBoard({ x: x! + 20, y: y! + 6 }));
    }
    expect(lesson()).toBe(path);
    // 通った所を順に押さえていくと、本当に 3 つ以上つながる
    const start = spots.findIndex((p, i) => i > 0 && Math.hypot(p.x - spots[i - 1]!.x, p.y - spots[i - 1]!.y) > 1);
    const lap = spots.slice(Math.max(0, start));
    play.session.press(lap[0]!);
    for (const p of lap.slice(1, 100)) play.session.move(p);
    expect(play.session.linked).toBeGreaterThanOrEqual(3);
  });

  it('2 回目からはパンを選んでから始まる。おたすけのコインは、始めたときに払う', async () => {
    seed();
    boot();
    await app.openTitle();
    press('.pill.big');
    await appears('.prep-screen');
    pressText('モカ');
    pressText('じかん');
    expect(saved().coins).toBe(500);
    press('.prep-right .pill.big');
    await appears('.hud');
    expect(app.current?.session.lead).toBe('moka');
    expect(app.current?.session.timeLeft).toBe(65);
    expect(saved().coins).toBe(500 - BOOSTS.time.price);
  });

  it('初めてお客さんが来たときだけ、何をすればよいかを教える', async () => {
    const meet = async (guests: number): Promise<string> => {
      seed({ guests });
      boot();
      const play = (await app.play([], 3))!;
      run(play, READY_TIME + GUEST.first + 0.5);
      expect(play.session.visit).not.toBeNull();
      expect(ui.querySelector('.guest')?.classList.contains('is-on')).toBe(true);
      return ui.querySelector('.tip')?.textContent ?? '';
    };
    expect(await meet(0)).toContain('おきゃくさん');
    expect(await meet(4)).toBe('');
  });

  it('最後まで遊ぶと結果が出て記録が残り、もう一度遊べる', async () => {
    seed({ best: { score: 100 } });
    boot();
    const play = (await app.play([], 5))!;
    run(play, READY_TIME + 0.6);
    clear(play);
    run(play, 1);
    play.session.timeLeft = 0.01;
    vi.useFakeTimers();
    run(play, 5);
    vi.advanceTimersByTime(1000);
    expect(play.session.phase).toBe('over');
    expect(has('.result-panel')).toBe(true);
    expect(saved().plays).toBe(3);
    expect(saved().best.score).toBe(play.session.score);
    vi.useRealTimers();
    press('.result-panel .pill.pink');
    await vi.waitFor(() => expect(app.current).not.toBe(play));
    expect(app.current?.session.score).toBe(0);
  });

  it('残り 10 秒でラストスパートに入り、時間が増えて抜けると元に戻る', async () => {
    seed();
    boot();
    const play = (await app.play([], 4))!;
    run(play, READY_TIME + 0.2);
    const rush = (): boolean => ui.querySelector('.hud')!.classList.contains('is-rush');
    play.session.timeLeft = LAST_SPURT + 0.5;
    run(play, 0.3);
    expect(rush()).toBe(false);
    run(play, 0.4);
    expect(rush()).toBe(true);
    expect(ui.querySelector('.shout')?.textContent).toContain('ラスト');
    play.session.timeLeft += 3;
    run(play, 0.1);
    expect(rush()).toBe(false);
  });

  it('題名でパンをつつくと、ひとこと話す。もう一度つつくと、ちがうことを言う', async () => {
    seed({ lead: 'moka' });
    boot();
    await app.openTitle();
    const canvas = document.querySelector('canvas')!;
    const { view } = (app as unknown as { scene: { view: ShopView } }).scene;
    view.update({ width: 390, height: 664 }, 1 / 60);
    const line = view.root.children[3] as Container;
    const { x, y } = line.children[2]!.position;
    const poke = (): string => {
      canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: x, clientY: y }));
      expect(ui.querySelectorAll('.speech')).toHaveLength(1);
      return ui.querySelector('.speech')!.textContent!;
    };
    const said = [poke(), poke(), poke()];
    // まんなかにいるのは、相棒のパン
    expect(said.slice(0, 2)).toEqual([...VOICES.moka.poke]);
    expect(said[2]).toBe(said[0]);
    canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: 5, clientY: -300 }));
    expect(ui.querySelectorAll('.speech')).toHaveLength(1);
  });

  it('一時停止している間は、時計もパンも止まる', async () => {
    seed();
    boot();
    const play = (await app.play([], 3))!;
    run(play, READY_TIME + 1);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    expect(has('.pause-panel')).toBe(true);
    const { timeLeft } = play.session;
    run(play, 2);
    expect(play.session.timeLeft).toBe(timeLeft);
    pressText('つづける');
    expect(has('.pause-panel')).toBe(false);
    run(play, 1);
    expect(play.session.timeLeft).toBeLessThan(timeLeft);
  });

  it('別のアプリへ移ると、自動で一時停止する', async () => {
    seed();
    boot();
    await app.play([]);
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(ui.querySelectorAll('.pause-panel')).toHaveLength(1);
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(has('.pause-panel')).toBe(true);
  });

  it('遊んでいる最中に画面の向きが変わったら、かごの形も合わせる', async () => {
    seed();
    boot();
    const play = (await app.play([], 3))!;
    run(play, READY_TIME + 1);
    const count = play.session.board.pieces.length;
    play.resize({ width: 844, height: 390 });
    run(play, 1);
    expect(play.view.layout.shape).toBe('wide');
    expect(play.session.board.shape.width).toBeGreaterThan(10);
    expect(play.session.board.pieces).toHaveLength(count);
    expect(ui.querySelector('.hud')?.classList.contains('is-side')).toBe(true);
  });

  it('絵を用意している間に別の画面へ移ったら、あとから古い画面に戻ったりしない', async () => {
    seed();
    boot();
    store.delay = 60;
    const slow = app.play([]);
    store.delay = 5;
    await app.openTitle();
    expect(await slow).toBeNull();
    expect(has('.title-screen')).toBe(true);
  });

  it('時間がかかるときは、準備中の表示を出す', async () => {
    seed();
    boot();
    store.delay = 400;
    const opening = app.openTitle();
    await appears('.loading');
    await opening;
    expect(has('.loading')).toBe(false);
  });

  it('図鑑でパンを買うと保存され、設定から記録を消すと元に戻る', async () => {
    seed();
    boot();
    await app.openBook();
    pressText('ベリー');
    pressText('かう');
    expect(saved()).toMatchObject({ lead: 'berry', coins: 200 });
    await app.openTitle();
    pressText('せってい');
    pressText('さいしょから');
    pressText('けす');
    await vi.waitFor(() => expect(saved().coins).toBe(0));
    expect(saved().breads.berry).toBeUndefined();
  });

  it('模様を選ぶと、うしろのお店がすぐに変わる。遊ぶ画面も同じ模様になる', async () => {
    seed({ coins: 1000, theme: 'asa' });
    boot();
    await app.openTitle();
    pressText('もようがえ');
    await appears('.theme-screen');
    pressText('ほしぞら');
    pressText('かう');
    expect(saved()).toMatchObject({ coins: 1000 - THEMES.hoshi.price, theme: 'hoshi', themes: ['hoshi'] });
    const scene = (): { theme?: string } => (app as unknown as { scene: { theme?: string } }).scene;
    await vi.waitFor(() => expect(scene().theme).toBe('hoshi'));
    expect(has('.theme-screen')).toBe(true);
    // 前の模様の絵は残さない
    expect([...store.keys].filter((key) => key.startsWith('shop/asa'))).toEqual([]);
    await app.play([]);
    expect(store.keys.has('cloth/hoshi/tall')).toBe(true);
  });

  it('スタンプカードがそろうと題名に印が出て、次のカードに替えられる', async () => {
    seed({ stamps: { card: 0, progress: CARDS[0]!.missions.map(({ goal }) => goal) } });
    boot();
    await app.openTitle();
    expect(ui.querySelector('.title-tiles')?.textContent).toContain('そろった');
    pressText('スタンプ');
    expect(ui.querySelectorAll('.stamp-mark')).toHaveLength(9);
    pressText('つぎの カード');
    expect(saved().stamps).toEqual({ card: 1, progress: [0, 0, 0, 0, 0, 0, 0, 0, 0] });
    expect(ui.querySelector('.stamp-name')?.textContent).toContain(CARDS[1]!.name);
    pressText('とじる');
    expect(ui.querySelector('.title-tiles')?.textContent).not.toContain('そろった');
  });

  it('注文を見て閉じると、題名に戻る', async () => {
    seed();
    boot();
    await app.openTitle();
    pressText('ちゅうもん');
    expect(ui.querySelectorAll('.orders li')).toHaveLength(3);
    pressText('とじる');
    expect(has('.orders')).toBe(false);
    expect(ui.querySelectorAll('.title-screen')).toHaveLength(1);
  });

  describe('広い画面', () => {
    it('ボタンか F キーで切り替わり、次に開いたときのために覚える', async () => {
      const { request } = stubFullscreen();
      seed();
      boot();
      await app.openTitle();
      press('.wide-button');
      await vi.waitFor(() => expect(ui.classList.contains('is-wide')).toBe(true));
      expect(saved().fullscreen).toBe(true);
      const key = (init: KeyboardEventInit): void => void window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', ...init }));
      key({ ctrlKey: true });
      expect(ui.classList.contains('is-wide')).toBe(true);
      key({});
      await vi.waitFor(() => expect(ui.classList.contains('is-wide')).toBe(false));
      expect(saved().fullscreen).toBe(false);
      expect(request).toHaveBeenCalledOnce();
    });

    it('別のアプリから戻って「つづける」を押すと、また広がる', async () => {
      const browser = stubFullscreen();
      seed();
      boot();
      await app.play([]);
      press('.hud > .wide-button');
      await vi.waitFor(() => expect(ui.classList.contains('is-wide')).toBe(true));
      browser.switchApp();
      expect([has('.pause-panel'), ui.classList.contains('is-wide')]).toEqual([true, false]);
      pressText('つづける');
      await vi.waitFor(() => expect(ui.classList.contains('is-wide')).toBe(true));
    });

    it('前に広い画面で遊んでいたら、「あそぶ」を押したときに広がる', async () => {
      const { request } = stubFullscreen();
      seed({ fullscreen: true });
      boot();
      await app.openTitle();
      expect(request).not.toHaveBeenCalled();
      press('.pill.big');
      expect(request).toHaveBeenCalledWith({ navigationUI: 'hide' });
    });

    it('広げられなかったら、そのことを知らせる', async () => {
      stubFullscreen().request.mockRejectedValue(new TypeError('だめ'));
      boot();
      await app.openTitle();
      press('.wide-button');
      await appears('.toast');
    });

    it('iPhone では、ゲームを止めて案内を出す。閉じてから追加しても、記録を渡せる', async () => {
      const { request } = stubFullscreen();
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1');
      (window as unknown as { happyDOM: { setURL: (url: string) => void } }).happyDOM.setURL('https://game.test/');
      seed();
      boot();
      await app.play([]);
      press('.hud > .wide-button');
      expect(has('.guide-panel')).toBe(true);
      expect(request).not.toHaveBeenCalled();
      const pause = ui.querySelector('.pause-panel')!.closest<HTMLElement>('.overlay')!;
      expect(pause.hidden).toBe(true);
      press('.guide-panel .pill');
      expect([has('.guide-panel'), pause.hidden]).toEqual([false, false]);
      const closed = location.search;
      expect(closed).toContain('save=');
      press('.quick-buttons button');
      expect(location.search).toContain('save=');
      expect(location.search).not.toBe(closed);
    });
  });
});
