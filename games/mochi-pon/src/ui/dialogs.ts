/** 一時停止と結果の小窓。 */
import { icon } from '../art/icons';
import { mochiImage, tanukiImage } from '../art/portrait';
import type { MochiKind } from '../game/mochi';
import { pointsToNextStar } from '../game/scoring';
import type { StageResult } from '../game/scoring';
import type { StageDef } from '../game/stages/types';
import type { Outfit } from '../rewards/outfits';
import { formatScore, h } from './dom';
import { picture } from './look';
import type { Look } from './look';
import { iconButton, textButton } from './screens';

/** 小窓の枠。上にリボンの見出しがつく。 */
export function dialog(kind: string, title: string, ...children: (Node | false | null)[]): HTMLElement {
  const panel = h('div', { class: `panel ${kind}` }, h('h2', { class: 'ribbon' }, h('span', {}, title)), ...children);
  return h('div', { class: 'overlay' }, panel);
}

/** 新しくもらったおめかしの知らせ。押すと、すぐに着せに行ける。 */
export function giftCard(outfit: Outfit, model: MochiKind, onOpen: () => void): HTMLElement {
  return h('button', { class: 'gift', onClick: onOpen },
    picture(mochiImage(model, 'happy', outfit.id)),
    h('span', {}, h('small', {}, 'あたらしい おめかし！'), outfit.name),
    h('b', {}, 'きる'));
}

/** 一時停止の小窓。title は、今遊んでいるもの。 */
export function pauseDialog(title: string, leaveLabel: string, settings: HTMLElement, actions: { readonly resume: () => void; readonly retry: () => void; readonly leave: () => void }): HTMLElement {
  return dialog('pause-panel', 'ひとやすみ',
    h('p', { class: 'panel-note' }, title),
    settings,
    h('div', { class: 'panel-buttons' },
      textButton('play', 'つづける', 'pink', actions.resume),
      textButton('retry', 'やりなおす', 'yellow', actions.retry),
      textButton('list', leaveLabel, 'blue', actions.leave)));
}

/** 結果の小窓に渡す情報。 */
export interface ResultInfo {
  readonly stage: StageDef;
  readonly result: StageResult;
  /** 最高得点を更新したか。 */
  readonly improved: boolean;
  /** 次のステージがあるか。 */
  readonly hasNext: boolean;
  /** 残っているたぬきの数。 */
  readonly remaining: number;
  /** 新しくもらったおめかし。 */
  readonly gifts: readonly Outfit[];
  /** 今のおめかしをした、もちうさの絵。 */
  readonly look: Look;
}

/** 結果の小窓から呼び出す操作。 */
export interface ResultActions {
  readonly retry: () => void;
  readonly leave: () => void;
  readonly next: () => void;
  /** おめかしの画面へ。 */
  readonly dress: () => void;
  /** 結果を友だちに伝える。使えない端末では null。 */
  readonly share: (() => void) | null;
  /** ごほうびが出てきた。 */
  readonly onGift: () => void;
  /** index 番目の星が出た。 */
  readonly onStar: (index: number) => void;
}

/** 星が 1 つずつ出る間隔（ミリ秒）。 */
const STAR_INTERVAL = 420;

/** 結果の小窓。 */
export function resultDialog({ stage, result, improved, hasNext, remaining, gifts, look }: ResultInfo, actions: ResultActions): HTMLElement {
  if (!result.cleared) {
    const tanuki = stage.layout.pieces.find((p) => p.type === 'tanuki');
    return dialog('result-panel is-failed', 'ざんねん…', picture(tanukiImage(tanuki?.type === 'tanuki' ? tanuki.kind : 'mame', 'laugh'), 'result-face'),
      h('p', { class: 'panel-note' }, remaining === 1 ? 'おしい！ あと 1ぴき だったよ' : 'もういちど やってみよう！'),
      h('div', { class: 'panel-buttons row' }, textButton('list', 'えらぶ', 'blue', actions.leave), textButton('retry', 'もういちど', 'pink', actions.retry)));
  }

  const lead = stage.mochi[0]!;
  const stars = Array.from({ length: 3 }, () => h('span', { class: 'big-star', html: icon('starEmpty') }));
  const score = h('b', { class: 'result-score' }, '0');
  const badge = h('span', { class: 'badge' }, 'さいこう きろく！');
  const next = pointsToNextStar(result.score, stage.stars);
  const root = dialog('result-panel', 'クリア！',
    h('div', { class: 'big-stars' }, ...stars),
    h('div', { class: 'result-mid' }, picture(look(lead, 'happy'), 'result-face'), actions.share && iconButton('share', 'ともだちに おしえる', 'green', actions.share)),
    h('div', { class: 'result-lines' }, score, improved && badge, next && h('p', { class: 'next-star' }, `あと ${formatScore(next.points)}てんで ほし ${next.stars}つ！`)),
    ...gifts.map((outfit) => giftCard(outfit, lead, actions.dress)),
    h('div', { class: 'panel-buttons row' },
      textButton('list', 'えらぶ', 'blue', actions.leave),
      textButton('retry', 'もういちど', 'yellow', actions.retry),
      textButton('next', hasNext ? 'つぎへ' : 'おしまい', 'pink', actions.next)));

  for (let i = 0; i < result.stars; i++) {
    setTimeout(() => {
      if (!root.isConnected) return;
      stars[i]!.innerHTML = icon('star');
      stars[i]!.classList.add('is-on');
      actions.onStar(i);
    }, 350 + i * STAR_INTERVAL);
  }
  const settled = 350 + result.stars * STAR_INTERVAL;
  countUp(score, result.score, settled, () => badge.classList.add('is-on'));
  if (gifts.length > 0) setTimeout(() => { if (root.isConnected) actions.onGift(); }, settled + 150);
  return root;
}

/** 数字を 0 から増やして見せる。 */
function countUp(target: HTMLElement, value: number, duration: number, onEnd: () => void): void {
  const start = performance.now();
  const step = (now: number): void => {
    const t = Math.min(1, (now - start) / duration);
    target.textContent = formatScore(value * (1 - (1 - t) ** 3));
    if (t < 1) requestAnimationFrame(step);
    else onEnd();
  };
  requestAnimationFrame(step);
}
