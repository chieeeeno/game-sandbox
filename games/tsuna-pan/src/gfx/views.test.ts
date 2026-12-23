// @vitest-environment happy-dom
import { Container } from 'pixi.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STEP } from '../game/balance';
import { at, SHAPES } from '../game/board';
import { BREAD_KINDS, BREADS, STARTERS } from '../game/breads';
import type { BreadKind } from '../game/breads';
import { clusters, longestPath } from '../game/links';
import { Session } from '../game/session';
import { THEME_IDS } from '../meta/themes';
import type { ThemeId } from '../meta/themes';
import { FakeStore, stubCanvas } from '../testing/fakes';
import { BoardView } from './boardView';
import { FLIGHT_TIME } from './flights';
import { layoutOf, NO_INSETS } from './layout';
import type { Viewport } from './layout';
import { bakeBreads, bakePlay, bakeShop, isOldLook, isUnused } from './library';
import { blend } from './palette';
import { ShopView } from './shopView';
import type { Stage } from './shopView';
import { along } from './skillFx';
import type { TextureStore } from './textures';
import { Weather } from './weather';

const PHONE = { width: 390, height: 664 };
const LAND = { width: 844, height: 390 };

beforeEach(stubCanvas);
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function open(lead: BreadKind = 'tsuna', theme: ThemeId = 'asa', viewport: Viewport = PHONE): { session: Session; view: BoardView; run: (seconds: number, each?: () => void) => void } {
  const others = STARTERS.filter((kind) => kind !== lead).slice(0, 4);
  const session = new Session({ lead, others, seed: 7, levelOf: () => 6, boosts: ['bombs'], shape: layoutOf(viewport).shape });
  const store = new FakeStore() as unknown as TextureStore;
  void bakePlay(store, [lead, ...others], lead, theme);
  const view = new BoardView(store, session, viewport, NO_INSETS, theme);
  const run = (seconds: number, each: () => void = () => undefined): void => {
    for (let t = 0; t < seconds; t += STEP) {
      session.step();
      each();
      for (const event of session.drain()) view.handle(event);
      view.update(STEP, 0.5);
    }
  };
  return { session, view, run };
}

/** 絵の入れ物の中の、パンの数。 */
const shown = (view: BoardView): number => (view as unknown as { views: Map<number, unknown> }).views.size;

describe('遊んでいる画面', () => {
  // 用意していない絵を使おうとすると失敗するので、絵の用意し忘れにも気づける
  it.each(BREAD_KINDS.map((kind) => [BREADS[kind].name, kind] as const))('%s のスキルまで、破綻せずに描ける', (_name, lead) => {
    const { session, view, run } = open(lead);
    run(2.4);
    expect(shown(view)).toBe(session.board.pieces.length);
    session.charge = session.need;
    session.useSkill();
    run(3.4);
    expect(shown(view)).toBe(session.board.pieces.length);
    view.destroy();
  });

  it('つなぐ・消す・フィーバー・ボム・時間切れを通して描ける', () => {
    const { session, run } = open();
    run(2.4);
    session.fever.gauge = 0.95;
    session.timeLeft = 6;
    let wait = 0;
    run(22, () => {
      if (!session.canTouch || wait-- > 0) return;
      wait = 22;
      const path = longestPath(clusters(session.board.pieces)[0] ?? [], false, 100);
      path.forEach((piece, i) => (i === 0 ? session.press(at(piece)) : session.move(at(piece))));
      if (wait % 2 === 0) session.release();
    });
    expect(session.phase).toBe('over');
    expect(session.stats.fevers).toBeGreaterThan(0);
    expect(session.stats.bombs).toBeGreaterThan(0);
  });

  it('消えたパンが、お客さんのところまで飛んでいく', () => {
    const { view, run } = open();
    run(2.4);
    const flying = (): readonly { position: { x: number; y: number } }[] => (view as unknown as { flights: { root: Container } }).flights.root.children;
    const goal = { x: 195, y: 620 };
    for (let i = 0; i < 3; i++) view.deliver('moka', { x: -2, y: 5 }, goal);
    expect(flying()).toHaveLength(3);
    const far = (): number => Math.hypot(flying()[1]!.position.x - goal.x, flying()[1]!.position.y - goal.y);
    const before = far();
    run(FLIGHT_TIME * 0.9);
    expect(far()).toBeLessThan(before * 0.35);
    run(FLIGHT_TIME * 0.2);
    expect(flying()).toHaveLength(0);
    expect(() => { view.thank(goal); run(1.5); }).not.toThrow();
  });

  it('向きを変えると、かごの形も置き方も変わる', () => {
    const { session, view, run } = open();
    run(2.4);
    expect(view.layout.shape).toBe('tall');
    view.resize(LAND, NO_INSETS);
    session.reshape(view.layout.shape);
    run(1.5);
    expect(view.layout.shape).toBe('wide');
    const corner = view.toScreen({ x: SHAPES.wide.width / 2, y: 0 });
    expect(corner.x).toBeLessThan(LAND.width);
    expect(view.toBoard(corner).x).toBeCloseTo(SHAPES.wide.width / 2);
  });
});

