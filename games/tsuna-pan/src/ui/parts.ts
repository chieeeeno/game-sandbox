/** どの画面でも使う、ボタンや札。 */
import { icon } from '../art/icons';
import type { IconName } from '../art/icons';
import type { SaveStore, ToggleKey } from '../core/storage';
import type { BoostId } from '../game/boosts';
import type { BreadKind } from '../game/breads';
import type { ThemeChoice, ThemeId } from '../meta/themes';
import { h } from './dom';

/** 画面から呼び出す操作。 */
export interface ScreenActions {
  readonly openTitle: () => void;
  /** 題名の「あそぶ」。初めてなら、すぐに練習を始める。 */
  readonly start: () => void;
  /** パンを選んで、遊ぶ準備をする画面。 */
  readonly openPrep: () => void;
  /** パンずかん。 */
  readonly openBook: () => void;
  /** おみせの もようがえ。 */
  readonly openThemes: () => void;
  /** きょうの ちゅうもん。 */
  readonly openOrders: () => void;
  /** スタンプカード。 */
  readonly openStamps: () => void;
  readonly openSettings: () => void;
  readonly openHelp: () => void;
  /** 遊び始める。 */
  readonly play: (boosts: readonly BoostId[]) => void;
  /** 自分のパンを選ぶ。 */
  readonly choose: (kind: BreadKind) => void;
  /** レシピを買う。 */
  readonly buy: (kind: BreadKind) => boolean;
  /** 模様を選ぶ。 */
  readonly decorate: (choice: ThemeChoice) => void;
  /** 模様を買って、すぐに使う。 */
  readonly buyTheme: (id: ThemeId) => boolean;
  readonly toggle: (key: ToggleKey) => boolean;
  /** 振動できる端末か。 */
  readonly canVibrate: boolean;
  /** 画面を広げる・戻す。広げる方法がない端末や、初めから広い端末では null。 */
  readonly widen: (() => void) | null;
  /** 押したときの音。 */
  readonly click: () => void;
  /** まだ選べないものを押したときの音。 */
  readonly denied: () => void;
}

/** 丸いアイコンのボタン。 */
export function iconButton(name: IconName, label: string, color: string, onClick: () => void): HTMLButtonElement {
  return h('button', { class: `round ${color}`, label, html: icon(name), onClick });
}

/** 文字のボタン。 */
export function textButton(name: IconName, text: string, color: string, onClick: () => void): HTMLButtonElement {
  const button = h('button', { class: `pill ${color}`, html: icon(name), onClick });
  button.append(h('span', {}, text));
  return button;
}

/** 絵を画面の部品にする。飾りなので、読み上げはしない。 */
export function picture(src: string, className = ''): HTMLImageElement {
  const image = h('img', className ? { class: className } : {});
  image.src = src;
  image.alt = '';
  image.draggable = false;
  return image;
}

/** コインの数。 */
export function coinChip(coins: number): HTMLElement {
  const chip = h('div', { class: 'chip', html: icon('coin') });
  chip.append(h('b', {}, coins.toLocaleString('en-US')));
  return chip;
}

/** 画面を広げるボタン。広げている間は、戻すボタンに変わる。どちらの絵を見せるかは style.css で決める。 */
export function wideButton({ widen, click }: Pick<ScreenActions, 'widen' | 'click'>): HTMLButtonElement | null {
  return widen && h('button', { class: 'round blue wide-button', label: 'がめんの ひろさを かえる', html: icon('expand') + icon('shrink'), onClick: () => { click(); widen(); } });
}

/** 音楽・効果音・振動・画面の広さの切り替えボタン。その端末でできないもののボタンは出さない。 */
export function quickButtons(save: SaveStore, actions: Pick<ScreenActions, 'toggle' | 'click' | 'canVibrate' | 'widen'>): HTMLElement {
  const make = (key: ToggleKey, on: IconName, off: IconName, label: string): HTMLButtonElement => {
    const button = iconButton(save.data[key] ? on : off, '', 'blue', () => {
      show(actions.toggle(key));
      actions.click();
    });
    const show = (enabled: boolean): void => {
      button.innerHTML = icon(enabled ? on : off);
      button.setAttribute('aria-label', `${label}を${enabled ? 'きる' : 'いれる'}`);
      button.classList.toggle('is-off', !enabled);
    };
    show(save.data[key]);
    return button;
  };
  return h('div', { class: 'quick-buttons' }, make('music', 'music', 'musicOff', 'おんがく'), make('sound', 'sound', 'soundOff', 'こうかおん'), actions.canVibrate && make('vibration', 'vibration', 'vibrationOff', 'しんどう'), wideButton(actions));
}

/** パンのせりふの、ふきだし。 */
export function speech(text: string): HTMLElement {
  return h('div', { class: 'speech' }, h('span', {}, text));
}

/** 小窓の枠。上にリボンの見出しがつく。 */
export function dialog(kind: string, title: string, ...children: (Node | false | null)[]): HTMLElement {
  // 文字数を渡しておき、長い見出しは字を小さくして、画面の幅に収める
  const panel = h('div', { class: `panel ${kind}` }, h('h2', { class: 'ribbon', style: `--chars:${[...title].length}` }, h('span', {}, title)), ...children);
  return h('div', { class: 'overlay' }, panel);
}

/** 進み具合の棒。rate は 0〜1。 */
export function meter(rate: number, className = ''): HTMLElement {
  return h('div', { class: `meter ${className}` }, h('i', { style: `width:${Math.round(Math.min(1, rate) * 100)}%` }));
}
