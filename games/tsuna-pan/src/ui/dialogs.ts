/** 一時停止・結果・注文・設定・遊び方の小窓。 */
import { icon } from '../art/icons';
import type { IconName } from '../art/icons';
import { breadImage, chefImage } from '../art/portrait';
import { bombArt } from '../art/bombs';
import { guestImage } from '../art/guests';
import { medalImage } from '../art/medals';
import { stampImage } from '../art/stamps';
import { toDataUrl } from '../art/svg';
import type { DateKey } from '../core/calendar';
import type { SaveStore, Summary, ToggleKey } from '../core/storage';
import { BOMB_CHAIN, FEVER, MIN_CHAIN } from '../game/balance';
import { BREADS } from '../game/breads';
import type { BreadKind } from '../game/breads';
import type { Stats } from '../game/session';
import { VOICES } from '../game/voices';
import { rankOf, rankProgress, RANKS } from '../meta/ranks';
import { CARDS, doneLines, isComplete, isStamped } from '../meta/stamps';
import type { StampPicture } from '../meta/stamps';
import { formatScore, h } from './dom';
import { dialog, iconButton, meter, picture, textButton } from './parts';
import type { ScreenActions } from './parts';

/** 一時停止の小窓。 */
export function pauseDialog(settings: HTMLElement, actions: { readonly resume: () => void; readonly retry: () => void; readonly leave: () => void }): HTMLElement {
  return dialog('pause-panel', 'ひとやすみ',
    settings,
    h('div', { class: 'panel-buttons' },
      textButton('play', 'つづける', 'pink', actions.resume),
      textButton('retry', 'はじめから', 'yellow', actions.retry),
      textButton('home', 'やめる', 'blue', actions.leave)));
}

/** 結果の小窓に渡す情報。 */
export interface ResultInfo {
  readonly lead: BreadKind;
  readonly score: number;
  readonly best: number;
  readonly coins: number;
  readonly stats: Stats;
  readonly summary: Summary;
}

/** 結果の小窓から呼び出す操作。 */
export interface ResultActions {
  readonly retry: () => void;
  readonly leave: () => void;
  /** 結果を友だちに伝える。使えない端末では null。 */
  readonly share: (() => void) | null;
  /** 数えているコインやレベルが出たときの音。 */
  readonly onCoin: () => void;
  readonly onLevelUp: () => void;
}

/** 今回の得点の称号と、次の称号までの近さ。 */
function rankRow(score: number): HTMLElement {
  const rank = rankOf(score);
  const { next, rate, left } = rankProgress(score);
  return h('div', { class: 'result-rank' },
    picture(medalImage(rank), 'medal'),
    h('div', {}, h('b', {}, RANKS[rank]!.name), meter(rate), h('small', {}, next ? `つぎの ランクまで あと ${formatScore(left)}` : 'いちばん うえの ランクだよ！')),
    next && picture(medalImage(rank + 1), 'medal-next'));
}