describe('お店の背景', () => {
  it.each([['縦', PHONE], ['横', LAND], ['PC', { width: 1280, height: 720 }], ['小さい横', { width: 640, height: 280 }]] as const)('%s の画面で、パンが画面の中に並ぶ', (_name, viewport) => {
    const cast: readonly BreadKind[] = ['kame', 'miru', 'leo', 'piyo', 'moka'];
    const store = new FakeStore() as unknown as TextureStore;
    void bakeShop(store, 'asa');
    void bakeBreads(store, [], cast);
    const view = new ShopView(store, cast, 'asa');
    for (let i = 0; i < 200; i++) view.update(viewport, 1 / 60);
    const line = view.root.children[3] as Container;
    expect(line.children).toHaveLength(cast.length);
    for (const child of line.children) {
      expect(child.position.x).toBeGreaterThan(0);
      expect(child.position.x).toBeLessThan(viewport.width);
      expect(child.position.y).toBeLessThan(viewport.height);
    }
    const first = line.children[0]!;
    const hit = view.poke(first.position.x, first.position.y);
    expect(hit?.kind).toBe('kame');
    // まんなかの相棒が、いちばん手前に来る
    const order = line.children.map((child) => child.zIndex);
    expect(Math.max(...order)).toBe(order[2]);
    expect(hit!.y).toBeLessThan(first.position.y);
    expect(view.poke(viewport.width / 2, -400)).toBeNull();
  });
});

describe('題名のパンの並ぶ場所', () => {
  const spots = (stage: Stage | null, viewport: Viewport): { x: number; y: number }[] => {
    const cast: readonly BreadKind[] = ['kame', 'miru', 'leo', 'piyo', 'moka'];
    const store = new FakeStore() as unknown as TextureStore;
    void bakeShop(store, 'asa');
    void bakeBreads(store, [], cast);
    const view = new ShopView(store, cast, 'asa', () => stage);
    view.update(viewport, 0);
    return (view.root.children[3] as Container).children.map((child) => ({ x: child.position.x, y: child.position.y }));
  };

  it('題名の文字とボタンの間に収まる。場所が狭ければ、小さくなる', () => {
    const roomy = spots({ top: 280, bottom: 470 }, PHONE);
    for (const { y } of roomy) {
      expect(y).toBeGreaterThan(280);
      expect(y).toBeLessThan(470);
    }
    const tight = spots({ top: 170, bottom: 250 }, LAND);
    const width = (list: readonly { x: number }[]): number => list.at(-1)!.x - list[0]!.x;
    expect(width(tight)).toBeLessThan(width(spots({ top: 100, bottom: 300 }, LAND)));
  });

  it('部品がまだ並んでいなくても、画面の中に収まる。並び終わったら、合わせ直す', () => {
    for (const { x, y } of spots(null, PHONE)) {
      expect(x).toBeGreaterThan(0);
      expect(y).toBeLessThan(PHONE.height);
    }
    let stage: Stage | null = null;
    const store = new FakeStore() as unknown as TextureStore;
    void bakeShop(store, 'asa');
    void bakeBreads(store, [], ['tsuna']);
    const view = new ShopView(store, ['tsuna'], 'asa', () => stage);
    view.update(PHONE, 0);
    const y = (): number => (view.root.children[3] as Container).children[0]!.position.y;
    const before = y();
    stage = { top: 200, bottom: 360 };
    view.update(PHONE, 0);
    expect(y()).toBe(before);
    view.settle();
    view.update(PHONE, 0);
    expect(y()).toBeLessThan(360);
    expect(y()).not.toBe(before);
  });
});

