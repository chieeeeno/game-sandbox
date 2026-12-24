// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SaveStore } from '../core/storage';
import type { Summary } from '../core/storage';
import { GUEST } from '../game/balance';
import { BOOSTS } from '../game/boosts';
import { BREAD_KINDS, BREADS } from '../game/breads';
import type { GameEvent } from '../game/events';
import type { Visit } from '../game/guests';
import { Session } from '../game/session';
import type { Stats } from '../game/session';
import { VOICES } from '../game/voices';
import { THEMES } from '../meta/themes';
import { layoutOf } from '../gfx/layout';
import { helpDialog, ordersDialog, pauseDialog, resultDialog, settingsDialog, stampsDialog } from './dialogs';
import { homeScreenDialog } from './guide';
import { Hud } from './hud';
import { Partner } from './partner';
import { quickButtons } from './parts';
import type { ScreenActions } from './parts';
import { bookScreen, prepScreen, themeScreen, titleScreen } from './screens';
import { canShare, share } from './share';

const TODAY = '2026-12-23';
const make = (save = new SaveStore(null), more: Partial<ScreenActions> = {}): ScreenActions => ({
  openTitle: vi.fn(), start: vi.fn(), openPrep: vi.fn(), openBook: vi.fn(), openThemes: vi.fn(), openOrders: vi.fn(), openStamps: vi.fn(), openSettings: vi.fn(), openHelp: vi.fn(), play: vi.fn(), click: vi.fn(), denied: vi.fn(),
  choose: vi.fn((kind) => save.choose(kind)), buy: vi.fn((kind) => save.buy(kind)), decorate: vi.fn((choice) => void save.decorate(choice, TODAY)), buyTheme: vi.fn((id) => save.buyTheme(id)), toggle: vi.fn((key) => save.toggle(key)), canVibrate: false, widen: null, ...more,
});
const button = (root: HTMLElement, text: string): HTMLButtonElement => {
  const found = [...root.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').includes(text));
  if (!found) throw new Error(`ボタン「${text}」がない`);
  return found;
};
const press = (root: HTMLElement, text: string): void => button(root, text).click();
const rich = (coins = 1000): SaveStore => {
  const save = new SaveStore(null);
  save.data.coins = coins;
  save.data.plays = 3;
  return save;
};

describe('題名', () => {
  it('初めてなら遊び方を一言で伝え、遊んだあとはベストとコインが出る', () => {
    const save = new SaveStore(null);
    const first = titleScreen(save, make(save), TODAY);
    expect(first.textContent).toContain('なぞって');
    expect(first.querySelector('.chip')).toBeNull();
    save.finish({ lead: 'tsuna', score: 12_345, coins: 60, stats: { chain: 4, combo: 3, fevers: 0, skills: 0, bombs: 0, guests: 0, popped: {} } }, TODAY);
    const again = titleScreen(save, make(save), TODAY);
    expect(again.textContent).toContain('12,345');
    expect(again.querySelector('.title-tagline')?.textContent).toContain('みならい');
    expect(again.querySelector('.chip')?.textContent).toContain(String(save.data.coins));
  });

  it('それぞれの画面へ行ける', () => {
    const actions = make();
    const title = titleScreen(new SaveStore(null), actions, TODAY);
    for (const name of ['あそぶ', 'ちゅうもん', 'スタンプ', 'パンずかん', 'もようがえ', 'あそびかた', 'せってい']) press(title, name);
    for (const open of [actions.start, actions.openOrders, actions.openStamps, actions.openBook, actions.openThemes, actions.openHelp, actions.openSettings]) expect(open).toHaveBeenCalledOnce();
  });

  it('買えるパンがあるときや、注文が残っているときに印をつける', () => {
    const badges = (save: SaveStore): (string | null)[] => [...titleScreen(save, make(save), TODAY).querySelectorAll('.tile-badge')].map((b) => b.textContent);
    expect(badges(new SaveStore(null))).toEqual([]);
    expect(badges(rich())).toEqual(['！', 'かえる']);
    expect(badges(rich(0))).toEqual(['！']);
  });
});

describe('遊ぶ準備', () => {
  it('パンを選び替えると、名前とスキルが変わる', () => {
    const save = rich();
    const screen = prepScreen(save, make(save));
    expect(screen.querySelector('.prep-info')?.textContent).toContain(BREADS.tsuna.skill.name);
    press(screen, 'モカ');
    expect(save.data.lead).toBe('moka');
    expect(screen.querySelector('.prep-info')?.textContent).toContain(BREADS.moka.skill.name);
    expect(screen.querySelectorAll('.bread-tab.is-on')).toHaveLength(1);
    expect(screen.querySelector('.speech')?.textContent).toBe(VOICES.moka.hello);
  });

  it('おたすけは、持っているコインの分だけ選べて、選んだものを持って始める', () => {
    const save = rich(BOOSTS.time.price + BOOSTS.bombs.price);
    const actions = make(save);
    const screen = prepScreen(save, actions);
    const coins = (): string | null | undefined => screen.querySelector('.coins')?.textContent;
    press(screen, BOOSTS.time.name);
    press(screen, BOOSTS.bombs.name);
    expect(coins()).toBe('0');
    press(screen, BOOSTS.four.name);
    expect(actions.denied).toHaveBeenCalledOnce();
    press(screen, BOOSTS.bombs.name);
    expect(coins()).toBe(String(BOOSTS.bombs.price));
    press(screen, 'スタート！');
    expect(actions.play).toHaveBeenCalledWith(['time']);
    // 払うのは、実際に始めたとき
    expect(save.data.coins).toBe(BOOSTS.time.price + BOOSTS.bombs.price);
  });
});

describe('パンずかん', () => {
  it('持っていないパンは影と値段だけ。買うと、すぐに遊べるようになる', () => {
    const save = rich(BREADS.berry.price);
    const actions = make(save);
    const book = bookScreen(save, actions);
    expect(book.querySelectorAll('.card')).toHaveLength(BREAD_KINDS.length);
    expect(book.querySelectorAll('.card.is-unknown')).toHaveLength(BREAD_KINDS.length - 5);
    press(book, 'ベリー');
    press(book, 'かう');
    expect(save.owns('berry')).toBe(true);
    expect(book.querySelectorAll('.card.is-unknown')).toHaveLength(BREAD_KINDS.length - 6);
    press(book, 'これで あそぶ');
    expect(actions.openPrep).toHaveBeenCalledOnce();
  });

  it('コインが足りなければ買えず、あといくらかを教える', () => {
    const save = rich(100);
    const actions = make(save);
    const book = bookScreen(save, actions);
    press(book, 'ベリー');
    expect(book.querySelector('.bread-panel')?.textContent).toContain(`あと ${BREADS.berry.price - 100}`);
    press(book, 'あと 200');
    expect(actions.denied).toHaveBeenCalledOnce();
    expect(save.owns('berry')).toBe(false);
    press(book, 'もどる');
  });
});

describe('もようがえ', () => {
  const marks = (screen: HTMLElement): (string | null | undefined)[] => [...screen.querySelectorAll('.theme-card')].map((card) => card.lastElementChild?.textContent);

  it('季節の模様は、その間だけ買わなくても使える', () => {
    const save = rich(0);
    const actions = make(save);
    const screen = themeScreen(save, actions, TODAY);
    expect(marks(screen)).toEqual(['つかってるよ', 'もってる', '600', '600', '600', 'いまだけ むりょう', '900']);
    press(screen, 'クリスマス');
    expect(screen.querySelector('.theme-panel')?.textContent).toContain('12がつ 25にちまでは むりょう');
    press(screen, 'これに する');
    expect(actions.decorate).toHaveBeenCalledWith('xmas');
    expect(marks(screen)[5]).toBe('つかってるよ');
    // 季節が過ぎたら、値段がつく
    const after = marks(themeScreen(save, actions, '2026-12-26'));
    expect([after[5], after[0]]).toEqual(['600', 'つかってるよ']);
  });

  it('買うとすぐに使える。足りなければ、あといくらかを教える', () => {
    const save = rich(THEMES.hoshi.price);
    const actions = make(save);
    const screen = themeScreen(save, actions, '2026-05-10');
    press(screen, 'ほしぞら');
    press(screen, 'かう');
    expect(save.data).toMatchObject({ coins: 0, theme: 'hoshi', themes: ['hoshi'] });
    expect(screen.querySelector('.theme-panel')).toBeNull();
    expect(marks(screen)[6]).toBe('つかってるよ');
    press(screen, 'さくら');
    press(screen, 'あと 600');
    expect(actions.denied).toHaveBeenCalledOnce();
    press(screen, 'もどる');
    press(screen, 'きせつ まかせ');
    press(screen, 'これに する');
    expect(save.data.theme).toBe('auto');
  });

  it('季節の間でも、ずっと使えるように買っておける', () => {
    const save = rich(THEMES.xmas.price);
    const screen = themeScreen(save, make(save), TODAY);
    press(screen, 'クリスマス');
    press(screen, 'ずっと つかえるように');
    expect(save.data.themes).toEqual(['xmas']);
    expect(save.themeOn('2027-02-01')).toBe('xmas');
  });
});

describe('遊んでいる間の表示', () => {
  const create = (more = {}): { hud: Hud; session: Session; calls: Record<string, ReturnType<typeof vi.fn>> } => {
    const session = new Session({ lead: 'tsuna', others: ['moka', 'piyo', 'miru', 'kame'], seed: 2 });
    const calls = { pause: vi.fn(), useSkill: vi.fn(), shake: vi.fn(), click: vi.fn() };
    const hud = new Hud(session, { widen: null, ...calls, ...more } as never);
    hud.arrange(layoutOf({ width: 390, height: 664 }));
    return { hud, session, calls };
  };
  const run = (hud: Hud, seconds: number): void => { for (let t = 0; t < seconds; t += 1 / 60) hud.update(1 / 60); };

  it('ボタンを押すと、それぞれの操作が呼ばれる', () => {
    const { hud, calls } = create();
    press(hud.root, 'いちじ ていし');
    press(hud.root, 'ねこパンチ');
    press(hud.root, 'かごを ゆする');
    expect([calls.pause, calls.useSkill, calls.shake].map((f) => f!.mock.calls.length)).toEqual([1, 1, 1]);
  });

  it('得点は追いかけるように増え、最後はぴったり合う', () => {
    const { hud, session } = create();
    session.score = 12_345;
    hud.update(1 / 60);
    const early = Number(hud.root.querySelector('.score-value')!.textContent!.replaceAll(',', ''));
    expect(early).toBeGreaterThan(0);
    expect(early).toBeLessThan(12_345);
    run(hud, 1.5);
    expect(hud.root.querySelector('.score-value')?.textContent).toBe('12,345');
  });

  it('残り時間・スキル・コンボが、今の様子に合う', () => {
    const { hud, session } = create();
    session.timeLeft = 8.2;
    session.charge = session.need - 3;
    session.combo = 5;
    session.comboLeft = 1.6;
    hud.update(1 / 60);
    expect(hud.root.querySelector('.clock-face')?.textContent).toBe('9');
    expect(hud.root.querySelector('.clock')?.classList.contains('is-low')).toBe(true);
    expect(hud.root.querySelector('.skill-note')?.textContent).toBe('あと 3');
    expect(hud.root.querySelector('.combo')?.textContent).toContain('5');
    session.charge = session.need;
    session.freezeLeft = 2;
    hud.update(1 / 60);
    expect(hud.root.querySelector('.skill')?.classList.contains('is-ready')).toBe(true);
    expect(hud.root.querySelector('.clock')?.classList.contains('is-frozen')).toBe(true);
  });

  it('大きな合図は、同じ場所では入れ替わり、しばらくすると消える', () => {
    const { hud } = create();
    hud.shout('ready', 'よーい…', 1);
    hud.shout('start', 'スタート！', 1);
    hud.countdown(3);
    hud.cutIn(1);
    expect(hud.root.querySelectorAll('.shout')).toHaveLength(1);
    expect(hud.root.querySelector('.cutin')?.textContent).toContain('ねこパンチ');
    run(hud, 1.2);
    expect(hud.root.querySelectorAll('.shout, .countdown, .cutin')).toHaveLength(0);
  });

  describe('相棒', () => {
    const CALM = { rush: false, fever: false, ready: false };
    const pop = (kind: 'tsuna' | 'moka'): GameEvent => ({ type: 'pop', piece: { id: 1, kind, r: 0.6, big: false, x: 0, y: 0 }, index: 0, source: 'chain' });
    const cleared = (count: number): GameEvent => ({ type: 'cleared', count, points: 100, coins: 0, combo: 1, x: 0, y: 0, source: 'chain', fever: false });
    const wait = (partner: Partner, seconds: number, situation = CALM): void => { for (let t = 0; t < seconds; t += 1 / 60) partner.update(1 / 60, situation); };

    it('自分のパンが消えると喜び、ほかのパンでは変わらない。しばらくすると元に戻る', () => {
      const partner = new Partner('tsuna');
      wait(partner, 0.1);
      expect(partner.face).toBe('idle');
      partner.handle(pop('moka'));
      wait(partner, 0.1);
      expect(partner.face).toBe('idle');
      partner.handle(pop('tsuna'));
      wait(partner, 0.1);
      expect(partner.face).toBe('happy');
      expect(partner.root.querySelectorAll('img.is-on')).toHaveLength(1);
      wait(partner, 1);
      expect(['idle', 'blink']).toContain(partner.face);
    });

    it('長くつなぐと目を輝かせ、小さなできごとではその顔をくずさない', () => {
      const partner = new Partner('moka');
      partner.handle(cleared(5));
      wait(partner, 0.1);
      expect(partner.face).not.toBe('star');
      partner.handle(cleared(8));
      partner.handle(pop('moka'));
      wait(partner, 0.1);
      expect(partner.face).toBe('star');
      expect(partner.root.querySelectorAll('.emote')).toHaveLength(1);
    });

    it('つなぎ損ねるとしょんぼりし、ラストスパートではきりっとする', () => {
      const partner = new Partner('leo');
      partner.handle({ type: 'refuse' });
      wait(partner, 0.1);
      expect(partner.face).toBe('sad');
      wait(partner, 1, { ...CALM, rush: true });
      expect(partner.face).toBe('kiri');
      wait(partner, 0.1, { ...CALM, rush: true, fever: true });
      expect(partner.face).toBe('happy');
    });
  });

  it('スキルの絵では、相棒が決めぜりふを言う', () => {
    const { hud } = create();
    hud.cutIn(1);
    const cutIn = hud.root.querySelector<HTMLElement>('.cutin')!;
    expect(cutIn.textContent).toContain(VOICES.tsuna.skill);
    // 字の大きさを決めるために、いちばん長いことばの文字数を渡す
    expect(cutIn.style.getPropertyValue('--word')).toBe('5');
  });

  describe('お客さん', () => {
    const guest = (hud: Hud): HTMLElement => hud.root.querySelector<HTMLElement>('.guest')!;
    const arrive = (hud: Hud): Visit => {
      const visit: Visit = { guest: 'zou', kind: 'miru', goal: 6, served: 0, left: GUEST.patience };
      hud.handle({ type: 'guest', visit });
      return visit;
    };

    it('来ると注文を見せる。届いた分だけ数が減り、そろうとお礼を言って帰る', () => {
      const { hud } = create();
      expect(hud.guest.spot).toBeNull();
      arrive(hud);
      expect(guest(hud).classList.contains('is-on')).toBe(true);
      expect(guest(hud).querySelector('.guest-want')?.textContent).toBe('×6');
      expect(hud.guest.spot).not.toBeNull();
      hud.handle({ type: 'serve', kind: 'miru', count: 4, x: 0, y: 0 });
      // 飛んでいるパンが届くまでは、数を減らさない
      run(hud, 0.2);
      expect(guest(hud).querySelector('.guest-want b')?.textContent).toBe('6');
      run(hud, 0.4);
      expect(guest(hud).querySelector('.guest-want b')?.textContent).toBe('2');
      hud.handle({ type: 'serve', kind: 'miru', count: 2, x: 0, y: 0 });
      hud.handle({ type: 'thanks', guest: 'zou', coins: 8, points: 2000, gift: 'star' });
      run(hud, 0.6);
      expect(guest(hud).classList.contains('is-glad')).toBe(true);
      expect(guest(hud).querySelector('.guest-word')?.textContent).toBe('パオーン！+2,000+8');
      run(hud, 1.6);
      expect(guest(hud).classList.contains('is-on')).toBe(false);
    });

    it('待ちくたびれると顔が変わり、時間が来たら帰る', () => {
      const { hud } = create();
      const visit = arrive(hud);
      const shown = (): number => [...guest(hud).querySelectorAll('.guest-face img')].findIndex((img) => img.classList.contains('is-on'));
      run(hud, 0.1);
      expect(shown()).toBe(0);
      visit.left = 3;
      run(hud, 0.1);
      expect(shown()).toBe(2);
      expect(guest(hud).classList.contains('is-tired')).toBe(true);
      hud.handle({ type: 'goodbye', guest: 'zou' });
      run(hud, 0.1);
      expect(guest(hud).querySelector('.guest-word')?.textContent).toBe('またくるね');
      expect(guest(hud).querySelector('.guest-reward')).toBeNull();
      run(hud, 1.6);
      expect(hud.guest.spot).toBeNull();
    });
  });

  it('手引きは、消すように頼むとすぐに引っ込む', () => {
    const { hud } = create();
    hud.tip('なぞってね', 60);
    run(hud, 1);
    expect(hud.root.querySelector('.tip')?.textContent).toContain('なぞってね');
    hud.clearTip();
    run(hud, 0.4);
    expect(hud.root.querySelector('.tip')).toBeNull();
  });
});

describe('結果', () => {
  const stats: Stats = { chain: 9, combo: 30, fevers: 3, skills: 2, bombs: 1, guests: 2, popped: {} };
  const summary: Summary = { isBest: true, rankUp: 80, stamps: { stamped: [0, 1, 2], lines: 1, complete: false, reward: 40 }, levelUps: [{ kind: 'moka', level: 3 }], orders: [{ text: '3かい あそぶ', goal: 3, reward: 60, adds: true, read: () => 1 }], reward: 60 };
  const buttons = { retry: vi.fn(), leave: vi.fn(), share: null, onCoin: vi.fn(), onLevelUp: vi.fn() };
  beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); });
  afterEach(() => vi.useRealTimers());

  it('点とコインを数え上げ、最高記録・レベルアップ・こなした注文を知らせる', () => {
    const dialog = resultDialog({ lead: 'tsuna', score: 98_760, best: 5, coins: 40, stats, summary }, buttons);
    document.body.replaceChildren(dialog);
    vi.advanceTimersByTime(3000);
    expect(dialog.querySelector('.result-score')?.textContent).toBe('98,760');
    expect(dialog.querySelector('.result-coins')?.textContent).toBe('+100');
    expect(dialog.querySelector('.badge')?.classList.contains('is-on')).toBe(true);
    expect(dialog.querySelector('.level-up')?.getAttribute('aria-label')).toBe('モカ レベル 3');
    expect(dialog.querySelector('.news')?.textContent).toContain('3かい あそぶ');
    expect(dialog.querySelector('.rank-up')?.textContent).toBe('ランクアップ！+80');
    expect(dialog.querySelector('.stamp-news')?.textContent).toBe('スタンプ 3こ・1れつ そろった！+40');
    expect(dialog.querySelector('.result-rank')?.textContent).toContain('オーブン がかり');
    expect(dialog.querySelector('.result-rank')?.textContent).toContain('あと 31,240');
    // ボタンは、スクロールする所の外に置く
    expect(dialog.querySelector('.result-body .pill')).toBeNull();
    expect([buttons.onCoin, buttons.onLevelUp].map((f) => f.mock.calls.length)).toEqual([1, 1]);
  });

  it('更新しなかったときは、ベストを見せる。知らせがなければ欄を出さない', () => {
    const dialog = resultDialog({ lead: 'miru', score: 100, best: 5000, coins: 0, stats, summary: { isBest: false, rankUp: null, stamps: { stamped: [], lines: 0, complete: false, reward: 0 }, levelUps: [], orders: [], reward: 0 } }, buttons);
    document.body.replaceChildren(dialog);
    expect(dialog.textContent).toContain('ベスト 5,000');
    expect(dialog.querySelector('.news')).toBeNull();
    vi.advanceTimersByTime(3000);
    expect(buttons.onCoin).not.toHaveBeenCalled();
  });

  it('閉じたあとに、音が遅れて鳴らない。共有は使える端末でだけ出る', () => {
    const tell = vi.fn();
    const dialog = resultDialog({ lead: 'tsuna', score: 10, best: 0, coins: 9, stats, summary }, { ...buttons, share: tell });
    document.body.replaceChildren(dialog);
    press(dialog, 'おしえる');
    dialog.remove();
    vi.advanceTimersByTime(3000);
    expect(tell).toHaveBeenCalledOnce();
    expect(buttons.onLevelUp).not.toHaveBeenCalled();
    expect(() => button(resultDialog({ lead: 'tsuna', score: 10, best: 0, coins: 9, stats, summary }, buttons), 'おしえる')).toThrow();
  });
});

