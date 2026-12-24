/** 遊んでいる間の表示。得点・残り時間・スキル・コンボと、大きな合図。 */
import { icon } from '../art/icons';
import { breadImage } from '../art/portrait';
import { clamp, damp } from '../core/math';
import type { Vec } from '../core/math';
import { COMBO_TIME, PLAY_TIME } from '../game/balance';
import { BREADS } from '../game/breads';
import type { GameEvent } from '../game/events';
import type { Session } from '../game/session';
import { VOICES } from '../game/voices';
import type { Layout } from '../gfx/layout';
import { formatScore, h } from './dom';
import { GuestStand } from './guestStand';
import { Partner } from './partner';
import { iconButton, picture, wideButton } from './parts';
import type { ScreenActions } from './parts';

/** 画面のまんなかに出す合図の種類。 */
export type ShoutKind = 'ready' | 'start' | 'fever' | 'timeUp' | 'bonus' | 'shake' | 'rush';

/** しばらくすると消える部品。 */
interface Cue {
  readonly slot: string;
  readonly element: HTMLElement;
  left: number;
}

/** 遊んでいる間の表示。 */
export class Hud {
  readonly root: HTMLElement;
  /** お客さんの立つ場所。 */
  readonly guest = new GuestStand();
  /** スキルのボタンの中の、相棒。 */
  readonly partner: Partner;
  private readonly score = h('b', { class: 'score-value' }, '0');
  private readonly coins = h('b', {}, '0');
  private readonly seconds = h('b', {}, String(PLAY_TIME));
  private readonly clock: HTMLElement;
  private readonly skill: HTMLButtonElement;
  private readonly skillNote = h('span', { class: 'skill-note' });
  private readonly combo = h('div', { class: 'combo' });
  private readonly comboCount = h('b', {}, '0');
  private readonly comboBar = h('i');
  private readonly finger = h('div', { class: 'finger', html: icon('hand') });
  private cues: Cue[] = [];
  private shownScore = 0;
  private lastCombo = 0;
  private wasReady = false;
  private rush = false;

  constructor(private readonly session: Session, actions: Pick<ScreenActions, 'widen' | 'click'> & { readonly pause: () => void; readonly useSkill: () => void; readonly shake: () => void }) {
    const { lead } = session;
    const face = picture(breadImage(lead), 'loaf-eater');
    this.partner = new Partner(lead);
    this.clock = h('div', { class: 'clock' }, h('div', { class: 'clock-face' }, this.seconds), h('div', { class: 'loaf' }, h('i', { class: 'loaf-bread' }), face));
    this.skill = h('button', { class: 'skill', label: `スキル ${BREADS[lead].skill.name}`, onClick: actions.useSkill }, h('i', { class: 'skill-ring' }), this.partner.root, this.skillNote);
    this.combo.append(this.comboCount, h('span', {}, 'コンボ'), h('div', { class: 'combo-bar' }, this.comboBar));
    const chip = h('div', { class: 'chip', html: icon('coin') });
    chip.append(this.coins);
    this.root = h('div', { class: 'hud' },
      h('div', { class: 'hud-pause' }, iconButton('pause', 'いちじ ていし', 'pink', actions.pause)),
      h('div', { class: 'scoreboard' }, h('small', {}, 'スコア'), this.score),
      h('div', { class: 'hud-coins' }, chip),
      this.clock, this.combo, this.skill, this.guest.root,
      h('div', { class: 'hud-shake' }, iconButton('shake', 'かごを ゆする', 'yellow', actions.shake), h('span', {}, 'ゆする')),
      wideButton(actions), this.finger);
  }

  /** 画面の割りつけに合わせて並べ直す。 */
  arrange({ shape, frame, roof }: Layout): void {
    this.root.classList.toggle('is-tall', shape === 'tall');
    this.root.classList.toggle('is-side', shape === 'wide');
    for (const [name, value] of Object.entries({ left: frame.left, top: frame.top, width: frame.width, height: frame.height, roof })) this.root.style.setProperty(`--frame-${name}`, `${Math.round(value)}px`);
  }

  /** 起きたことを、表示に映す。 */
  handle(event: GameEvent): void {
    this.guest.handle(event);
    this.partner.handle(event);
  }

  /** ラストスパートの間、画面のふちを赤く光らせる。 */
  setRush(on: boolean): void {
    this.rush = on;
    this.root.classList.toggle('is-rush', on);
  }

  /** まんなかに、大きな合図を出す。 */
  shout(kind: ShoutKind, text: string, seconds: number): void {
    this.addCue('shout', seconds, h('div', { class: `shout is-${kind}` }, h('span', {}, text)));
  }

