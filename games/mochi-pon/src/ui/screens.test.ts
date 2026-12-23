// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SaveStore } from '../core/storage';
import { findStage, STAGES, WORLDS } from '../game/stages/index';
import { OUTFITS } from '../rewards/outfits';
import { dailyResultDialog, dailyScreen } from './daily';
import { pauseDialog, resultDialog } from './dialogs';
import { dressScreen } from './dress';
import { Hud } from './hud';
import { lookOf } from './look';
import { homeScreenDialog } from './guide';
import { bookScreen, mapScreen, quickButtons, titleScreen } from './screens';
import type { ScreenActions } from './screens';
import { settingsDialog } from './settings';
import { canShare, share } from './share';
import { CHAPTERS, ENDING, OPENING, storyOverlay } from './story';
import { worldsScreen } from './worlds';

const actions = {
  openTitle: vi.fn(), start: vi.fn(), openMap: vi.fn(), openWorlds: vi.fn(), openBook: vi.fn(), openDress: vi.fn(), openDaily: vi.fn(), openSettings: vi.fn(), playDaily: vi.fn(), play: vi.fn(), click: vi.fn(), denied: vi.fn(),
  toggle: vi.fn<ScreenActions['toggle']>(), canVibrate: false, widen: null,
};
const clear = (save: SaveStore, count: number): void => {
  for (const { id } of STAGES.slice(0, count)) save.record(id, { cleared: true, score: 30000, bonus: 0, stars: 2 });
};
const press = (root: HTMLElement, text: string): void => {
  const button = [...root.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').includes(text));
  if (!button) throw new Error(`ボタン「${text}」がない`);
  button.click();
};

const plain = lookOf(new SaveStore(null));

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
    const buttons = quickButtons(new SaveStore(null), actions);
    actions.toggle.mockReturnValue(false);
    press(buttons, 'おんがくをきる');
    expect(actions.toggle).toHaveBeenCalledWith('music');
    expect(buttons.querySelector('[aria-label="おんがくをいれる"]')?.classList.contains('is-off')).toBe(true);
  });
});

describe('題名のメニュー', () => {
  it('おだい・おめかし・ずかん・設定へ行ける', () => {
    const title = titleScreen(new SaveStore(null), actions);
    for (const name of ['おだい', 'おめかし', 'ずかん', 'せってい']) press(title, name);
    for (const open of [actions.openDaily, actions.openDress, actions.openBook, actions.openSettings]) expect(open).toHaveBeenCalledOnce();
  });

  it('今日のおだいがまだなら印をつけ、新しいおめかしがあっても印をつける', () => {
    const save = new SaveStore(null);
    const badges = (done: boolean): (string | null)[] => [...titleScreen(save, actions, done).querySelectorAll('.tile-badge')].map((b) => b.textContent);
    expect(badges(true)).toEqual([]);
    expect(badges(false)).toEqual(['！']);
    clear(save, 2);
    expect(badges(true)).toEqual(['NEW']);
  });
});

describe('おめかしの画面', () => {
  const open = (save: SaveStore, onDress = vi.fn()): HTMLElement => dressScreen(save, actions, onDress);

  it('もらったものだけ着られる。着ると、その姿で出てくる', () => {
    const save = new SaveStore(null);
    clear(save, 2);
    const onDress = vi.fn();
    const screen = open(save, onDress);
    press(screen, 'むぎわらぼうし');
    expect(actions.denied).toHaveBeenCalledOnce();
    expect(save.outfitOf('shiro')).toBeNull();
    press(screen, 'あかい リボン');
    expect(onDress).toHaveBeenCalledOnce();
    expect(save.outfitOf('shiro')).toBe('ribbon');
    expect(lookOf(save)('shiro')).not.toBe(plain('shiro'));
    press(screen, 'もとの すがた');
    expect(save.outfitOf('shiro')).toBeNull();
  });

  it('もちうさごとに着せられる。まだ会っていない子は選べない', () => {
    const save = new SaveStore(null);
    clear(save, 3);
    const screen = open(save);
    press(screen, 'サクラ');
    press(screen, 'あかい リボン');
    expect([save.outfitOf('sakura'), save.outfitOf('shiro')]).toEqual(['ribbon', null]);
    screen.querySelectorAll<HTMLButtonElement>('.dress-tab.is-unknown')[0]!.click();
    expect(actions.denied).toHaveBeenCalledOnce();
    expect(screen.querySelector('.dress-name')?.textContent).toContain('サクラ');
  });

  it('新しい印は、1 回見たら次からは消える', () => {
    const save = new SaveStore(null);
    clear(save, 2);
    expect(open(save).querySelectorAll('.tile-badge')).toHaveLength(1);
    expect(open(save).querySelectorAll('.tile-badge')).toHaveLength(0);
  });
});

