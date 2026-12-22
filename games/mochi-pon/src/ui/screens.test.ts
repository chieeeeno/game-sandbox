// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SaveStore } from '../core/storage';
import { findStage, STAGES, WORLDS } from '../game/stages/index';
import { pauseDialog, resultDialog } from './dialogs';
import { Hud } from './hud';
import { bookScreen, mapScreen, soundButtons, titleScreen } from './screens';
import type { ScreenActions } from './screens';
import { CHAPTERS, ENDING, OPENING, storyOverlay } from './story';

const actions = {
  openTitle: vi.fn(), start: vi.fn(), openMap: vi.fn(), openBook: vi.fn(), play: vi.fn(), click: vi.fn(), denied: vi.fn(),
  toggle: vi.fn<ScreenActions['toggle']>(), canVibrate: false,
};
const clear = (save: SaveStore, count: number): void => {
  for (const { id } of STAGES.slice(0, count)) save.record(id, { cleared: true, score: 30000, bonus: 0, stars: 2 });
};
const press = (root: HTMLElement, text: string): void => {
  const button = [...root.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').includes(text));
  if (!button) throw new Error(`ボタン「${text}」がない`);
  button.click();
};

beforeEach(() => vi.clearAllMocks());

describe('題名', () => {
  it('初めてなら「あそぶ」、遊んだことがあれば「つづきから」', () => {
    const save = new SaveStore(null);
    expect(titleScreen(save, actions).textContent).toContain('あそぶ');
    clear(save, 1);
    const again = titleScreen(save, actions);
    expect(again.textContent).toContain('つづきから');
    expect(again.textContent).toContain(`2/${STAGES.length * 3}`);
    press(again, 'つづきから');
    expect(actions.start).toHaveBeenCalledOnce();
  });

  it('音の切り替えボタンは、今の状態を読み上げ用の名前でも伝える', () => {
    const buttons = soundButtons(new SaveStore(null), actions);
    actions.toggle.mockReturnValue(false);
    press(buttons, 'おんがくをきる');
    expect(actions.toggle).toHaveBeenCalledWith('music');
    expect(buttons.querySelector('[aria-label="おんがくをいれる"]')?.classList.contains('is-off')).toBe(true);
  });
});

describe('振動の切り替え', () => {
  it('振動できる端末でだけ、ボタンが出る', () => {
    const save = new SaveStore(null);
    expect(soundButtons(save, actions).querySelectorAll('button')).toHaveLength(2);
    const buttons = soundButtons(save, { ...actions, canVibrate: true });
    press(buttons, 'しんどうをきる');
    expect(actions.toggle).toHaveBeenCalledWith('vibration');
  });
});

describe('ステージ選択', () => {
  it('開いているステージだけ始められる', () => {
    const save = new SaveStore(null);
    clear(save, 2);
    const map = mapScreen(save, 1, actions);
    press(map, '1-3');
    expect(actions.play).toHaveBeenLastCalledWith('1-3');
    press(map, '1-4');
    expect(actions.play).toHaveBeenCalledTimes(1);
    expect(actions.denied).toHaveBeenCalledOnce();
  });

  it('次に遊ぶステージの上に、案内役が立つ', () => {
    const save = new SaveStore(null);
    clear(save, 5);
    expect(mapScreen(save, 1, actions).querySelector('.spot-guide')).toBeNull();
    const guide = mapScreen(save, 2, actions).querySelector('.spot-guide');
    expect(guide?.closest('button')?.getAttribute('aria-label')).toContain('2-1');
  });

  it('となりの世界へ移れる。端ではその向きのボタンが消える', () => {
    const map = mapScreen(new SaveStore(null), 1, actions);
    expect(map.querySelector('[aria-label="まえの せかい"]')?.classList.contains('is-hidden')).toBe(true);
    press(map, 'つぎの せかい');
    expect(actions.openMap).toHaveBeenCalledWith(2);
  });
});

describe('図鑑', () => {
  it('まだ会っていないキャラクターは、名前を明かさない', () => {
    const save = new SaveStore(null);
    const first = bookScreen(save, actions).textContent;
    expect(first).toContain('シロ');
    expect(first).not.toContain('アンコ');
    clear(save, STAGES.length);
    const last = bookScreen(save, actions);
    expect(last.textContent).toContain('アンコ');
    expect(last.textContent).toContain('おやぶん');
    expect(last.querySelectorAll('.is-unknown')).toHaveLength(0);
  });
});

describe('遊んでいる間の表示', () => {
  const stage = findStage('1-1');

  it('得点が増えるとゲージがのび、基準を超えると星がつく', () => {
    const hud = new Hud(stage, () => undefined);
    const marks = (): number => hud.root.querySelectorAll('.gauge-mark.is-on').length;
    hud.setScore(stage.stars[0]);
    for (let i = 0; i < 120; i++) hud.update(1 / 60);
    expect(hud.root.querySelector('.score-value')?.textContent).toBe(stage.stars[0].toLocaleString('en-US'));
    expect(marks()).toBe(1);
    hud.setScore(stage.stars[1]);
    for (let i = 0; i < 120; i++) hud.update(1 / 60);
    expect(marks()).toBe(2);
  });

  it('手引きは、名前の出てくるもちうさが話す', () => {
    const hud = new Hud(findStage('1-4'), () => undefined);
    expect(hud.root.querySelector('.hint')?.classList.contains('is-on')).toBe(true);
    expect(hud.root.querySelector('.hint')?.textContent).toContain('ヨモギ');
    hud.hideHint();
    expect(hud.root.querySelector('.hint')?.classList.contains('is-on')).toBe(false);
  });

  it('れんさの合図は、しばらくすると消える。続けて出たら入れ替わる', () => {
    const hud = new Hud(stage, () => undefined);
    hud.showChain(2, 1000);
    hud.showChain(3, 2000);
    expect(hud.root.querySelectorAll('.chain')).toHaveLength(1);
    expect(hud.root.querySelector('.chain')?.textContent).toContain('3れんさ');
    expect(hud.root.querySelector('.chain')?.textContent).toContain('+2,000');
    for (let i = 0; i < 180; i++) hud.update(1 / 60);
    expect(hud.root.querySelector('.chain')).toBeNull();
  });

  it('最後の 1 ぴきになったら、そのもちうさが声をかける', () => {
    const hud = new Hud(stage, () => undefined);
    hud.showLastMochi('anko');
    expect(hud.root.querySelector('.is-notice')?.textContent).toContain('さいご');
  });

  it('一時停止を押せる', () => {
    const onPause = vi.fn();
    press(new Hud(stage, onPause).root, 'いちじ ていし');
    expect(onPause).toHaveBeenCalledOnce();
  });
});

describe('結果', () => {
  const stage = findStage('1-1');
  const buttons = { retry: vi.fn(), map: vi.fn(), next: vi.fn(), onStar: vi.fn() };
  const won = { cleared: true, score: 29000, bonus: 20000, stars: 2 } as const;

  it('もらった数だけ、星が順番に光る', () => {
    vi.useFakeTimers();
    const dialog = resultDialog({ stage, result: won, improved: true, hasNext: true, remaining: 0 }, buttons);
    document.body.append(dialog);
    vi.advanceTimersByTime(5000);
    expect(dialog.querySelectorAll('.big-star.is-on')).toHaveLength(2);
    expect(buttons.onStar.mock.calls).toEqual([[0], [1]]);
    expect(dialog.textContent).toContain('さいこう きろく');
    vi.useRealTimers();
    press(dialog, 'つぎへ');
    expect(buttons.next).toHaveBeenCalledOnce();
  });

  it('次の星まであと何点かを教える。3 つ取ったら出さない', () => {
    const note = (score: number, stars: 1 | 2 | 3): string | undefined => resultDialog({ stage, result: { cleared: true, score, bonus: 0, stars }, improved: false, hasNext: true, remaining: 0 }, buttons).querySelector('.next-star')?.textContent ?? undefined;
    expect(note(stage.stars[1] - 1500, 2)).toContain('1,500てんで ほし 3つ');
    expect(note(stage.stars[1], 3)).toBeUndefined();
  });

  it('閉じたあとに、星の音が遅れて鳴ったりしない', () => {
    vi.useFakeTimers();
    const dialog = resultDialog({ stage, result: won, improved: false, hasNext: true, remaining: 0 }, buttons);
    document.body.append(dialog);
    dialog.remove();
    vi.advanceTimersByTime(5000);
    expect(buttons.onStar).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('失敗したら、責めずにもう一度を勧める', () => {
    const dialog = resultDialog({ stage, result: { cleared: false, score: 0, bonus: 0, stars: 0 }, improved: false, hasNext: true, remaining: 1 }, buttons);
    expect(dialog.textContent).toContain('もういちど');
    expect(dialog.textContent).not.toContain('つぎへ');
    expect(dialog.textContent).toContain('あと 1ぴき');
    press(dialog, 'もういちど');
    expect(buttons.retry).toHaveBeenCalledOnce();
  });

  it('最後のステージでは「おしまい」になる', () => {
    expect(resultDialog({ stage, result: won, improved: false, hasNext: false, remaining: 0 }, buttons).textContent).toContain('おしまい');
  });

  it('一時停止から、再開・やりなおし・ステージ選択ができる', () => {
    const menu = { resume: vi.fn(), retry: vi.fn(), map: vi.fn() };
    const dialog = pauseDialog(stage, document.createElement('div'), menu);
    press(dialog, 'つづける');
    press(dialog, 'やりなおす');
    press(dialog, 'ステージを えらぶ');
    expect([menu.resume, menu.retry, menu.map].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
  });
});

describe('お話', () => {
  it('最後のページまでめくると終わる', () => {
    const onEnd = vi.fn();
    const pages = OPENING();
    const story = storyOverlay(pages, 'しゅっぱつ！', () => undefined, onEnd);
    for (const [i, page] of pages.entries()) {
      expect(story.textContent).toContain(page.text);
      expect(onEnd).not.toHaveBeenCalled();
      press(story, i === pages.length - 1 ? 'しゅっぱつ！' : 'つぎへ');
    }
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('2 つめからの世界には、入るときのお話がある', () => {
    for (const { id } of WORLDS.slice(1)) expect(CHAPTERS[id]?.().length, `世界 ${id}`).toBeGreaterThan(0);
    expect(CHAPTERS[1]).toBeUndefined();
  });

  it('星を全部集めると、終わりの言葉が変わる', () => {
    expect(ENDING(45, 45).at(-1)?.text).toContain('めいじん');
    expect(ENDING(30, 45).at(-1)?.text).toContain('30/45');
  });
});