  /** 残り 5 秒からの、大きな数字。 */
  countdown(left: number): void {
    this.addCue('count', 0.9, h('div', { class: 'countdown' }, String(left)));
  }

  /** スキルの絵を、画面いっぱいに出す。 */
  cutIn(seconds: number): void {
    const { lead } = this.session;
    const { skill } = BREADS[lead];
    // 縦長の画面では、ことばの切れ目で折り返す。いちばん長いことばが収まる大きさにする
    const word = Math.max(...skill.name.split(' ').map((part) => [...part].length));
    this.addCue('cutIn', seconds, h('div', { class: 'cutin', style: `--time:${seconds}s;--word:${word}` }, h('div', { class: 'cutin-band' }, picture(breadImage(lead, 'kiri')), h('p', {}, h('small', {}, `「${VOICES[lead].skill}」`), h('b', {}, skill.name)))));
  }

  /** パンが話しかけてくる、手引き。 */
  tip(text: string, seconds: number): void {
    this.addCue('tip', seconds, h('div', { class: 'tip' }, picture(breadImage(this.session.lead, 'happy')), h('p', {}, text)));
  }

  /** 手引きを消す。 */
  clearTip(): void {
    for (const cue of this.cues) if (cue.slot === 'tip') cue.left = Math.min(cue.left, 0.2);
  }

  /** なぞり方の手本の指を出す位置。null で消す。 */
  setFinger(at: Vec | null): void {
    this.finger.classList.toggle('is-on', at !== null);
    if (at) this.finger.style.translate = `${at.x}px ${at.y}px`;
  }

  /** 1 コマ進める。 */
  update(dt: number): void {
    const { session } = this;
    for (const cue of this.cues) {
      cue.left -= dt;
      if (cue.left < 0.2) cue.element.classList.add('is-leaving');
      if (cue.left <= 0) cue.element.remove();
    }
    this.cues = this.cues.filter((cue) => cue.left > 0);

    if (this.shownScore !== session.score) {
      this.shownScore = Math.abs(session.score - this.shownScore) < 12 ? session.score : damp(this.shownScore, session.score, 14, dt);
      this.score.textContent = formatScore(this.shownScore);
    }
    this.coins.textContent = String(session.coins);
    this.updateClock();
    this.updateSkill();
    this.updateCombo();
    this.guest.update(dt);
    this.partner.update(dt, { rush: this.rush, fever: session.isFever, ready: session.isSkillReady });
  }

  private updateClock(): void {
    const { timeLeft, freezeLeft } = this.session;
    this.seconds.textContent = String(Math.ceil(timeLeft));
    this.clock.style.setProperty('--rest', String(clamp(timeLeft / PLAY_TIME, 0, 1)));
    this.clock.classList.toggle('is-frozen', freezeLeft > 0);
    this.clock.classList.toggle('is-low', timeLeft <= 10 && freezeLeft <= 0);
  }

  private updateSkill(): void {
    const { charge, need, isSkillReady, mixLeft } = this.session;
    this.skill.style.setProperty('--charge', `${Math.round((charge / need) * 360)}deg`);
    const note = mixLeft > 0 ? `${Math.ceil(mixLeft)}` : isSkillReady ? 'スキル！' : `あと ${need - charge}`;
    if (this.skillNote.textContent !== note) this.skillNote.textContent = note;
    if (isSkillReady === this.wasReady) return;
    this.wasReady = isSkillReady;
    this.skill.classList.toggle('is-ready', isSkillReady);
  }

  private updateCombo(): void {
    const { combo, comboLeft, isFever } = this.session;
    this.combo.classList.toggle('is-on', combo >= 2);
    this.comboBar.style.width = `${isFever ? 100 : clamp(comboLeft / COMBO_TIME, 0, 1) * 100}%`;
    if (combo === this.lastCombo) return;
    if (combo > this.lastCombo && combo >= 2) {
      // 増えるたびに、数字をはずませる
      this.comboCount.textContent = String(combo);
      this.comboCount.getAnimations?.().forEach((animation) => animation.cancel());
      this.comboCount.animate?.([{ transform: 'scale(1.55)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'cubic-bezier(.3,1.6,.6,1)' });
    }
    this.lastCombo = combo;
  }

  private addCue(slot: string, seconds: number, element: HTMLElement): void {
    this.cues.filter((cue) => cue.slot === slot).forEach((cue) => cue.element.remove());
    this.cues = [...this.cues.filter((cue) => cue.slot !== slot), { slot, element, left: seconds }];
    this.root.append(element);
  }
}