describe('きょうの おだいの画面', () => {
  it('今日のおだいと、押したスタンプが出る', () => {
    const save = new SaveStore(null);
    save.stamp('2026-12-01');
    save.stamp('2026-11-30');
    const screen = dailyScreen(save, actions, '2026-12-23');
    expect(screen.textContent).toContain('12がつ 23にち');
    expect(screen.querySelectorAll('.day-stamp')).toHaveLength(1);
    expect(screen.querySelector('.day.is-today')?.textContent).toBe('23');
    press(screen, 'ちょうせん');
    expect(actions.playDaily).toHaveBeenCalledOnce();
  });

  it('もうクリアしていても、もう一度遊べる', () => {
    const save = new SaveStore(null);
    save.stamp('2026-12-23');
    const screen = dailyScreen(save, actions, '2026-12-23');
    expect(screen.querySelector('.daily-done')).not.toBeNull();
    press(screen, 'もういちど');
    expect(actions.playDaily).toHaveBeenCalledOnce();
  });

  it('クリアするとスタンプが押され、ごほうびがあれば出る', () => {
    vi.useFakeTimers();
    const save = new SaveStore(null);
    save.stamp('2026-12-23');
    const steps = { retry: vi.fn(), leave: vi.fn(), dress: vi.fn(), onStamp: vi.fn(), onGift: vi.fn() };
    const dialog = dailyResultDialog({ save, cleared: true, stamped: true, gifts: [OUTFITS[3]!], look: plain, lead: 'shiro' }, steps);
    document.body.append(dialog);
    vi.advanceTimersByTime(3000);
    vi.useRealTimers();
    expect(dialog.querySelector('.big-stamp')?.classList.contains('is-on')).toBe(true);
    expect(steps.onStamp).toHaveBeenCalledOnce();
    expect(steps.onGift).toHaveBeenCalledOnce();
    expect(dialog.textContent).toContain(OUTFITS[3]!.name);
  });

  it('失敗したら、スタンプは押さない', () => {
    const dialog = dailyResultDialog({ save: new SaveStore(null), cleared: false, stamped: false, gifts: [], look: plain, lead: 'shiro' }, { retry: vi.fn(), leave: vi.fn(), dress: vi.fn(), onStamp: vi.fn(), onGift: vi.fn() });
    expect(dialog.querySelector('.big-stamp')).toBeNull();
    expect(dialog.textContent).toContain('ちょうせん できるよ');
  });
});

describe('設定', () => {
  it('入り切りの様子を、読み上げにも伝える', () => {
    actions.toggle.mockReturnValue(false);
    const dialog = settingsDialog(new SaveStore(null), actions, vi.fn(), vi.fn());
    const music = dialog.querySelector<HTMLButtonElement>('.setting')!;
    expect(music.getAttribute('aria-checked')).toBe('true');
    music.click();
    expect(actions.toggle).toHaveBeenCalledWith('music');
    expect(music.getAttribute('aria-checked')).toBe('false');
  });

  it('記録を消すには、もう一度たしかめる', () => {
    const save = new SaveStore(null);
    clear(save, 3);
    const onReset = vi.fn();
    const dialog = settingsDialog(save, actions, vi.fn(), onReset);
    press(dialog, 'さいしょから');
    press(dialog, 'やめる');
    expect(save.totalStars).toBe(6);
    press(dialog, 'さいしょから');
    press(dialog, 'けす');
    expect(save.totalStars).toBe(0);
    expect(onReset).toHaveBeenCalledOnce();
  });
});

describe('友だちに伝える', () => {
  const url = 'https://example.test/';

  it('端末の共有が使えれば、それを使う', async () => {
    const device = { share: vi.fn(() => Promise.resolve()) };
    expect(await share('クリア！', url, device)).toBe('shared');
    expect(device.share).toHaveBeenCalledWith({ text: 'クリア！', url });
  });

  it('相手を選ばずに閉じたら、何もしない', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    const device = { share: () => Promise.reject(new DOMException('', 'AbortError')), clipboard: { writeText } as unknown as Clipboard };
    expect(await share('クリア！', url, device)).toBe('canceled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('共有が使えなければ写し取り、それもだめなら失敗を返す', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    expect(await share('クリア！', url, { clipboard: { writeText } as unknown as Clipboard })).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(`クリア！\n${url}`);
    expect(await share('クリア！', url, {})).toBe('failed');
    expect(canShare({})).toBe(false);
  });
});

