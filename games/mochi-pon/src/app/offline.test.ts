// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registerOffline } from './offline';

const ORIGIN = 'https://game.test';

/** 名前つきの写し置き場の、偽物。 */
class FakeCaches {
  readonly stores = new Map<string, Map<string, string>>();
  keys = async (): Promise<string[]> => [...this.stores.keys()];
  delete = async (name: string): Promise<boolean> => this.stores.delete(name);
  open = async (name: string): Promise<object> => {
    const store = this.stores.get(name) ?? new Map<string, string>();
    this.stores.set(name, store);
    const at = (key: string): string => new URL(key, `${ORIGIN}/`).href;
    return {
      addAll: async (files: string[]) => files.forEach((f) => store.set(at(f), `写し ${f}`)),
      put: async (key: string, response: { body: string }) => void store.set(at(key), response.body),
      match: async (key: string) => (store.has(at(key)) ? { body: store.get(at(key)) } : undefined),
    };
  };
}

/** sw.js を、偽のブラウザの中で動かす。 */
function boot(): { caches: FakeCaches; network: { reply: () => Promise<unknown> }; send: (type: string, event?: object) => Promise<unknown>; get: (path: string, mode?: string) => Promise<string | null> } {
  const listeners = new Map<string, (event: object) => void>();
  const caches = new FakeCaches();
  const network = { reply: (): Promise<unknown> => Promise.reject(new Error('圏外')) };
  const self = { addEventListener: (type: string, run: (event: object) => void) => listeners.set(type, run), skipWaiting: vi.fn(), clients: { claim: vi.fn() }, location: { origin: ORIGIN } };
  runInNewContext(readFileSync('public/sw.js', 'utf8'), { self, caches, fetch: () => network.reply(), URL, Promise, setTimeout });
  const send = async (type: string, event: object = {}): Promise<unknown> => {
    let answer: unknown = null;
    const waits: unknown[] = [];
    listeners.get(type)!({ waitUntil: (p: unknown) => waits.push(p), respondWith: (p: unknown) => (answer = p), ...event });
    if (answer === null) await Promise.all(waits);
    return answer;
  };
  return {
    caches, network, send,
    get: async (path, mode = 'navigate') => {
      const response = (await send('fetch', { request: { url: `${ORIGIN}${path}`, method: 'GET', mode } })) as { body: string } | null;
      return response?.body ?? null;
    },
  };
}

const page = (body: string): object => ({ ok: true, body, clone: () => ({ body }) });

describe('オフライン', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('つながっているときは、いつも新しい版を出し、写しも新しくする', async () => {
    const { send, get, network } = boot();
    await send('install');
    network.reply = () => Promise.resolve(page('新しい版'));
    expect(await get('/')).toBe('新しい版');
    network.reply = () => Promise.reject(new Error('圏外'));
    expect(await get('/')).toBe('新しい版');
  });

  it('つながらなくても、一度開いていれば遊べる。アドレスの後ろに何かついていてもよい', async () => {
    const { send, get } = boot();
    await send('install');
    expect(await get('/?from=home')).toBe('写し ./');
    expect(await get('/icon-192.png', 'no-cors')).toBe('写し ./icon-192.png');
  });

  it('返事が遅いときは、待たせずに写しを出す', async () => {
    const { send, get, network } = boot();
    await send('install');
    network.reply = () => new Promise(() => undefined);
    const answer = get('/');
    await vi.advanceTimersByTimeAsync(3000);
    expect(await answer).toBe('写し ./');
  });

  it('入れ替わるときは、自分の古い写しだけを片づける', async () => {
    const { send, caches } = boot();
    await caches.open('mochi-pon-0');
    await caches.open('ほかのアプリ');
    await send('install');
    await send('activate');
    expect(await caches.keys()).toEqual(['ほかのアプリ', 'mochi-pon-1']);
  });

  it('よその場所への通信には、手を出さない', async () => {
    const { send } = boot();
    expect(await send('fetch', { request: { url: 'https://other.test/x', method: 'GET', mode: 'cors' } })).toBeNull();
  });
});

describe('登録', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('本番のページでだけ登録する', () => {
    const register = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { serviceWorker: { register } });
    vi.stubGlobal('location', { protocol: 'https:' });
    registerOffline(false);
    expect(register).not.toHaveBeenCalled();
    registerOffline(true);
    window.dispatchEvent(new Event('load'));
    expect(register).toHaveBeenCalledWith('./sw.js');
  });

  it('ファイルを直接開いたときや、使えないブラウザでは何もしない', () => {
    const register = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { serviceWorker: { register } });
    vi.stubGlobal('location', { protocol: 'file:' });
    registerOffline(true);
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('location', { protocol: 'https:' });
    registerOffline(true);
    window.dispatchEvent(new Event('load'));
    expect(register).not.toHaveBeenCalled();
  });
});
