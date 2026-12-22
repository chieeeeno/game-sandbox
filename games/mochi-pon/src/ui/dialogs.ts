/** 一時停止と結果の小窓。 */
import { icon } from '../art/icons';
import { mochiImage, tanukiImage } from '../art/portrait';
import { pointsToNextStar } from '../game/scoring';
import type { StageResult } from '../game/scoring';
import type { StageDef } from '../game/stages/types';
import { formatScore, h } from './dom';
import { textButton } from './screens';

/** 小窓の枠。上にリボンの見出しがつく。 */
function dialog(kind: string, title: string, ...children: (Node | false | null)[]): HTMLElement {
  const panel = h('div', { class: `panel ${kind}` }, h('h2', { class: 'ribbon' }, h('span', {}, title)), ...children);
  return h('div', { class: 'overlay' }, panel);
}

/** 一時停止の小窓。 */
export function pauseDialog(stage: StageDef, sounds: HTMLElement, actions: { readonly resume: () => void; readonly retry: () => void; readonly map: () => void }): HTMLElement {
  return dialog('pause-panel', 'ひとやすみ',
    h('p', { class: 'panel-note' }, `${stage.id} ${stage.name}`),
    sounds,
    h('div', { class: 'panel-buttons' },
      textButton('play', 'つづける', 'pink', actions.resume),
      textButton('retry', 'やりなおす', 'yellow', actions.retry),
      textButton('list', 'ステージを えらぶ', 'blue', actions.map)));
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
}

/** 結果の小窓から呼び出す操作。 */
export interface ResultActions {
  readonly retry: () => void;
  readonly map: () => void;
  readonly next: () => void;
  /** index 番目の星が出た。 */
  readonly onStar: (index: number) => void;
}

/** 星が 1 つずつ出る間隔（ミリ秒）。 */
const STAR_INTERVAL = 420;

/** 結果の小窓。 */
export function resultDialog({ stage, result, improved, hasNext, remaining }: ResultInfo, actions: ResultActions): HTMLElement {
  const picture = h('img', { class: 'result-face' });
  picture.alt = '';
  if (!result.cleared) {
    const tanuki = stage.layout.pieces.find((p) => p.type === 'tanuki');
    picture.src = tanukiImage(tanuki?.type === 'tanuki' ? tanuki.kind : 'mame', 'laugh');
    return dialog('result-panel is-failed', 'ざんねん…', picture,
      h('p', { class: 'panel-note' }, remaining === 1 ? 'おしい！ あと 1ぴき だったよ' : 'もういちど やってみよう！'),
      h('div', { class: 'panel-buttons row' }, textButton('list', 'えらぶ', 'blue', actions.map), textButton('retry', 'もういちど', 'pink', actions.retry)));
  }

  picture.src = mochiImage(stage.mochi[0]!, 'happy');
  const stars = Array.from({ length: 3 }, () => h('span', { class: 'big-star', html: icon('starEmpty') }));
  const score = h('b', { class: 'result-score' }, '0');
  const badge = h('span', { class: 'badge' }, 'さいこう きろく！');
  const next = pointsToNextStar(result.score, stage.stars);
  const root = dialog('result-panel', 'クリア！',
    h('div', { class: 'big-stars' }, ...stars), picture,
    h('div', { class: 'result-lines' }, score, improved && badge, next && h('p', { class: 'next-star' }, `あと ${formatScore(next.points)}てんで ほし ${next.stars}つ！`)),
    h('div', { class: 'panel-buttons row' },
      textButton('list', 'えらぶ', 'blue', actions.map),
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
  countUp(score, result.score, 350 + result.stars * STAR_INTERVAL, () => badge.classList.add('is-on'));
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
