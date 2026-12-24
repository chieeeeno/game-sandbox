/** 「きょうの おだい」の画面と、クリアしたときの小窓。 */
import { stampArt } from '../art/stamp';
import { toDataUrl } from '../art/svg';
import { monthGrid } from '../core/calendar';
import type { DateKey } from '../core/calendar';
import type { SaveStore } from '../core/storage';
import { findStage, worldOf } from '../game/stages/index';
import { challengeOf, TWISTS } from '../rewards/daily';
import { isOwned, OUTFITS } from '../rewards/outfits';
import type { Outfit } from '../rewards/outfits';
import { dialog, giftCard } from './dialogs';
import { h } from './dom';
import { lookOf, picture } from './look';
import type { Look } from './look';
import { iconButton, textButton } from './screens';
import type { ScreenActions } from './screens';

/** はんこの絵。 */
const stampImage = (className: string): HTMLImageElement => picture(toDataUrl(stampArt(), 160), className);

/** 曜日の頭の文字。日曜から。 */
const WEEKDAYS = ['に', 'げ', 'か', 'す', 'も', 'き', 'ど'] as const;

/** 次にもらえる、スタンプのおめかし。 */
function nextStampOutfit(save: SaveStore): Outfit | null {
  return OUTFITS.find((outfit) => outfit.need.of === 'stamps' && !isOwned(outfit, save.progress)) ?? null;
}

/** スタンプがあといくつで、何がもらえるか。 */
function stampNews(save: SaveStore): string {
  const next = nextStampOutfit(save);
  const { stamps } = save.progress;
  return next ? `あと ${next.need.goal - stamps}こで 「${next.name}」が もらえるよ` : `スタンプ ${stamps}こ！ まいにち ありがとう！`;
}

/** 日付の、月と日。 */
function monthAndDay(date: DateKey): readonly [number, number] {
  const [, month, day] = date.split('-').map(Number);
  return [month!, day!];
}

/** 「きょうの おだい」の画面。 */
export function dailyScreen(save: SaveStore, actions: Pick<ScreenActions, 'click' | 'openTitle' | 'playDaily'>, today: DateKey): HTMLElement {
  const challenge = challengeOf(today);
  const stage = findStage(challenge.stage);
  const twist = TWISTS[challenge.twist];
  const look = lookOf(save);
  const [month, day] = monthAndDay(today);
  const done = save.data.stamps.includes(today);
  const cell = (date: DateKey | null): HTMLElement => {
    if (!date) return h('span', {});
    const stamped = save.data.stamps.includes(date);
    return h('span', { class: `day${date === today ? ' is-today' : ''}` }, String(monthAndDay(date)[1]), stamped && stampImage('day-stamp'));
  };
  return h('section', { class: 'screen daily-screen' },
    h('header', { class: 'map-head' }, iconButton('back', 'もどる', 'pink', () => { actions.click(); actions.openTitle(); }), h('h1', { class: 'sign' }, 'きょうの おだい'), h('span', { class: 'spacer' })),
    h('div', { class: 'daily-body' },
      h('article', { class: 'paper daily-card' },
        h('small', {}, `${month}がつ ${day}にち`),
        h('h2', {}, twist.name),
        h('p', {}, twist.text),
        h('div', { class: `daily-team is-${challenge.twist}` }, ...challenge.mochi.map((kind) => picture(look(kind)))),
        h('p', { class: 'daily-place' }, `${stage.id} ${stage.name}`),
        done && stampImage('daily-done'),
        textButton('play', done ? 'もういちど' : 'ちょうせん！', done ? 'yellow' : 'pink', () => { actions.click(); actions.playDaily(); })),
      h('article', { class: 'paper stamp-card' },
        h('h3', {}, `${month}がつの スタンプ`),
        h('div', { class: 'days' }, ...WEEKDAYS.map((name) => h('b', {}, name)), ...monthGrid(today).map(cell)),
        h('p', {}, stampNews(save)))));
}

/** おだいの背景に使う世界。 */
export function dailyWorld(today: DateKey): ReturnType<typeof worldOf> {
  return worldOf(challengeOf(today).stage);
}

/** おだいの結果の小窓に渡す情報。 */
export interface DailyResultInfo {
  readonly save: SaveStore;
  readonly cleared: boolean;
  /** 今日のスタンプを、いま押したか。もう押してあれば false。 */
  readonly stamped: boolean;
  /** 新しくもらったおめかし。 */
  readonly gifts: readonly Outfit[];
  readonly look: Look;
  readonly lead: Parameters<Look>[0];
}

/** おだいの結果の小窓。 */
export function dailyResultDialog({ save, cleared, stamped, gifts, look, lead }: DailyResultInfo, actions: { readonly retry: () => void; readonly leave: () => void; readonly dress: () => void; readonly onStamp: () => void; readonly onGift: () => void }): HTMLElement {
  const buttons = h('div', { class: 'panel-buttons row' }, textButton('calendar', 'カレンダー', 'blue', actions.leave), textButton('retry', 'もういちど', cleared ? 'yellow' : 'pink', actions.retry));
  if (!cleared) {
    return dialog('result-panel is-daily', 'ざんねん…', picture(look(lead, 'ouch'), 'result-face'), h('p', { class: 'panel-note' }, 'なんどでも ちょうせん できるよ！'), buttons);
  }
  const mark = stampImage('big-stamp');
  const root = dialog('result-panel is-daily', 'おだい クリア！',
    h('div', { class: 'stamp-space' }, picture(look(lead, 'happy'), 'result-face'), mark),
    h('p', { class: 'panel-note' }, stamped ? stampNews(save) : 'きょうの スタンプは もう おしてあるよ'),
    ...gifts.map((outfit) => giftCard(outfit, lead, actions.dress)),
    buttons);
  const later = (ms: number, run: () => void): void => void setTimeout(() => { if (root.isConnected) run(); }, ms);
  later(500, () => {
    mark.classList.add('is-on');
    if (stamped) actions.onStamp();
  });
  if (gifts.length > 0) later(1200, actions.onGift);
  return root;
}