/** 結果の小窓。 */
export function resultDialog({ lead, score, best, coins, stats, summary }: ResultInfo, actions: ResultActions): HTMLElement {
  const number = h('b', { class: 'result-score' }, '0');
  const badge = h('span', { class: 'badge' }, 'さいこう きろく！');
  const purse = h('span', { class: 'result-coins', html: icon('coin') });
  const coinText = h('b', {}, '+0');
  purse.append(coinText);
  const { levelUps, rankUp, orders, stamps } = summary;
  const ranks = rankRow(score);
  const news = [
    rankUp !== null && h('li', { class: 'rank-up' }, picture(medalImage(rankOf(score))), h('span', {}, 'ランクアップ！'), h('b', {}, `+${rankUp}`)),
    stamps.stamped.length > 0 && h('li', { class: 'stamp-news' }, picture(stampImage()), h('span', {}, stamps.complete ? 'カードが ぜんぶ そろった！' : `スタンプ ${stamps.stamped.length}こ${stamps.lines > 0 ? `・${stamps.lines}れつ そろった！` : ' ゲット！'}`), stamps.reward > 0 && h('b', {}, `+${stamps.reward}`)),
    levelUps.length > 0 && h('li', { class: 'level-ups' }, h('span', {}, 'レベルアップ！'), ...levelUps.map(({ kind, level }) => h('span', { class: 'level-up', label: `${BREADS[kind].name} レベル ${level}` }, picture(breadImage(kind, 'happy')), h('b', {}, String(level))))),
    ...orders.map((order) => h('li', {}, h('i', { html: icon('order') }), h('span', {}, `${order.text} できた！`), h('b', {}, `+${order.reward}`))),
  ].filter((item) => item !== false);
  const root = dialog('result-panel', VOICES[lead][summary.isBest ? 'best' : 'done'],
    // 知らせが多い日でも、下のボタンはいつも見えるように、ここだけをスクロールさせる
    h('div', { class: 'result-body' },
      h('div', {},
        h('div', { class: 'result-top' },
          picture(breadImage(lead, summary.isBest ? 'star' : 'happy'), 'result-face'),
          h('div', { class: 'result-lines' }, h('small', {}, 'スコア'), number, summary.isBest ? badge : h('small', { class: 'result-best' }, `ベスト ${formatScore(best)}`))),
        ranks),
      h('div', {},
        h('div', { class: 'result-stats' },
          h('span', {}, 'さいちょう', h('b', {}, `${stats.chain}`)),
          h('span', {}, 'コンボ', h('b', {}, `${stats.combo}`)),
          h('span', {}, 'おきゃくさん', h('b', {}, `${stats.guests}`)),
          purse),
        news.length > 0 && h('ul', { class: 'news' }, ...news))),
    h('div', { class: 'panel-buttons row' },
      textButton('home', 'タイトル', 'blue', actions.leave),
      actions.share && iconButton('share', 'ともだちに おしえる', 'green', actions.share),
      textButton('retry', 'もういちど', 'pink', actions.retry)));
  root.classList.add('is-fit');
  countUp(number, score, 900, (value) => formatScore(value), () => {
    badge.classList.add('is-on');
    ranks.classList.add('is-on');
    if (!root.isConnected) return;
    const total = coins + summary.reward;
    if (total > 0) actions.onCoin();
    countUp(coinText, total, 450, (value) => `+${formatScore(value)}`, () => {
      root.querySelector('.news')?.classList.add('is-on');
      if (root.isConnected && news.length > 0) actions.onLevelUp();
    });
  });
  return root;
}

/** 数字を 0 から増やして見せる。 */
function countUp(target: HTMLElement, value: number, duration: number, format: (value: number) => string, onEnd: () => void): void {
  const start = performance.now();
  const step = (now: number): void => {
    const t = Math.min(1, (now - start) / duration);
    target.textContent = format(value * (1 - (1 - t) ** 3));
    if (t < 1) requestAnimationFrame(step);
    else onEnd();
  };
  requestAnimationFrame(step);
}

/** きょうの ちゅうもん。 */
export function ordersDialog(save: SaveStore, today: DateKey, onClose: () => void): HTMLElement {
  const [, month, day] = today.split('-').map(Number);
  return dialog('orders-panel', 'ちゅうもん',
    h('p', { class: 'panel-note' }, `${month}がつ ${day}にちの ちゅうもんだよ`),
    h('ul', { class: 'orders' }, ...save.ordersOn(today).map(({ order, progress }) => {
      const done = progress >= order.goal;
      const reward = h('span', { class: 'order-reward', html: icon(done ? 'check' : 'coin') });
      if (!done) reward.append(h('b', {}, String(order.reward)));
      return h('li', { class: done ? 'is-done' : '' }, h('div', {}, h('b', {}, order.text), h('div', { class: 'order-line' }, meter(progress / order.goal), h('small', {}, done ? 'できた！' : `${formatScore(progress)}/${formatScore(order.goal)}`))), reward);
    })),
    h('div', { class: 'panel-buttons' }, textButton('check', 'とじる', 'pink', onClose)));
}

/** スタンプカードのます目の絵。 */
function stampPicture(name: StampPicture): HTMLElement {
  const sign = (icons: IconName): HTMLElement => h('i', { html: icon(icons) });
  switch (name) {
    case 'chain':
      return sign('link');
    case 'combo':
      return sign('bolt');
    case 'score':
      return sign('star');
    case 'skill':
      return sign('spark');
    case 'fever':
      return sign('flame');
    case 'basket':
      return sign('shake');
    case 'play':
    case 'coin':
      return sign(name);
    case 'bomb':
      return picture(toDataUrl(bombArt('corn'), 160));
    case 'guest':
      return picture(guestImage('risu', 'wait'));
    default:
      return picture(breadImage(name));
  }
}