describe('もようがえ', () => {
  it.each(THEME_IDS)('%s の模様で、お店も、遊んでいる画面も描ける', (theme) => {
    const store = new FakeStore() as unknown as TextureStore;
    void bakeShop(store, theme);
    const shop = new ShopView(store, [], theme);
    for (let i = 0; i < 90; i++) shop.update({ width: 1280, height: 720 }, 1 / 60);
    shop.destroy();
    const { view, run } = open('moka', theme, LAND);
    run(2);
    view.resize(PHONE, NO_INSETS);
    run(0.2);
    view.destroy();
  });

  it('花びらや雪は、開いたときから舞っていて、増えすぎない', () => {
    const count = (kind: 'petal' | 'snow' | 'spark' | null, viewport: Viewport, seconds: number): number => {
      const store = new FakeStore() as unknown as TextureStore;
      void bakeShop(store, 'asa');
      const weather = new Weather(store, kind);
      for (let t = 0; t < seconds; t += 1 / 30) weather.update(viewport, 1 / 30);
      return weather.root.children.length;
    };
    const start = count('petal', PHONE, 0.1);
    expect(start).toBeGreaterThan(10);
    expect(Math.abs(count('petal', PHONE, 30) - start)).toBeLessThan(start * 0.4);
    expect(count('snow', { width: 2560, height: 1440 }, 40)).toBeLessThan(320);
    expect(count('spark', LAND, 5)).toBeGreaterThan(3);
    expect(count(null, LAND, 5)).toBe(0);
  });

  it('前の模様の絵だけを捨てる', () => {
    const old = (key: string): boolean => isOldLook(key, 'xmas');
    expect(['shop/asa/window', 'cloth/asa/tall', 'shop/xmas/window', 'cloth/xmas/wide', 'basket/tall/rim', 'particle/snow', 'hero/tsuna/idle'].map(old)).toEqual([true, true, false, false, false, false, false]);
  });
});

describe('細かな部品', () => {
  it('道の途中の位置と向きが分かる', () => {
    const path = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }];
    expect(along(path, 0.25)).toMatchObject({ x: 2, y: 0, angle: 0 });
    expect(along(path, 0.75)).toMatchObject({ x: 4, y: 2 });
    expect(along(path, 9)).toMatchObject({ x: 4, y: 4 });
    expect(along([{ x: 1, y: 2 }], 0.5)).toMatchObject({ x: 1, y: 2 });
  });

  it('色を混ぜる', () => {
    expect([blend(0x000000, 0xffffff, 0), blend(0x000000, 0xffffff, 1), blend(0x204060, 0x406080, 0.5)]).toEqual([0, 0xffffff, 0x305070]);
  });

  it('使わないパンの絵だけを捨てる', () => {
    const useless = (key: string): boolean => isUnused(key, ['tsuna', 'moka'], ['tsuna']);
    expect(['bread/piyo/idle', 'bread/moka/idle', 'hero/moka/idle', 'hero/tsuna/wow', 'shop/asa/lamp', 'bomb/corn'].map(useless)).toEqual([true, false, true, false, false, false]);
  });
});