describe('振動の切り替え', () => {
  it('振動できる端末でだけ、ボタンが出る', () => {
    const save = new SaveStore(null);
    expect(quickButtons(save, actions).querySelectorAll('button')).toHaveLength(2);
    const buttons = quickButtons(save, { ...actions, canVibrate: true });
    press(buttons, 'しんどうをきる');
    expect(actions.toggle).toHaveBeenCalledWith('vibration');
  });
});

describe('画面を広げるボタン', () => {
  it('広げられる端末でだけ、題名・遊んでいる画面・一時停止に出る', () => {
    const save = new SaveStore(null);
    const places = (widen: ScreenActions['widen']): HTMLElement[] => [
      titleScreen(save, { ...actions, widen }), new Hud(findStage('1-1'), () => undefined, plain, { ...actions, widen }).root, quickButtons(save, { ...actions, widen }),
    ];
    for (const place of places(null)) expect(place.querySelector('.wide-button')).toBeNull();
    const widen = vi.fn();
    for (const place of places(widen)) press(place, 'がめんの ひろさ');
    expect(widen).toHaveBeenCalledTimes(3);
  });

  it('iPhone への案内は、画面に出る言葉で順番を教える', () => {
    const onClose = vi.fn();
    const guide = homeScreenDialog(false, onClose);
    const steps = [...guide.querySelectorAll('.guide-step')].map((step) => step.textContent);
    expect(steps).toHaveLength(3);
    expect(steps[0]).toContain('「共有」');
    expect(steps[1]).toContain('「ホーム画面に追加」');
    expect(guide.textContent).not.toContain('Safari');
    press(guide, 'わかった');
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('LINE などの中で開いているときは、先に Safari で開くように伝える', () => {
    expect(homeScreenDialog(true, () => undefined).querySelector('.guide-lead')?.textContent).toContain('Safari');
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
    press(map, 'せかいを えらぶ');
    expect(actions.openWorlds).toHaveBeenCalledOnce();
    expect(mapScreen(new SaveStore(null), 10, actions).querySelector('[aria-label="つぎの せかい"]')?.classList.contains('is-hidden')).toBe(true);
  });
});

describe('世界の一覧', () => {
  const cardOf = (screen: HTMLElement, world: number): HTMLButtonElement => screen.querySelector<HTMLButtonElement>(`.world-card.world-${world}`)!;

  it('10 の世界が並び、集めた星と、次に行く世界が分かる', () => {
    const save = new SaveStore(null);
    clear(save, 22);
    const screen = worldsScreen(save, 5, actions);
    expect(screen.querySelectorAll('.world-card')).toHaveLength(10);
    expect(cardOf(screen, 1).textContent).toContain('10/15');
    expect(cardOf(screen, 5).textContent).toContain('4/15');
    expect(cardOf(screen, 5).textContent).toContain('つぎは ここ');
    expect(screen.querySelectorAll('.tile-badge')).toHaveLength(1);
    expect(cardOf(screen, 6).classList.contains('is-locked')).toBe(true);
    expect(cardOf(screen, 6).getAttribute('aria-label')).toContain('まだ あそべません');
  });

  it('選ぶとその世界が開き、「もどる」で元の世界へ帰る。まだ遊べない世界も、のぞける', () => {
    const screen = worldsScreen(new SaveStore(null), 2, actions);
    press(screen, 'まんまる おつきさま');
    expect(actions.openMap).toHaveBeenLastCalledWith(10);
    press(screen, 'もどる');
    expect(actions.openMap).toHaveBeenLastCalledWith(2);
  });

  it('星を全部集めた世界は、金色になる', () => {
    const save = new SaveStore(null);
    for (const { id } of WORLDS[0]!.stages) save.record(id, { cleared: true, score: 1, bonus: 0, stars: 3 });
    const screen = worldsScreen(save, 1, actions);
    expect(cardOf(screen, 1).classList.contains('is-perfect')).toBe(true);
    expect(cardOf(screen, 2).classList.contains('is-perfect')).toBe(false);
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
    const hud = new Hud(stage, () => undefined, plain, actions);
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
    const hud = new Hud(findStage('1-4'), () => undefined, plain, actions);
    expect(hud.root.querySelector('.hint')?.classList.contains('is-on')).toBe(true);
    expect(hud.root.querySelector('.hint')?.textContent).toContain('ヨモギ');
    hud.hideHint();
    expect(hud.root.querySelector('.hint')?.classList.contains('is-on')).toBe(false);
  });

  it('れんさの合図は、しばらくすると消える。続けて出たら入れ替わる', () => {
    const hud = new Hud(stage, () => undefined, plain, actions);
    hud.showChain(2, 1000);
    hud.showChain(3, 2000);
    expect(hud.root.querySelectorAll('.chain')).toHaveLength(1);
    expect(hud.root.querySelector('.chain')?.textContent).toContain('3れんさ');
    expect(hud.root.querySelector('.chain')?.textContent).toContain('+2,000');
    for (let i = 0; i < 180; i++) hud.update(1 / 60);
    expect(hud.root.querySelector('.chain')).toBeNull();
  });

  it('最後の 1 ぴきになったら、そのもちうさが声をかける', () => {
    const hud = new Hud(stage, () => undefined, plain, actions);
    hud.showLastMochi('anko');
    expect(hud.root.querySelector('.is-notice')?.textContent).toContain('さいご');
  });

  it('一時停止を押せる', () => {
    const onPause = vi.fn();
    press(new Hud(stage, onPause, plain, actions).root, 'いちじ ていし');
    expect(onPause).toHaveBeenCalledOnce();
  });
});

describe('結果', () => {
  const stage = findStage('1-1');
  const buttons = { retry: vi.fn(), leave: vi.fn(), next: vi.fn(), onStar: vi.fn(), dress: vi.fn(), share: null, onGift: vi.fn() };
  const won = { cleared: true, score: 29000, bonus: 20000, stars: 2 } as const;

  it('もらった数だけ、星が順番に光る', () => {
    vi.useFakeTimers();
    const dialog = resultDialog({ stage, result: won, improved: true, hasNext: true, remaining: 0, gifts: [], look: plain }, buttons);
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
    const note = (score: number, stars: 1 | 2 | 3): string | undefined => resultDialog({ stage, result: { cleared: true, score, bonus: 0, stars }, improved: false, hasNext: true, remaining: 0, gifts: [], look: plain }, buttons).querySelector('.next-star')?.textContent ?? undefined;
    expect(note(stage.stars[1] - 1500, 2)).toContain('1,500てんで ほし 3つ');
    expect(note(stage.stars[1], 3)).toBeUndefined();
  });

  it('閉じたあとに、星の音が遅れて鳴ったりしない', () => {
    vi.useFakeTimers();
    const dialog = resultDialog({ stage, result: won, improved: false, hasNext: true, remaining: 0, gifts: [], look: plain }, buttons);
    document.body.append(dialog);
    dialog.remove();
    vi.advanceTimersByTime(5000);
    expect(buttons.onStar).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('失敗したら、責めずにもう一度を勧める', () => {
    const dialog = resultDialog({ stage, result: { cleared: false, score: 0, bonus: 0, stars: 0 }, improved: false, hasNext: true, remaining: 1, gifts: [], look: plain }, buttons);
    expect(dialog.textContent).toContain('もういちど');
    expect(dialog.textContent).not.toContain('つぎへ');
    expect(dialog.textContent).toContain('あと 1ぴき');
    press(dialog, 'もういちど');
    expect(buttons.retry).toHaveBeenCalledOnce();
  });

  it('新しいおめかしをもらったら知らせて、すぐに着せに行ける', () => {
    const dialog = resultDialog({ stage, result: won, improved: false, hasNext: true, remaining: 0, gifts: [OUTFITS[0]!], look: plain }, buttons);
    expect(dialog.textContent).toContain(OUTFITS[0]!.name);
    dialog.querySelector<HTMLButtonElement>('.gift')!.click();
    expect(buttons.dress).toHaveBeenCalledOnce();
  });

  it('友だちに伝えるボタンは、使える端末でだけ出る', () => {
    const tell = vi.fn();
    const info = { stage, result: won, improved: false, hasNext: true, remaining: 0, gifts: [], look: plain };
    expect(resultDialog(info, buttons).querySelector('[aria-label="ともだちに おしえる"]')).toBeNull();
    press(resultDialog(info, { ...buttons, share: tell }), 'ともだちに おしえる');
    expect(tell).toHaveBeenCalledOnce();
  });

  it('最後のステージでは「おしまい」になる', () => {
    expect(resultDialog({ stage, result: won, improved: false, hasNext: false, remaining: 0, gifts: [], look: plain }, buttons).textContent).toContain('おしまい');
  });

  it('一時停止から、再開・やりなおし・ステージ選択ができる', () => {
    const menu = { resume: vi.fn(), retry: vi.fn(), leave: vi.fn() };
    const dialog = pauseDialog('1-1 はじめの いっぽ', 'ステージを えらぶ', document.createElement('div'), menu);
    press(dialog, 'つづける');
    press(dialog, 'やりなおす');
    press(dialog, 'ステージを えらぶ');
    expect([menu.resume, menu.retry, menu.leave].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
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