/** スタンプカード。ます目を押すと、下に説明が出る。 */
export function stampsDialog(save: SaveStore, actions: Pick<ScreenActions, 'click'>, onClose: () => void): HTMLElement {
  const name = h('p', { class: 'panel-note stamp-name' });
  const grid = h('div', { class: 'stamp-grid' });
  const detail = h('div', { class: 'stamp-detail' });
  const prizes = h('p', { class: 'stamp-prizes' });
  const buttons = h('div', { class: 'panel-buttons row' });
  // 初めは、まだ押されていない最初のますを選んでおく
  let selected = Math.max(0, save.data.stamps.progress.findIndex((_, i) => !isStamped(save.data.stamps, i)));

  const show = (): void => {
    const { stamps } = save.data;
    const card = CARDS[stamps.card]!;
    const lines = doneLines(stamps).flat();
    name.replaceChildren(card.name, h('small', {}, `${stamps.card + 1}まいめ／${CARDS.length}まい`));
    grid.replaceChildren(...card.missions.map((mission, i) => {
      const done = isStamped(stamps, i);
      const cell = h('button', {
        class: `stamp-cell${done ? ' is-done' : ''}${lines.includes(i) ? ' is-line' : ''}${i === selected ? ' is-on' : ''}`, label: `${mission.text}${done ? ' できた' : ''}`,
        onClick: () => { actions.click(); selected = i; show(); },
      }, stampPicture(mission.picture), h('b', {}, mission.label));
      if (done) cell.append(picture(stampImage(), 'stamp-mark'));
      return cell;
    }));
    const { text, goal } = card.missions[selected]!;
    const progress = stamps.progress[selected]!;
    detail.replaceChildren(h('b', {}, text), h('div', { class: 'order-line' }, meter(progress / goal), h('small', {}, isStamped(stamps, selected) ? 'できた！' : `${formatScore(progress)}/${formatScore(goal)}`)));
    const prize = (label: string, coins: number): HTMLElement => h('span', {}, label, h('i', { html: icon('coin') }), h('b', {}, String(coins)));
    prizes.replaceChildren(prize('1れつ', card.line), prize('ぜんぶ', card.all));
    const canTurn = isComplete(stamps) && stamps.card + 1 < CARDS.length;
    buttons.replaceChildren(
      textButton('check', 'とじる', canTurn ? 'blue' : 'pink', onClose),
      ...(canTurn ? [textButton('next', 'つぎの カード', 'pink', () => { actions.click(); save.turnCard(); selected = 0; show(); })] : []));
  };
  show();
  return dialog('stamps-panel', 'スタンプ カード', name, grid, detail, prizes, buttons);
}

/** 入り切りの札。 */
const TOGGLES: readonly { readonly key: ToggleKey; readonly name: string }[] = [
  { key: 'music', name: 'おんがく' },
  { key: 'sound', name: 'こうかおん' },
  { key: 'vibration', name: 'しんどう' },
];

/**
 * 設定の小窓。
 * @param onReset 記録を消したあとに呼ぶ
 */
export function settingsDialog(save: SaveStore, actions: Pick<ScreenActions, 'toggle' | 'click' | 'canVibrate'>, onClose: () => void, onReset: () => void): HTMLElement {
  const row = ({ key, name }: (typeof TOGGLES)[number]): HTMLElement => {
    const knob = h('i', { class: 'switch' });
    const button = h('button', { class: 'setting' }, h('span', {}, name), knob);
    button.setAttribute('role', 'switch');
    const show = (on: boolean): void => {
      button.setAttribute('aria-checked', String(on));
      knob.classList.toggle('is-on', on);
    };
    button.addEventListener('click', () => {
      show(actions.toggle(key));
      actions.click();
    });
    show(save.data[key]);
    return button;
  };

  // 記録を消すのは取り返しがつかないので、もう一度たしかめる
  const eraser = h('div', { class: 'eraser' });
  const close = h('div', { class: 'panel-buttons' }, textButton('check', 'とじる', 'pink', () => { actions.click(); onClose(); }));
  const show = (question: boolean, ...children: HTMLElement[]): void => {
    // たしかめている間は、間違えて押さないように「とじる」を隠す
    close.hidden = question;
    eraser.replaceChildren(...children);
  };
  const ask = (): void => show(false, h('button', { class: 'quiet', onClick: () => { actions.click(); confirm(); } }, 'きろくを けして さいしょから'));
  const confirm = (): void => show(true,
    h('p', { class: 'panel-note' }, 'コインも パンも ぜんぶ きえるよ。ほんとうに けす？'),
    h('div', { class: 'panel-buttons row' },
      textButton('back', 'やめる', 'blue', () => { actions.click(); ask(); }),
      textButton('close', 'けす', 'pink', () => { actions.click(); save.reset(); onReset(); })));
  ask();
  return dialog('settings-panel', 'せってい', ...TOGGLES.filter(({ key }) => key !== 'vibration' || actions.canVibrate).map(row), close, eraser);
}

