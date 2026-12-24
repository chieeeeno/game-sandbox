// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameAudio } from '../audio/audio';
import { SaveStore } from '../core/storage';
import { STEP } from '../game/balance';
import type { Shot } from '../game/replay';
import { pullFrom } from '../game/sling';
import { findStage, STAGES, WORLDS } from '../game/stages/index';
import solutions from '../game/stages/solutions.json';
import type { StageId, WorldId } from '../game/stages/types';
import { bakeMochi, bakeParticles, bakeStage, bakeTanuki, bakeWorld } from '../gfx/library';
import type { Renderer } from '../gfx/renderer';
import type { TextureStore } from '../gfx/textures';
import { TanukiView } from '../gfx/characterViews';
import { CAST, NEWCOMERS, TitleView } from '../gfx/titleView';
import { FakeStore, stubCanvas } from '../testing/fakes';
import { Haptics } from './haptics';
import { Play } from './play';

const viewport = { width: 844, height: 390 };
const actions = { openTitle: vi.fn(), start: vi.fn(), openMap: vi.fn(), openWorlds: vi.fn(), openBook: vi.fn(), openDress: vi.fn(), openDaily: vi.fn(), openSettings: vi.fn(), playDaily: vi.fn(), play: vi.fn(), click: vi.fn(), denied: vi.fn(), toggle: vi.fn(() => true), canVibrate: false, widen: null };
const vibrate = vi.fn();
const audio = { handle: vi.fn(), play: vi.fn(), playSong: vi.fn(), bonus: vi.fn() };

function start(id: StageId, { save = new SaveStore(null), daily = null as string | null } = {}): { play: Play; ui: HTMLElement; surface: HTMLElement; save: SaveStore; finish: ReturnType<typeof vi.fn<() => void>> } {
  const stage = findStage(id);
  const store = new FakeStore() as unknown as TextureStore;
  void bakeStage(store, stage, (kind) => save.outfitOf(kind));
  const ui = document.createElement('div');
  const surface = document.createElement('div');
  document.body.replaceChildren(surface, ui);
  const finish = vi.fn<() => void>();
  const play = new Play(stage, { renderer: { viewport } as Renderer, store, audio: audio as unknown as GameAudio, haptics: new Haptics({ vibration: true }, vibrate), save, surface, ui, actions, daily, finish, onResume: vi.fn(), share: null });
  return { play, ui, surface, save, finish };
}

/** 画面を seconds 秒ぶん進める。 */
function run(play: Play, seconds: number, until: () => boolean = () => false): void {
  for (let t = 0; t < seconds && !until(); t += STEP) {
    play.update(STEP);
    vi.advanceTimersByTime(STEP * 1000);
  }
}