describe('そのほかの小窓', () => {
  it('一時停止から、続ける・はじめから・やめるを選べる', () => {
    const menu = { resume: vi.fn(), retry: vi.fn(), leave: vi.fn() };
    const dialog = pauseDialog(document.createElement('div'), menu);
    for (const name of ['つづける', 'はじめから', 'やめる']) press(dialog, name);
    expect(Object.values(menu).map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
  });

  it('注文には、進み具合とごほうびが出る。こなしたら印がつく', () => {
    const save = rich();
    save.data.orders = { date: TODAY, progress: [9999999, 0, 0] };
    const dialog = ordersDialog(save, TODAY, vi.fn());
    expect(dialog.textContent).toContain('12がつ 23にち');
    expect(dialog.querySelectorAll('.orders li')).toHaveLength(3);
    expect(dialog.querySelectorAll('.is-done')).toHaveLength(1);
  });

  it('スタンプカードは、ますを押すと説明と進み具合が出る', () => {
    const save = rich();
    save.data.stamps = { card: 0, progress: [5, 10, 40_000, 1, 0, 0, 2, 0, 0] };
    const actions = make(save);
    const dialog = stampsDialog(save, actions, vi.fn());
    const detail = (): string | null | undefined => dialog.querySelector('.stamp-detail')?.textContent;
    expect(dialog.querySelectorAll('.stamp-cell')).toHaveLength(9);
    expect([dialog.querySelectorAll('.is-done').length, dialog.querySelectorAll('.is-line').length]).toEqual([3, 3]);
    // 初めは、まだできていない最初のますを見せる
    expect(detail()).toBe('スキルを 3かい つかう1/3');
    press(dialog, 'ボムを 5こ');
    expect(detail()).toBe('ボムを 5こ はじけさせる2/5');
    press(dialog, 'いっぺんに 5つ');
    expect(detail()).toContain('できた！');
    expect(() => button(dialog, 'つぎの カード')).toThrow();
  });

  it('遊び方は、最後までめくって閉じられる', () => {
    const [turn, close] = [vi.fn(), vi.fn()];
    const dialog = helpDialog(turn, close);
    for (let i = 0; i < 4; i++) press(dialog, 'つぎへ');
    press(dialog, 'まえへ');
    press(dialog, 'つぎへ');
    press(dialog, 'わかった');
    expect([turn.mock.calls.length, close.mock.calls.length]).toEqual([6, 1]);
  });

  it('記録は、もう一度たしかめてから消す', () => {
    const save = rich(500);
    const reset = vi.fn();
    const dialog = settingsDialog(save, make(save), vi.fn(), reset);
    press(dialog, 'さいしょから');
    expect(save.data.coins).toBe(500);
    press(dialog, 'やめる');
    press(dialog, 'さいしょから');
    press(dialog, 'けす');
    expect(save.data.coins).toBe(0);
    expect(reset).toHaveBeenCalledOnce();
  });

  it('振動や画面を広げるボタンは、できる端末でだけ出る', () => {
    const save = new SaveStore(null);
    expect(quickButtons(save, make(save)).querySelectorAll('button')).toHaveLength(2);
    const widen = vi.fn();
    const all = quickButtons(save, make(save, { canVibrate: true, widen }));
    expect(all.querySelectorAll('button')).toHaveLength(4);
    press(all, 'ひろさ');
    press(all, 'おんがくをきる');
    expect(widen).toHaveBeenCalledOnce();
    expect(all.querySelector('[aria-label="おんがくをいれる"]')?.classList.contains('is-off')).toBe(true);
  });

  it('iPhone への案内は、画面に出る言葉で順番を教える', () => {
    const guide = homeScreenDialog(false, vi.fn());
    const steps = [...guide.querySelectorAll('.guide-step')].map((step) => step.textContent);
    expect(steps[0]).toContain('「共有」');
    expect(steps[1]).toContain('「ホーム画面に追加」');
    expect(homeScreenDialog(true, vi.fn()).textContent).toContain('Safari');
  });
});

describe('せりふ', () => {
  it.each(BREAD_KINDS)('%s のせりふは、場所に収まる長さで、ほかと重ならない', (kind) => {
    const { skill, hello, poke, best, done } = VOICES[kind];
    for (const title of [best, done, hello]) expect([...title].length).toBeLessThanOrEqual(10);
    for (const line of [skill, ...poke]) expect([...line].length).toBeLessThanOrEqual(14);
    expect(BREAD_KINDS.filter((other) => VOICES[other].skill === skill || VOICES[other].hello === hello)).toEqual([kind]);
  });
});

describe('友だちに伝える', () => {
  const url = 'https://game.test/';

  it('端末の共有を使い、使えなければ写し取る', async () => {
    const send = vi.fn(() => Promise.resolve());
    expect(await share('やった', url, { share: send })).toBe('shared');
    expect(send).toHaveBeenCalledWith({ text: 'やった', url });
    const writeText = vi.fn(() => Promise.resolve());
    expect(await share('やった', url, { clipboard: { writeText } as unknown as Clipboard })).toBe('copied');
    expect(await share('やった', url, {})).toBe('failed');
    expect(canShare({})).toBe(false);
  });

  it('相手を選ばずに閉じただけなら、何もしない', async () => {
    const cancel = (): Promise<void> => Promise.reject(new DOMException('やめた', 'AbortError'));
    expect(await share('やった', url, { share: cancel })).toBe('canceled');
  });
});