/** 遊び方の、1 ページ。 */
interface HelpPage {
  readonly title: string;
  readonly text: string;
  readonly image: () => HTMLElement;
}

/** 遊び方。 */
const HELP: readonly HelpPage[] = [
  {
    title: 'つなげる', text: `おなじ パンを ${MIN_CHAIN}つ いじょう なぞって ゆびを はなすと きえるよ。たくさん つなぐほど てんすうが アップ！`,
    image: () => h('div', { class: 'help-chain' }, ...(['tsuna', 'tsuna', 'tsuna', 'moka'] as const).map((kind, i) => picture(breadImage(kind, i < 3 ? 'happy' : 'idle'), i < 3 ? 'is-linked' : ''))),
  },
  {
    title: 'ボム', text: `${BOMB_CHAIN}つ いじょう つなぐと ボムが できるよ。タッチすると まわりの パンが まとめて きえる！`,
    image: () => h('div', { class: 'help-chain' }, ...(['corn', 'clock', 'star'] as const).map((kind) => picture(toDataUrl(bombArt(kind), 220)))),
  },
  {
    title: 'スキル', text: 'えらんだ パンを けすと ひだりの ボタンが たまるよ。ひかったら おして ひっさつスキル！',
    image: () => h('div', { class: 'help-chain' }, h('span', { class: 'skill is-ready', style: '--charge:360deg' }, h('i', { class: 'skill-ring' }), picture(breadImage('tsuna', 'happy'), 'skill-face'))),
  },
  {
    title: 'おきゃくさん', text: 'ほしい パンを ちゅうもんしに くるよ。その パンを けすと とどいて おれいが もらえる。まちきれないと かえっちゃうけど だいじょうぶ！',
    image: () => h('div', { class: 'help-chain help-guest' }, picture(guestImage('risu', 'glad')), picture(breadImage('piyo', 'happy')), picture(breadImage('piyo', 'happy'))),
  },
  {
    title: 'フィーバー', text: `どんどん けすと かごの ふちが ひかるよ。いっぱいに なると フィーバー！ てんすうが ${FEVER.rate}ばいに なる`,
    image: () => h('div', { class: 'help-chain' }, picture(chefImage('happy'))),
  },
];

/** 遊び方の小窓。 */
export function helpDialog(onTurn: () => void, onClose: () => void): HTMLElement {
  const body = h('div', { class: 'help-body' });
  const dots = h('div', { class: 'pager' });
  const buttons = h('div', { class: 'panel-buttons row' });
  let index = 0;
  const turn = (to: number): void => {
    onTurn();
    index = to;
    show();
  };
  const show = (): void => {
    const page = HELP[index]!;
    body.replaceChildren(page.image(), h('h3', {}, page.title), h('p', {}, page.text));
    dots.replaceChildren(...HELP.map((_, i) => h('i', { class: i === index ? 'is-on' : '' })));
    const isLast = index === HELP.length - 1;
    buttons.replaceChildren(
      index > 0 ? textButton('back', 'まえへ', 'blue', () => turn(index - 1)) : textButton('close', 'とじる', 'blue', onClose),
      isLast ? textButton('check', 'わかった！', 'pink', onClose) : textButton('next', 'つぎへ', 'pink', () => turn(index + 1)));
  };
  show();
  return dialog('help-panel', 'あそびかた', body, dots, buttons);
}