const drag = (surface: HTMLElement, x: number, y: number): void => {
  const send = (type: string, dx: number, dy: number): void => void surface.dispatchEvent(new PointerEvent(type, { clientX: 400 + dx, clientY: 200 + dy, pointerId: 1, bubbles: true }));
  send('pointerdown', 0, 0);
  send('pointermove', x, y);
  send('pointerup', x, y);
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  stubCanvas();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe.each(STAGES.map((s) => [s.id]))('ステージ %s を画面つきで通す', (id) => {
  it('最後まで表示が破綻せず、結果が出て記録される', () => {
    const { play, ui, save } = start(id);
    run(play, 2);
    const shots = [...((solutions as Record<string, Shot[][]>)[id]![0]!)];
    while (play.session.phase !== 'cleared' && shots.length > 0) {
      const shot = shots.shift()!;
      play.session.aim(pullFrom(shot.angle, shot.power));
      play.session.launch();
      // 当たった瞬間に時間が少し止まるので、画面のコマ数ではなく、ゲームの中の時間で数える
      const { world } = play.session;
      const since = world.time;
      let waiting = shot.ability !== null;
      run(play, 20, () => {
        if (waiting && Math.round((world.time - since) / STEP) >= Math.round(shot.ability! / STEP)) {
          waiting = false;
          play.session.useAbility();
        }
        return play.session.canAim || play.session.phase === 'cleared';
      });
    }
    expect(play.session.phase).toBe('cleared');
    run(play, 8);
    expect(ui.querySelector('.result-panel')).not.toBeNull();
    expect(save.data.best[id]?.score).toBe(play.session.result?.score);
    expect(audio.bonus).toHaveBeenCalledTimes(play.session.waiting.length);
    play.dispose();
  });
});

describe('遊んでいるとき', () => {
  it('引いて放すと飛び、手引きが消える', () => {
    const { play, ui, surface } = start('1-1');
    run(play, 3);
    expect(ui.querySelector('.finger')?.classList.contains('is-on')).toBe(true);
    drag(surface, -110, 10);
    expect(play.session.phase).toBe('flying');
    expect(ui.querySelector('.hint')?.classList.contains('is-on')).toBe(false);
    run(play, 0.2);
    expect(ui.querySelector('.finger')?.classList.contains('is-on')).toBe(false);
  });

  it('技が使える間だけ合図を出し、押すと技が出る', () => {
    const { play, ui, surface } = start('1-4');
    const cue = (): boolean => ui.querySelector('.tap-cue')!.classList.contains('is-on');
    run(play, 2);
    expect(cue()).toBe(false);
    drag(surface, -110, 25);
    run(play, 0.4);
    expect(cue()).toBe(true);
    drag(surface, 0, 0);
    run(play, 0.05);
    expect(play.session.world.mochis[0]?.sinceAbility).not.toBeNull();
    expect(cue()).toBe(false);
  });

  it('当たったあとでも使える技は、落ちてからも合図が出たままになる', () => {
    const { play, ui } = start('7-2');
    const cue = (): boolean => ui.querySelector('.tap-cue')!.classList.contains('is-on');
    run(play, 2);
    play.session.aim(pullFrom(0.2, 0.35));
    play.session.launch();
    run(play, 4, () => play.session.world.mochis[0]?.sinceHit !== null);
    run(play, 0.1);
    expect(cue()).toBe(true);
    play.session.useAbility();
    run(play, 0.05);
    expect(cue()).toBe(false);
  });

  it('鳥居のあるステージでは、狙いの点線が出口の先まで続く', () => {
    const farthest = (id: StageId): number => {
      const { play } = start(id);
      run(play, 2);
      play.session.aim(pullFrom(0.1, 1));
      run(play, 0.1);
      const { aimDots } = play.view as unknown as { aimDots: { visible: boolean; position: { x: number } }[] };
      return Math.max(...aimDots.filter((dot) => dot.visible).map((dot) => dot.position.x));
    };
    const exit = findStage('6-2').layout.pieces.flatMap((p) => (p.type === 'torii' ? [p.x] : [])).at(-1)!;
    expect(farthest('6-2')).toBeGreaterThan(exit + 1);
    expect(farthest('6-1')).toBeLessThan(12);
  });

  it('ボスのいるステージでは、対決の曲になる', () => {
    const songOf = (id: StageId): unknown => {
      audio.playSong.mockClear();
      start(id).play.dispose();
      return audio.playSong.mock.calls[0]?.[0];
    };
    expect([songOf('5-1'), songOf('10-4'), songOf('10-5'), songOf('3-5')]).toEqual(['autumn', 'lunar', 'boss', 'boss']);
  });

  it('一時停止している間は、何も進まない', () => {
    const { play, ui, surface } = start('1-1');
    run(play, 2);
    drag(surface, -110, 10);
    run(play, 0.2);
    play.pause();
    const { time } = play.session.world;
    run(play, 3);
    expect(play.session.world.time).toBe(time);
    expect(ui.querySelector('.pause-panel')).not.toBeNull();
    play.pause();
    run(play, 0.2);
    expect(play.session.world.time).toBeGreaterThan(time);
    expect(ui.querySelector('.pause-panel')).toBeNull();
  });

  it('小窓が開いてしばらくすると、キーボードで進めるボタンが選ばれている', () => {
    const { play, ui } = start('1-1');
    run(play, 1);
    play.pause();
    run(play, 0.2);
    expect(document.activeElement?.closest('.overlay')).toBeFalsy();
    run(play, 0.6);
    expect(document.activeElement?.textContent).toContain('つづける');
    expect(ui.contains(document.activeElement)).toBe(true);
  });

  it('使い切って失敗したら、残念の小窓を出す。記録はしない', () => {
    const { play, ui, save } = start('1-1');
    play.session.waiting.splice(1);
    play.session.aim(pullFrom(1.4, 0.5));
    play.session.launch();
    run(play, 20, () => ui.querySelector('.result-panel') !== null);
    expect(ui.querySelector('.result-panel')?.textContent).toContain('ざんねん');
    expect(save.data.best).toEqual({});
  });

  it('たぬきは、1 匹も倒せなかったときだけ笑う', () => {
    const laugh = vi.spyOn(TanukiView.prototype, 'show');
    const laughs = (): number => laugh.mock.calls.filter(([face]) => face === 'laugh').length;
    const { play } = start('1-3');
    // 3 つに分かれて 1 匹だけ倒し、残りは 1 つずつ消えていく
    play.session.aim(pullFrom(1.35, 0.5));
    play.session.launch();
    run(play, 0.4);
    play.session.useAbility();
    play.session.world.tanukis[0]!.body.setTransform({ x: 60, y: 1 }, 0);
    run(play, 15, () => play.session.canAim);
    expect(play.session.world.tanukis).toHaveLength(3);
    expect(laughs()).toBe(0);
    // 次は 1 匹も倒せない
    play.session.aim(pullFrom(1.4, 0.4));
    play.session.launch();
    run(play, 15, () => play.session.canAim);
    expect(laughs()).toBeGreaterThan(0);
  });

  /** たぬきを 1 匹ずつ、画面の外へ追い出して倒したことにする。 */
  const banish = (play: Play): void => {
    play.session.world.tanukis[0]!.body.setTransform({ x: 60, y: 1 }, 0);
    run(play, 0.05);
  };

  it('まとめて倒すと、れんさの合図が出て得点に入る', () => {
    const { play, ui } = start('1-3');
    play.session.aim(pullFrom(1.4, 0.5));
    play.session.launch();
    banish(play);
    expect(ui.querySelector('.chain')).toBeNull();
    banish(play);
    expect(ui.querySelector('.chain')?.textContent).toContain('2れんさ');
    expect(play.session.score).toBe(3000 * 2 + 1000);
  });

  it('最後の 1 ぴきを倒すと、時間がゆっくりになって大きく映り、また全体に戻る', () => {
    const { play, ui } = start('1-1');
    run(play, 3);
    const normal = play.view.camera.base.scale;
    play.session.world.tanukis.slice(1).forEach((t) => t.body.setTransform({ x: 60, y: 1 }, 0));
    run(play, 0.05);
    // その場で倒す
    play.session.world.tanukis[0]!.hp = 0.01;
    play.session.world.entities.filter((e) => e.kind === 'block').forEach((e) => e.body.applyLinearImpulse({ x: 0, y: -30 }, e.body.getPosition(), true));
    run(play, 3, () => play.session.world.tanukis.length === 0);
    const { time } = play.session.world;
    run(play, 0.6);
    expect(play.session.world.time - time).toBeLessThan(0.35);
    expect(ui.querySelector('.finish-lines')).not.toBeNull();
    expect(play.view.camera.base.scale).toBeGreaterThan(normal * 1.2);
    run(play, 3);
    expect(ui.querySelector('.finish-lines')).toBeNull();
    expect(play.view.camera.base.scale).toBeCloseTo(normal, 1);
  });

  it('残り 1 ぴきになったら知らせる。最初から 1 ぴきのステージでは出さない', () => {
    const { play, ui } = start('1-1');
    for (let i = 0; i < 2; i++) {
      play.session.aim(pullFrom(1.4, 0.5));
      play.session.launch();
      run(play, 15, () => play.session.canAim);
      expect(ui.querySelector('.is-notice') !== null).toBe(i === 1);
    }
  });

  it('星がたまると、結果の画面でおめかしがもらえる。次からは出ない', () => {
    const win = (save: SaveStore): HTMLElement => {
      const { play, ui } = start('1-1', { save });
      play.session.world.tanukis.forEach((t) => t.body.setTransform({ x: 60, y: 1 }, 0));
      run(play, 9);
      play.dispose();
      return ui;
    };
    const save = new SaveStore(null);
    save.record('1-2', { cleared: true, score: 1, bonus: 0, stars: 2 });
    expect(win(save).querySelector('.gift')?.textContent).toContain('リボン');
    expect(win(save).querySelector('.gift')).toBeNull();
  });

  it('おめかしをしたまま遊べる', () => {
    const save = new SaveStore(null);
    for (const id of ['1-1', '1-2', '1-3', '1-4', '1-5', '2-1', '2-2', '2-3', '2-4', '2-5'] as const) save.record(id, { cleared: true, score: 1, bonus: 0, stars: 3 });
    save.dress('shiro', 'santa');
    save.dress('sakura', 'scarf');
    save.dress('yomogi', 'glasses');
    const { play } = start('1-5', { save });
    for (let i = 0; i < 2; i++) {
      play.session.aim(pullFrom(0.6, 1));
      play.session.launch();
      run(play, 0.4);
      play.session.useAbility();
      run(play, 12, () => play.session.canAim);
    }
    play.dispose();
  });

  it('おだいとして遊ぶと、記録ではなくスタンプが残る', () => {
    const { play, ui, save } = start('1-1', { daily: '2026-12-23' });
    expect(ui.querySelector('.plate')?.textContent).toBe('おだい');
    expect(ui.querySelector('.gauge')).toBeNull();
    play.session.world.tanukis.forEach((t) => t.body.setTransform({ x: 60, y: 1 }, 0));
    run(play, 9);
    expect(ui.querySelector('.is-daily')?.textContent).toContain('おだい クリア');
    expect(save.data.stamps).toEqual(['2026-12-23']);
    expect(save.data.best).toEqual({});
    play.retry();
    expect(actions.playDaily).toHaveBeenCalledOnce();
  });

  it('途中でやめたあとに、結果の小窓が遅れて出たりしない', () => {
    const { play, ui } = start('1-1');
    play.session.world.tanukis.forEach((t) => t.body.setTransform({ x: 60, y: 1 }, 0));
    run(play, 5, () => play.session.phase === 'cleared');
    play.dispose();
    vi.advanceTimersByTime(20000);
    expect(ui.querySelector('.result-panel')).toBeNull();
  });

  it('画面の大きさが途中で変わっても、狙いは全体が見える大きさに合う', () => {
    const { play } = start('3-4');
    run(play, 3);
    const before = play.view.overviewScale;
    Object.assign(viewport, { width: 390, height: 750 });
    play.resize();
    run(play, 0.1);
    expect(play.view.overviewScale).toBeLessThan(before);
    expect(play.view.camera.base.scale).toBeCloseTo(play.view.overviewScale, 3);
    Object.assign(viewport, { width: 844, height: 390 });
  });
});

describe('題名とステージ選択の背景', () => {
  it.each<[WorldId, boolean]>([[1, true], ...WORLDS.map(({ id }): [WorldId, boolean] => [id, false])])('世界 %i（出演者 %s）が、用意した絵だけで描ける', (world, cast) => {
    const store = new FakeStore() as unknown as TextureStore;
    void Promise.all([bakeWorld(store, world), bakeParticles(store), ...(cast ? [...[...CAST, ...NEWCOMERS].map((k) => bakeMochi(store, k)), bakeTanuki(store, 'mame')] : [])]);
    const view = new TitleView(store, world, cast, undefined, cast ? NEWCOMERS : []);
    for (let i = 0; i < 600; i++) view.update(i < 300 ? viewport : { width: 390, height: 750 }, STEP);
    view.destroy();
  });
});
