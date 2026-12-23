/** 遊んでいる間の表示。得点と星のゲージ、手引き、技の合図。 */
import { icon } from '../art/icons';
import { damp } from '../core/math';
import type { Vec } from '../core/math';
import { MOCHI } from '../game/mochi';
import type { MochiKind } from '../game/mochi';
import type { StageDef } from '../game/stages/types';
import { formatScore, h } from './dom';
import { picture } from './look';
import type { Look } from './look';
import { iconButton, wideButton } from './screens';
import type { ScreenActions } from './screens';

/** れんさをほめる言葉。2 れんさから順に並べ、それより続いたら最後のものを使う。 */
const PRAISE = ['いいね！', 'すごい！', 'さいこう！', 'もちぽん！'] as const;

/** しばらくすると消える合図。同じ場所の古い合図とは入れ替わる。 */
interface Cue {
  readonly slot: 'chain' | 'notice' | 'finish';
  readonly element: HTMLElement;
  left: number;
}

/** 遊んでいる間の表示。 */
export class Hud {
  readonly root: HTMLElement;
  private readonly scoreText = h('b', { class: 'score-value' }, '0');
  private readonly gauge = h('i', { class: 'gauge-fill' });
  private readonly marks: HTMLElement[];
  private readonly bubble = h('div', { class: 'hint' });
  private readonly tap = h('div', { class: 'tap-cue', html: icon('tap') });
  private readonly finger = h('div', { class: 'finger', html: icon('hand') });
  private cues: Cue[] = [];
  private shownScore = 0;
  private score = 0;

  /**
   * @param look 今のおめかしをした、もちうさの絵
   * @param actions 画面を広げるボタンの動き。横に持ったスマホで、まだ広げていないときだけボタンを見せる
   * @param daily 「きょうの おだい」か。星は数えないので、ゲージを出さない
   */
  constructor(private readonly stage: StageDef, onPause: () => void, private readonly look: Look, actions: Pick<ScreenActions, 'widen' | 'click'>, daily = false) {
    const [two, three] = stage.stars;
    this.marks = [two / three, 1].map((at) => h('span', { class: 'gauge-mark', style: `left:${at * 100}%`, html: icon('starEmpty') }));
    this.tap.append(h('span', {}, 'おす！'));
    this.root = h('div', { class: 'hud' },
      h('div', { class: 'hud-left' }, iconButton('pause', 'いちじ ていし', 'pink', onPause), h('div', { class: 'plate' }, h('b', {}, daily ? 'おだい' : stage.id), !daily && h('span', {}, stage.name))),
      h('div', { class: 'scoreboard' }, this.scoreText, !daily && h('div', { class: 'gauge' }, this.gauge, ...this.marks)),
      wideButton(actions), this.bubble, this.tap, this.finger);
    if (stage.hint) this.showHint(stage.hint);
  }

  /** 得点を変える。数字は追いかけるように増える。 */
  setScore(score: number): void {
    this.score = score;
  }

  /** 手引きのふきだしを出す。話すのは、このステージの主役のもちうさ。 */
  private showHint(text: string): void {
    const speaker = (Object.keys(MOCHI) as MochiKind[]).find((kind) => text.includes(MOCHI[kind].name)) ?? this.stage.mochi[0]!;
    this.bubble.replaceChildren(picture(this.look(speaker, 'happy')), h('p', {}, text));
    this.bubble.classList.add('is-on');
  }

  /** 手引きを消す。 */
  hideHint(): void {
    this.bubble.classList.remove('is-on');
  }

  /** 「3れんさ！」の合図。 */
  showChain(count: number, points: number): void {
    const praise = PRAISE[Math.min(count - 2, PRAISE.length - 1)]!;
    this.addCue('chain', 1.35, h('div', { class: `chain level-${Math.min(count, 5)}` },
      h('span', {}, h('b', {}, String(count)), 'れんさ！'), h('small', {}, `${praise} +${formatScore(points)}`)));
  }

  /** 最後の 1 ぴきになったことを、そのもちうさが知らせる。 */
  showLastMochi(kind: MochiKind): void {
    this.addCue('notice', 2.2, h('div', { class: 'hint is-on is-notice' }, picture(this.look(kind, 'power')), h('p', {}, 'さいごの 1ぴき！ まかせて！')));
  }

  /** 最後のたぬきを倒した瞬間の、集中線。 */
  showFinish(): void {
    this.addCue('finish', 1, h('div', { class: 'finish-lines' }));
  }

  private addCue(slot: Cue['slot'], seconds: number, element: HTMLElement): void {
    this.cues.filter((cue) => cue.slot === slot).forEach((cue) => cue.element.remove());
    this.cues = [...this.cues.filter((cue) => cue.slot !== slot), { slot, element, left: seconds }];
    this.root.append(element);
  }

  private updateCues(dt: number): void {
    for (const cue of this.cues) {
      cue.left -= dt;
      if (cue.left < 0.22) cue.element.classList.add('is-leaving');
      if (cue.left <= 0) cue.element.remove();
    }
    this.cues = this.cues.filter((cue) => cue.left > 0);
  }

  /** 「おす！」の合図を出すか。 */
  setTapCue(on: boolean): void {
    this.tap.classList.toggle('is-on', on);
  }

  /** 引っぱり方の手本の指を出す位置。null で消す。 */
  setFinger(at: Vec | null): void {
    this.finger.classList.toggle('is-on', at !== null);
    if (at) this.finger.style.translate = `${at.x}px ${at.y}px`;
  }

  /** 1 コマ進める。 */
  update(dt: number): void {
    this.updateCues(dt);
    if (this.shownScore === this.score) return;
    this.shownScore = Math.abs(this.score - this.shownScore) < 20 ? this.score : damp(this.shownScore, this.score, 9, dt);
    this.scoreText.textContent = formatScore(this.shownScore);
    const [two, three] = this.stage.stars;
    this.gauge.style.width = `${Math.min(1, this.shownScore / three) * 100}%`;
    [two, three].forEach((needed, i) => {
      const mark = this.marks[i]!;
      if (this.shownScore >= needed && !mark.classList.contains('is-on')) {
        mark.classList.add('is-on');
        mark.innerHTML = icon('star');
      }
    });
  }
}
