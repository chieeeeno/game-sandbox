/** 遊んでいる間の表示。得点と星のゲージ、手引き、技の合図。 */
import { icon } from '../art/icons';
import { mochiImage } from '../art/portrait';
import { damp } from '../core/math';
import type { Vec } from '../core/math';
import { MOCHI } from '../game/mochi';
import type { MochiKind } from '../game/mochi';
import type { StageDef } from '../game/stages/types';
import { formatScore, h } from './dom';
import { iconButton } from './screens';

/** 遊んでいる間の表示。 */
export class Hud {
  readonly root: HTMLElement;
  private readonly scoreText = h('b', { class: 'score-value' }, '0');
  private readonly gauge = h('i', { class: 'gauge-fill' });
  private readonly marks: HTMLElement[];
  private readonly bubble = h('div', { class: 'hint' });
  private readonly tap = h('div', { class: 'tap-cue', html: icon('tap') });
  private readonly finger = h('div', { class: 'finger', html: icon('hand') });
  private shownScore = 0;
  private score = 0;

  constructor(private readonly stage: StageDef, onPause: () => void) {
    const [two, three] = stage.stars;
    this.marks = [two / three, 1].map((at) => h('span', { class: 'gauge-mark', style: `left:${at * 100}%`, html: icon('starEmpty') }));
    this.tap.append(h('span', {}, 'おす！'));
    this.root = h('div', { class: 'hud' },
      h('div', { class: 'hud-left' }, iconButton('pause', 'いちじ ていし', 'pink', onPause), h('div', { class: 'plate' }, h('b', {}, stage.id), h('span', {}, stage.name))),
      h('div', { class: 'scoreboard' }, this.scoreText, h('div', { class: 'gauge' }, this.gauge, ...this.marks)),
      this.bubble, this.tap, this.finger);
    if (stage.hint) this.showHint(stage.hint);
  }

  /** 得点を変える。数字は追いかけるように増える。 */
  setScore(score: number): void {
    this.score = score;
  }

  /** 手引きのふきだしを出す。話すのは、このステージの主役のもちうさ。 */
  private showHint(text: string): void {
    const speaker = (Object.keys(MOCHI) as MochiKind[]).find((kind) => text.includes(MOCHI[kind].name)) ?? this.stage.mochi[0]!;
    const face = h('img', {});
    face.src = mochiImage(speaker, 'happy');
    face.alt = '';
    this.bubble.replaceChildren(face, h('p', {}, text));
    this.bubble.classList.add('is-on');
  }

  /** 手引きを消す。 */
  hideHint(): void {
    this.bubble.classList.remove('is-on');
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
