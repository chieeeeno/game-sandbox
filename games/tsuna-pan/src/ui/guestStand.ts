/** カウンターに来たお客さん。ほしいパンと数、待ってくれる時間を、ふきだしで見せる。 */
import { icon } from '../art/icons';
import { GUEST_MOODS, guestImage } from '../art/guests';
import type { GuestMood } from '../art/guests';
import { breadImage } from '../art/portrait';
import type { Vec } from '../core/math';
import { Timeline } from '../core/timeline';
import { GUEST } from '../game/balance';
import type { GameEvent } from '../game/events';
import { GUESTS } from '../game/guests';
import type { Visit } from '../game/guests';
import { FLIGHT_TIME } from '../gfx/flights';
import { formatScore, h } from './dom';
import { picture } from './parts';

/** お礼や、お別れの場面の長さ。 */
const FAREWELL = 1.35;

/** 待ちくたびれた顔になる、残り時間の割合。 */
const TIRED = 0.32;

/** お客さんの立つ場所。 */
export class GuestStand {
  readonly root = h('div', { class: 'guest' });
  private readonly faces: Partial<Record<GuestMood, HTMLImageElement>> = {};
  private readonly person = h('div', { class: 'guest-face' });
  private readonly want = h('div', { class: 'guest-want' });
  private readonly count = h('b');
  private readonly bar = h('i');
  private readonly word = h('p', { class: 'guest-word' });
  private readonly timeline = new Timeline();
  private visit: Visit | null = null;
  /** ふきだしに出している、あといくつか。飛んでいるパンが届くまでは減らさない。 */
  private rest = 0;
  private mood: GuestMood = 'wait';

  constructor() {
    this.root.append(this.person, h('div', { class: 'guest-bubble' }, this.want, h('div', { class: 'guest-bar' }, this.bar), this.word));
  }

  /** お客さんに関わることが起きた。 */
  handle(event: GameEvent): void {
    switch (event.type) {
      case 'guest':
        this.arrive(event.visit);
        break;
      case 'serve':
        this.timeline.add(FLIGHT_TIME, () => this.receive(event.count));
        break;
      case 'thanks':
        // 最後のパンが届いてから喜ぶ
        this.timeline.add(FLIGHT_TIME + 0.01, () => this.farewell('glad', GUESTS[event.guest].thanks, event));
        break;
      case 'goodbye':
        this.farewell('sad', 'またくるね');
        break;
      default:
        break;
    }
  }

  /** 1 コマ進める。 */
  update(dt: number): void {
    this.timeline.update(dt);
    if (!this.visit) return;
    const rate = Math.max(0, this.visit.left / GUEST.patience);
    this.bar.style.width = `${(rate * 100).toFixed(1)}%`;
    this.root.classList.toggle('is-tired', rate < TIRED);
    if (this.mood !== 'glad') this.wear(rate < TIRED ? 'sad' : 'wait');
  }

  /** パンが飛んでいく先。お客さんがいなければ null。 */
  get spot(): Vec | null {
    if (!this.root.classList.contains('is-on')) return null;
    const { left, top, width, height } = this.person.getBoundingClientRect();
    return { x: left + width / 2, y: top + height * 0.45 };
  }

  private arrive(visit: Visit): void {
    this.timeline.clear();
    this.visit = visit;
    this.rest = visit.goal;
    // 顔を変えるときにちらつかないように、3 枚とも重ねておき、1 枚だけ見せる
    this.person.replaceChildren(...GUEST_MOODS.map((mood) => (this.faces[mood] = picture(guestImage(visit.guest, mood)))));
    this.want.replaceChildren(picture(breadImage(visit.kind)), h('span', {}, '×'), this.count);
    this.count.textContent = String(visit.goal);
    this.mood = 'glad';
    this.wear('wait');
    this.root.className = 'guest is-on';
  }

  private receive(count: number): void {
    this.rest = Math.max(0, this.rest - count);
    this.count.textContent = String(this.rest);
    this.want.animate?.([{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 180, easing: 'ease-out' });
  }

  private farewell(mood: GuestMood, text: string, reward?: { readonly points: number; readonly coins: number }): void {
    this.visit = null;
    this.wear(mood);
    this.word.replaceChildren(h('span', {}, text));
    if (reward) {
      const purse = h('i', { html: icon('coin') });
      this.word.append(h('span', { class: 'guest-reward' }, h('b', {}, `+${formatScore(reward.points)}`), purse, h('b', {}, `+${reward.coins}`)));
    }
    this.root.classList.remove('is-tired');
    this.root.classList.add(`is-${mood}`);
    this.timeline.add(FAREWELL, () => this.root.classList.remove('is-on'));
  }

  private wear(mood: GuestMood): void {
    if (this.mood === mood) return;
    this.mood = mood;
    for (const [name, image] of Object.entries(this.faces)) image.classList.toggle('is-on', name === mood);
  }
}
