// @vitest-environment happy-dom
/** 各画面のテスト。 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultSave } from '../core/storage';
import type { StageResult } from '../game/scoring';
import { MenuNavigator } from './navigator';
import {
  briefingScreen,
  defeatScreen,
  endingScreen,
  helpScreen,
  resultScreen,
  selectScreen,
  settingsScreen,
  titleScreen,
} from './screens';
import type { StageSummary } from './screens';

/** テスト用のステージ。 */
const STAGES: StageSummary[] = ([1, 2, 3] as const).map((id) => ({
  id,
  title: `ステージ${id}`,
  codename: `OPERATION ${id}`,
  briefing: '説明文',
}));

/**
 * 指定した文字のボタンを探す。
 * @param root 探す範囲
 * @param label ボタンの文字
 * @returns ボタン
 */
function button(root: HTMLElement, label: string): HTMLButtonElement {
  const found = [...root.querySelectorAll('button')].find((b) => b.textContent!.includes(label));
  if (!found) throw new Error(`ボタンがありません: ${label}`);
  return found;
}

beforeEach(() => document.body.replaceChildren());

describe('タイトルとミッション選択', () => {
  it('続きがあるときは、そのミッションから出撃できる', () => {
    const { progress } = createDefaultSave();
    const actions = { start: vi.fn(), select: vi.fn(), help: vi.fn(), settings: vi.fn() };
    expect(titleScreen(progress, actions).textContent).not.toContain('から出撃');
    progress.unlocked = 2;
    const screen = titleScreen(progress, actions);
    button(screen, 'ミッション 2 から出撃').click();
    expect(actions.start).toHaveBeenCalledOnce();
  });

  it('まだ開いていないミッションは選べない', () => {
    const { progress } = createDefaultSave();
    progress.unlocked = 2;
    progress.best[1] = { score: 12000, rank: 'A' };
    const choose = vi.fn();
    const screen = selectScreen(STAGES, progress, choose, vi.fn());
    expect(screen.textContent).toContain('12,000');
    expect(button(screen, 'ステージ3').disabled).toBe(true);
    button(screen, 'ステージ2').click();
    expect(choose).toHaveBeenCalledWith(2);
  });
});

describe('出撃前と結果', () => {
  it('読み込みが終わるまで出撃できない', () => {
    const screen = briefingScreen(STAGES[0]!);
    document.body.append(screen.element);
    const launch = vi.fn();
    expect(button(screen.element, '準備中').disabled).toBe(true);
    screen.progress(0.5);
    screen.ready(launch);
    button(screen.element, '出撃').click();
    expect(launch).toHaveBeenCalledOnce();
  });

  it('結果に得点・評価・記録の更新を出す', () => {
    const result: StageResult = {
      score: 54321,
      kills: 40,
      spawned: 50,
      maxChain: 12,
      damageTaken: 33,
      retries: 0,
      time: 200,
      killBonus: 8000,
      safetyBonus: 7000,
      rank: 'A',
    };
    const next = vi.fn();
    const screen = resultScreen(STAGES[0]!, result, true, next, vi.fn(), vi.fn());
    for (const text of ['54,321', '40 / 50', '3:20', '最高記録を更新']) expect(screen.textContent).toContain(text);
    button(screen, '次のミッションへ').click();
    expect(next).toHaveBeenCalledOnce();
    expect(resultScreen(STAGES[2]!, result, false, next, vi.fn(), vi.fn()).textContent).toContain('結末へ');
  });

  it('撃墜・結末・操作説明の画面を作れる', () => {
    expect(defeatScreen(vi.fn(), vi.fn()).textContent).toContain('再出撃');
    expect(endingScreen(99999, vi.fn()).textContent).toContain('99,999');
    expect(helpScreen(vi.fn()).querySelectorAll('tbody tr').length).toBeGreaterThan(4);
  });
});

describe('設定', () => {
  it('選んだ値がすぐに反映される', () => {
    const { settings } = createDefaultSave();
    const changed = vi.fn();
    const screen = settingsScreen(settings, changed, vi.fn());
    button(screen, 'むずかしい').click();
    expect(settings.difficulty).toBe('hard');
    expect(button(screen, 'むずかしい').getAttribute('aria-checked')).toBe('true');
    expect(button(screen, 'ふつう').getAttribute('aria-checked')).toBe('false');
    const slider = screen.querySelector<HTMLInputElement>('#music')!;
    slider.value = '3';
    slider.dispatchEvent(new Event('input'));
    expect(settings.music).toBeCloseTo(0.3);
    expect(changed).toHaveBeenCalledTimes(2);
  });
});

describe('MenuNavigator', () => {
  it('上下の操作で選択肢を順に移動し、端で反対側へ回る', () => {
    const screen = defeatScreen(vi.fn(), vi.fn());
    document.body.append(screen);
    const navigator = new MenuNavigator(screen);
    navigator.focusPrimary();
    expect(document.activeElement!.textContent).toBe('再出撃');
    navigator.move(1);
    expect(document.activeElement!.textContent).toBe('タイトルへ戻る');
    navigator.move(1);
    expect(document.activeElement!.textContent).toBe('再出撃');
  });

  it('何も選んでいないときに Enter を押すと、目立つ選択肢が選ばれる', () => {
    const retry = vi.fn();
    const screen = defeatScreen(retry, vi.fn());
    document.body.append(screen);
    const event = new KeyboardEvent('keydown', { code: 'Enter', cancelable: true });
    expect(new MenuNavigator(screen).handleKey(event)).toBe(true);
    expect(retry).toHaveBeenCalledOnce();
  });

  it('ゲームパッドは押した瞬間だけ動く', () => {
    const retry = vi.fn();
    const screen = defeatScreen(retry, vi.fn());
    document.body.append(screen);
    const navigator = new MenuNavigator(screen);
    navigator.focusPrimary();
    const pad = (index: number): Gamepad =>
      ({ connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === index })) }) as unknown as Gamepad;
    navigator.poll([pad(0)]);
    navigator.poll([pad(0)]);
    expect(retry).toHaveBeenCalledOnce();
    expect(navigator.poll([pad(1)])).toBe(true);
  });
});
