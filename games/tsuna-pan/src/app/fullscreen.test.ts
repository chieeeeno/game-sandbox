// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SaveStore } from '../core/storage';
import { stubFullscreen } from '../testing/fakes';
import type { FakeFullscreen } from '../testing/fakes';
import { deviceTraits, FullScreen, isInsideApp, wideMeans } from './fullscreen';
import type { DeviceTraits } from './fullscreen';

const UA = {
  android: 'Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1',
  line: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/15.1.0',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15',
};
const device = (userAgent: string, touchPoints: number, more: Partial<DeviceTraits> = {}): DeviceTraits => ({ userAgent, touchPoints, installed: false, switchable: true, ...more });

describe('画面を広くする方法', () => {
  it.each([
    ['Android は、ボタンで切り替える', device(UA.android, 5), 'switch'],
    ['パソコンも、ボタンで切り替える', device(UA.mac, 0), 'switch'],
    ['iPhone は、切り替えられないので案内する', device(UA.iphone, 5, { switchable: false }), 'homeScreen'],
    ['iPad は、下へなぞると終わってしまうので案内する', device(UA.mac, 5), 'homeScreen'],
    ['ホーム画面から開いていれば、もう広い', device(UA.iphone, 5, { installed: true, switchable: false }), 'none'],
    ['命令が使えない場所では、何もできない', device(UA.android, 5, { switchable: false }), 'none'],
  ] as const)('%s', (_name, traits, means) => {
    expect(wideMeans(traits)).toBe(means);
  });

  it('LINE などの中で開いたページを見分ける', () => {
    expect([UA.line, UA.iphone, UA.android].map((userAgent) => isInsideApp({ userAgent }))).toEqual([true, false, false]);
  });

  it('端末の様子を、ブラウザから調べる', () => {
    const shown = new Set<string>();
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: [...shown].some((mode) => query.includes(mode)) }));
    vi.stubGlobal('navigator', { userAgent: UA.iphone, maxTouchPoints: 5 });
    expect(deviceTraits()).toMatchObject({ userAgent: UA.iphone, touchPoints: 5, installed: false });
    shown.add('standalone');
    expect(deviceTraits().installed).toBe(true);
    shown.clear();
    vi.stubGlobal('navigator', { userAgent: UA.iphone, maxTouchPoints: 5, standalone: true });
    expect(deviceTraits().installed).toBe(true);
    vi.unstubAllGlobals();
  });
});

describe('全画面への切り替え', () => {
  let browser: FakeFullscreen;
  let now: number;
  const open = (save: SaveStore, onChange = vi.fn()): FullScreen => new FullScreen('switch', save, onChange);
  /** もう全画面で遊んでいる。 */
  const playing = async (): Promise<{ save: SaveStore; wide: FullScreen; onChange: ReturnType<typeof vi.fn> }> => {
    const save = new SaveStore(null);
    const onChange = vi.fn();
    const wide = open(save, onChange);
    await wide.toggle();
    browser.request.mockClear();
    return { save, wide, onChange };
  };

  beforeEach(() => {
    now = 50_000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    browser = stubFullscreen();
  });
  afterEach(() => void vi.restoreAllMocks());

  it('押すたびに広がったり戻ったりし、今の様子を知らせて覚える', async () => {
    const { save, wide, onChange } = await playing();
    expect([wide.active, save.data.fullscreen]).toEqual([true, true]);
    expect(await wide.toggle()).toBe(true);
    expect([wide.active, save.data.fullscreen]).toEqual([false, false]);
    expect(onChange.mock.calls).toEqual([[true], [false]]);
  });

  it('断られたら、できなかったと伝える', async () => {
    const wide = open(new SaveStore(null));
    browser.request.mockRejectedValue(new TypeError('だめ'));
    expect(await wide.toggle()).toBe(false);
    expect(wide.active).toBe(false);
  });

  it('前に広い画面で遊んでいた人は、次に開いたときも、遊び始めると 1 回だけ広がる', () => {
    const save = new SaveStore(null);
    save.setFullscreen(true);
    const wide = open(save);
    expect(browser.request).not.toHaveBeenCalled();
    wide.restore();
    expect(browser.request).toHaveBeenCalledOnce();
    wide.restore();
    expect(browser.request).toHaveBeenCalledOnce();
  });

  it('ふつうの画面で遊んでいる人を、勝手に広げない', () => {
    open(new SaveStore(null)).restore();
    expect(browser.request).not.toHaveBeenCalled();
  });

  it('別のアプリへ移って終わったときは、戻ってきて続きを遊ぶと、また広がる', async () => {
    const { save, wide } = await playing();
    browser.switchApp();
    expect([wide.active, save.data.fullscreen]).toEqual([false, true]);
    wide.restore();
    expect(browser.request).toHaveBeenCalledOnce();
    expect(wide.active).toBe(true);
  });

  it('終わった知らせの方が、ページが隠れるより先に届いても同じ', async () => {
    const { save, wide } = await playing();
    browser.end();
    now += 200;
    browser.switchApp();
    expect(save.data.fullscreen).toBe(true);
    wide.restore();
    expect(browser.request).toHaveBeenCalledOnce();
  });

  it('全画面のまま別の窓を見て戻ったあと、自分で終わらせたら、もう勝手には広げない', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const { save, wide } = await playing();
    browser.glance();
    vi.advanceTimersByTime(1000);
    browser.end();
    wide.restore();
    expect(browser.request).not.toHaveBeenCalled();
    expect(save.data.fullscreen).toBe(false);
    vi.useRealTimers();
  });

  it('断られたら、ボタンを押すたびに頼み直したりしない', () => {
    const save = new SaveStore(null);
    save.setFullscreen(true);
    const wide = open(save);
    browser.request.mockRejectedValue(new TypeError('だめ'));
    wide.restore();
    wide.restore();
    expect(browser.request).toHaveBeenCalledOnce();
  });

  it('Esc などで自分から終わらせたら、もう勝手には広げない', async () => {
    const { save, wide } = await playing();
    browser.end();
    wide.restore();
    now += 5000;
    browser.switchApp();
    wide.restore();
    expect(browser.request).not.toHaveBeenCalled();
    expect(save.data.fullscreen).toBe(false);
  });

  it('切り替えられない端末では、覚えていても何もしない', () => {
    const save = new SaveStore(null);
    save.setFullscreen(true);
    new FullScreen('homeScreen', save, vi.fn()).restore();
    expect(browser.request).not.toHaveBeenCalled();
  });
});
