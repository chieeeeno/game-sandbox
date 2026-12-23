/** 1 回の遊び。時間・得点・コンボ・フィーバー・スキルを進める。描き方や音は知らない。 */
import { distance } from '../core/math';
import type { Vec } from '../core/math';
import { createRandom, pick } from '../core/random';
import type { Random } from '../core/random';
import { BLAST_RADIUS, BOMB_CHAIN, COMBO_TIME, CUT_IN, FEVER, GUEST, HINT_AFTER, LAST_SPURT, MIN_CHAIN, PIECES, PLAY_TIME, popDelay, READY_TIME, SHAKE, STEP } from './balance';
import { at, Board } from './board';
import type { BombKind, Piece, ShapeId } from './board';
import { BOOST_EFFECT } from './boosts';
import type { BoostId } from './boosts';
import { BREADS } from './breads';
import type { BreadKind } from './breads';
import type { GameEvent, Source } from './events';
import { goalAfter, GUEST_IDS, thanksAfter } from './guests';
import type { GuestId, Visit } from './guests';
import { canLink, clusters, longestPath, weigh } from './links';
import { basePoints, chainBonus, chainCoins, points, scoreCoins } from './scoring';
import { planSkill, skillBonus } from './skills';
import type { SkillPlan } from './skills';

/** 遊び方の設定。 */
export interface SessionOptions {
  /** 自分のパン。消すとスキルがたまる。 */
  readonly lead: BreadKind;
  /** 一緒に出てくるパン。 */
  readonly others: readonly BreadKind[];
  /** パンのレベル。 */
  readonly levelOf?: (kind: BreadKind) => number;
  readonly boosts?: readonly BoostId[];
  readonly shape?: ShapeId;
  readonly seed?: number;
  /** 初めて遊ぶ人のために、1 回消すまで時計を止めておく。 */
  readonly practice?: boolean;
}

/** 遊んだ記録。 */
export interface Stats {
  /** いちばん長いつなぎ。 */
  chain: number;
  /** いちばん続いたコンボ。 */
  combo: number;
  fevers: number;
  skills: number;
  bombs: number;
  /** 喜んでもらったお客さんの数。 */
  guests: number;
  /** 消したパンの数。 */
  readonly popped: Partial<Record<BreadKind, number>>;
}

/** 進み具合。 */
export type Phase =
  /** パンが落ちてきている。 */
  | 'ready'
  | 'playing'
  /** 時間切れのあと、残ったボムとスキルを使う。 */
  | 'bonus'
  | 'over';

/** これから起きること。 */
interface Plan {
  readonly at: number;
  readonly run: () => void;
}

/** 大きなパンは、ふつうのパン 3 つぶんの場所を取る。 */
const roomOf = (piece: Piece): number => (piece.big ? 3 : 1);

/** 1 回の遊び。 */
export class Session {
  readonly board: Board;
  /** 指でつないでいるパン。 */
  readonly chain: Piece[] = [];
  phase: Phase = 'ready';
  timeLeft = PLAY_TIME;
  score = 0;
  coins = 0;
  combo = 0;
  /** コンボが切れるまでの時間。 */
  comboLeft = 0;
  /** gauge はたまり具合（0〜1）、left はフィーバーの残り時間。 */
  readonly fever = { gauge: 0, left: 0 };
  /** スキルのために消した数。 */
  charge = 0;
  freezeLeft = 0;
  mixLeft = 0;
  /** スキルの絵が出ている残り時間。 */
  cutIn = 0;
  /** 次にかごをゆすれるまで。 */
  shakeRest = 0;
  /** 今来ているお客さん。 */
  visit: Visit | null = null;
  readonly stats: Stats = { chain: 0, combo: 0, fevers: 0, skills: 0, bombs: 0, guests: 0, popped: {} };
  /** 出てくるパン。 */
  readonly kinds: readonly BreadKind[];

  private readonly random: Random;
  /** お客さんのための乱数。パンの落ち方とは分けておく。 */
  private readonly fate: Random;
  private readonly plans: Plan[] = [];
  private events: GameEvent[] = [];
  private now = 0;
  private idle = 0;
  private practicing: boolean;
  /** 次のお客さんが来るまで。 */
  private guestIn: number = GUEST.first;
  private lastGuest: GuestId | null = null;
  private lastWish: BreadKind | null = null;
  private dragging = false;
  private readonly bombChain: number = BOMB_CHAIN;

  constructor(private readonly options: SessionOptions) {
    const { lead, others, boosts = [], shape = 'tall', seed = 1, practice = false } = options;
    this.random = createRandom(seed);
    this.fate = createRandom(seed * 31 + 7);
    this.board = new Board(shape, this.random);
    this.kinds = [lead, ...others.filter((kind) => kind !== lead)].slice(0, boosts.includes('four') ? 4 : 5);
    this.practicing = practice;
    if (boosts.includes('time')) this.timeLeft += BOOST_EFFECT.seconds;
    for (let i = 0; i < PIECES; i++) this.board.drop(pick(this.random, this.kinds));
    if (boosts.includes('bombs')) for (let i = 0; i < BOOST_EFFECT.bombs; i++) this.board.drop(null, { bomb: 'corn' });
  }

  get lead(): BreadKind {
    return this.options.lead;
  }

  /** スキルに必要な数。 */
  get need(): number {
    return BREADS[this.lead].skill.need;
  }

  get isSkillReady(): boolean {
    return this.charge >= this.need;
  }

  get isFever(): boolean {
    return this.fever.left > 0;
  }

  /** 今つないでいる数。大きなパンは、何こぶんかに数える。 */
  get linked(): number {
    return weigh(this.chain);
  }

  /** 指の操作を受け付けるか。 */
  get canTouch(): boolean {
    return this.phase === 'playing' && this.cutIn <= 0;
  }

  /** たまっている出来事を取り出す。 */
  drain(): GameEvent[] {
    const { events } = this;
    this.events = [];
    return events;
  }

  /** 1 コマ進める。 */
  step(): void {
    if (this.phase === 'over') return;
    if (this.cutIn > 0) {
      this.cutIn -= STEP;
      if (this.cutIn <= 0) this.runSkill();
      return;
    }
    this.now += STEP;
    for (const { piece, strength } of this.board.step()) this.emit({ type: 'land', strength, x: at(piece).x });
    this.runPlans();
    this.shakeRest = Math.max(0, this.shakeRest - STEP);
    if (this.phase !== 'bonus') this.refill();
    if (this.phase === 'ready' && this.now >= READY_TIME) {
      this.phase = 'playing';
      this.emit({ type: 'start' });
    } else if (this.phase === 'playing') this.tick();
  }

  // ---- 指の操作 ----

  /** 指を置いた。ボムなら、すぐにはじける。 */
  press(p: Vec): void {
    if (!this.canTouch) return;
    this.dragging = true;
    this.idle = 0;
    const piece = this.find(p, 0.16);
    if (!piece) return;
    if (piece.bomb) {
      this.dragging = false;
      this.blast(piece);
    } else this.link(piece);
  }

  /** 指を動かした。 */
  move(p: Vec): void {
    if (!this.canTouch || !this.dragging) return;
    this.idle = 0;
    const last = this.chain.at(-1);
    if (!last) {
      const piece = this.find(p, 0);
      if (piece?.kind) this.link(piece);
      return;
    }
    // 1 つ前に戻ったら、つなぎをほどく
    const previous = this.chain.at(-2);
    if (previous && distance(p, at(previous)) < previous.r * 0.92) {
      last.state = 'free';
      this.chain.pop();
      this.emit({ type: 'unlink', count: this.linked });
      return;
    }
    let best: Piece | null = null;
    let nearest = Infinity;
    for (const piece of this.board.pieces) {
      if (piece.state !== 'free') continue;
      const far = distance(p, at(piece)) - piece.r * 1.14;
      if (far > 0 || far >= nearest || !canLink(last, piece, this.mixLeft > 0)) continue;
      [best, nearest] = [piece, far];
    }
    if (best) this.link(best);
  }

  /** 指を離した。3 つ以上つながっていれば消える。 */
  release(): void {
    this.dragging = false;
    if (this.chain.length === 0) return;
    if (this.linked < MIN_CHAIN) {
      const wasTrying = this.chain.length > 1;
      this.cancel();
      if (wasTrying) this.emit({ type: 'refuse' });
      return;
    }
    this.clearChain();
  }

  /** つなぐのをやめる。 */
  cancel(): void {
    this.dragging = false;
    for (const piece of this.chain) piece.state = 'free';
    this.chain.length = 0;
  }

  /** スキルを使う。 */
  useSkill(): boolean {
    if (!this.canTouch || !this.isSkillReady) return false;
    this.startSkill();
    return true;
  }

  /** かごをゆする。 */
  shake(auto = false): boolean {
    if (!this.canTouch || this.shakeRest > 0) return false;
    this.cancel();
    this.board.shake();
    this.shakeRest = SHAKE.rest;
    this.idle = 0;
    this.emit({ type: 'shake', auto });
    return true;
  }

  /** 画面の向きに合わせて、かごの形を変える。 */
  reshape(shape: ShapeId): void {
    this.cancel();
    this.board.reshape(shape);
  }

  // ---- 時間の流れ ----

  private tick(): void {
    this.mixLeft = Math.max(0, this.mixLeft - STEP);
    if (this.isFever) {
      this.fever.left -= STEP;
      if (this.fever.left <= 0) {
        this.fever.left = 0;
        this.fever.gauge = 0;
        this.comboLeft = COMBO_TIME;
        this.emit({ type: 'feverEnd' });
      }
    } else {
      this.fever.gauge = Math.max(0, this.fever.gauge - FEVER.leak * STEP);
      // 指でつないでいる間は、コンボは切れない
      if (this.combo > 0 && this.chain.length === 0 && (this.comboLeft -= STEP) <= 0) this.combo = 0;
    }
    this.watchIdle();

    if (this.practicing) return;
    if (this.freezeLeft > 0) {
      this.freezeLeft = Math.max(0, this.freezeLeft - STEP);
      return;
    }
    this.watchGuest();
    const before = Math.ceil(this.timeLeft);
    this.timeLeft -= STEP;
    const after = Math.ceil(this.timeLeft);
    if (after < before && after <= LAST_SPURT && after > 0) this.emit({ type: 'tick', left: after });
    if (this.timeLeft <= 0) this.finishTime();
  }

  /** お客さんが来たり、待ちきれずに帰ったりする。 */
  private watchGuest(): void {
    const { visit } = this;
    if (visit) {
      visit.left -= STEP;
      if (visit.left > 0) return;
      this.visit = null;
      this.guestIn = GUEST.rest;
      this.emit({ type: 'goodbye', guest: visit.guest });
      return;
    }
    this.guestIn -= STEP;
    if (this.guestIn > 0 || this.timeLeft < GUEST.last) return;
    // 同じ人や同じ注文が続かないようにする
    const guest = pick(this.fate, GUEST_IDS.filter((id) => id !== this.lastGuest));
    const kind = pick(this.fate, this.kinds.filter((wish) => wish !== this.lastWish));
    this.visit = { guest, kind, goal: goalAfter(this.stats.guests), served: 0, left: GUEST.patience };
    [this.lastGuest, this.lastWish] = [guest, kind];
    this.emit({ type: 'guest', visit: this.visit });
  }

  /** 消えたパンがお客さんのほしい物なら、届ける。そろったら、お礼をもらう。 */
  private serve(piece: Piece, spot: Vec): void {
    const { visit } = this;
    if (!visit || piece.kind !== visit.kind) return;
    const count = weigh([piece]);
    visit.served = Math.min(visit.goal, visit.served + count);
    this.emit({ type: 'serve', kind: visit.kind, count, ...spot });
    if (visit.served < visit.goal) return;
    const { coins, points } = thanksAfter(this.stats.guests);
    const gift = pick(this.fate, ['clock', 'coin', 'star'] as const);
    this.visit = null;
    this.guestIn = GUEST.rest;
    this.stats.guests++;
    this.coins += coins;
    this.score += points;
    this.emit({ type: 'thanks', guest: visit.guest, coins, points, gift });
    // お礼のボムは、お客さんが喜んだあとに、上から落ちてくる
    this.later(0.7, () => {
      if (this.phase === 'playing') this.board.drop(null, { bomb: gift });
    });
  }

  /** 手が止まっていたら教える。つなげる所がなければ、かごをゆする。 */
  private watchIdle(): void {
    if (this.chain.length > 0) return;
    const before = this.idle;
    this.idle += STEP;
    const every = (seconds: number): boolean => Math.floor(before / seconds) < Math.floor(this.idle / seconds);
    if (!every(0.5) || !this.board.isCalm || this.plans.length > 0) return;
    const best = clusters(this.board.pieces, this.mixLeft > 0)[0] ?? [];
    if (weigh(best) < MIN_CHAIN) {
      if (!this.board.pieces.some((p) => p.bomb)) this.shake(true);
    } else if (this.idle >= HINT_AFTER && every(2.5)) {
      this.emit({ type: 'hint', pieces: longestPath(best, this.mixLeft > 0, 200).slice(0, 4) });
    }
  }

  private finishTime(): void {
    this.timeLeft = 0;
    // つなぎかけは、足りていれば消してあげる
    if (this.linked >= MIN_CHAIN) this.clearChain();
    this.cancel();
    this.phase = 'bonus';
    this.emit({ type: 'timeUp' });
    this.later(1.5, () => this.lastBonus());
  }

  /** 残ったボムとスキルを、順番に使う。 */
  private lastBonus(): void {
    const bomb = this.board.pieces.find((p) => p.bomb && p.state === 'free');
    if (bomb) {
      this.blast(bomb);
      this.later(0.34, () => this.lastBonus());
    } else if (this.isSkillReady) {
      this.startSkill();
      this.later(1.3, () => this.lastBonus());
    } else {
      this.later(0.9, () => {
        this.phase = 'over';
        this.coins += scoreCoins(this.score);
        this.emit({ type: 'over' });
      });
    }
  }

  private refill(): void {
    const room = this.board.pieces.reduce((sum, piece) => sum + roomOf(piece), 0);
    if (room < PIECES) this.board.drop(pick(this.random, this.kinds));
  }

  // ---- 消す ----

  private link(piece: Piece): void {
    piece.state = 'linked';
    this.chain.push(piece);
    this.emit({ type: 'link', count: this.linked, piece });
  }

  private clearChain(): void {
    const pieces = [...this.chain];
    this.chain.length = 0;
    const count = weigh(pieces);
    this.stats.chain = Math.max(this.stats.chain, count);
    const coins = chainCoins(count);
    this.coins += coins;
    this.practicing = false;
    this.popAll(pieces.map((piece, i) => ({ piece, delay: popDelay(i) })), 'chain', chainBonus(count), coins, (last) => {
      if (count >= this.bombChain && this.phase !== 'over') this.makeBomb(this.rollBomb(count), last);
    });
  }

  /** ボムをはじけさせる。近くのボムにも火がつく。 */
  private blast(bomb: Piece): void {
    if (!bomb.bomb || bomb.state === 'leaving') return;
    const kind = bomb.bomb;
    const center = at(bomb);
    bomb.state = 'leaving';
    this.board.remove(bomb);
    this.stats.bombs++;
    this.emit({ type: 'blast', id: bomb.id, bomb: kind, ...center, radius: BLAST_RADIUS });
    const near = this.board.pieces.filter((p) => p.state === 'free' && distance(at(p), center) <= BLAST_RADIUS);
    this.board.push(center, BLAST_RADIUS * 1.7, 8);
    this.popAll(near.filter((p) => p.kind).map((piece) => ({ piece, delay: distance(at(piece), center) * 0.03 })), 'bomb', 1.4, 0);
    for (const other of near) if (other.bomb) this.later(0.16, () => this.blast(other));
    if (kind === 'clock' && this.phase === 'playing') this.addTime(2, center);
    if (kind === 'coin') {
      this.coins += 15;
      this.emit({ type: 'coins', count: 15, ...center });
    }
    if (kind === 'star') this.addCharge(6);
  }

  /** まとめて消す。得点は、1 つ消えるごとに少しずつ入る。 */
  private popAll(targets: readonly { readonly piece: Piece; readonly delay: number }[], source: Source, bonus: number, coins: number, onEnd: (last: Vec) => void = () => undefined): void {
    if (targets.length === 0) return;
    const base = targets.reduce((sum, { piece }) => sum + this.pointsOf(piece), 0);
    const { isFever } = this;
    const total = points(base, bonus, this.combo, isFever);
    this.addCombo();
    const { combo } = this;
    const count = weigh(targets.map(({ piece }) => piece));
    let left = total;
    targets.forEach(({ piece }) => (piece.state = 'leaving'));
    targets.forEach(({ piece, delay }, index) => {
      const share = index === targets.length - 1 ? left : Math.floor((total * this.pointsOf(piece)) / base);
      left -= share;
      this.later(delay, () => {
        const spot = at(piece);
        this.score += share;
        this.pop(piece, index, source);
        if (index < targets.length - 1) return;
        this.emit({ type: 'cleared', count, points: total, coins, combo, ...spot, source, fever: isFever });
        onEnd(spot);
      });
    });
  }

  private pop(piece: Piece, index: number, source: Source): void {
    const kind = piece.kind!;
    const spot = at(piece);
    this.board.remove(piece);
    this.stats.popped[kind] = (this.stats.popped[kind] ?? 0) + 1;
    this.emit({ type: 'pop', piece: { id: piece.id, kind, r: piece.r, big: piece.big, ...spot }, index, source });
    this.serve(piece, spot);
    // スキルで消したぶんまで数えると、スキルが終わらなくなる
    if (kind === this.lead && source !== 'skill') this.addCharge(1);
    if (!this.isFever && this.phase === 'playing') {
      this.fever.gauge += weigh([piece]) / FEVER.need;
      if (this.fever.gauge >= 1) this.startFever();
    }
  }

  private pointsOf(piece: Piece): number {
    return basePoints(this.options.levelOf?.(piece.kind!) ?? 1) * weigh([piece]);
  }

  private addCombo(): void {
    this.combo++;
    this.comboLeft = COMBO_TIME;
    this.stats.combo = Math.max(this.stats.combo, this.combo);
  }

  private addCharge(count: number): void {
    const before = this.isSkillReady;
    this.charge = Math.min(this.need, this.charge + count);
    if (!before && this.isSkillReady) this.emit({ type: 'ready' });
  }

  private addTime(seconds: number, spot: Vec): void {
    this.timeLeft += seconds;
    this.emit({ type: 'extra', seconds, ...spot });
  }

  private startFever(): void {
    this.fever.gauge = 1;
    this.fever.left = FEVER.time;
    this.stats.fevers++;
    this.emit({ type: 'fever' });
    this.addTime(FEVER.extra, { x: 0, y: this.board.shape.height * 0.96 });
  }

  // ---- ボムとスキル ----

  /** 長くつなぐほど、特別なボムができやすい。 */
  private rollBomb(count: number): BombKind {
    const roll = this.random();
    const special = Math.min(0.75, 0.28 + (count - BOMB_CHAIN) * 0.09);
    if (roll >= special) return 'corn';
    return (['clock', 'coin', 'star'] as const)[Math.floor((roll / special) * 3)]!;
  }

  private makeBomb(bomb: BombKind, spot: Vec): void {
    this.board.place(bomb, spot);
    this.emit({ type: 'bomb', bomb, ...spot });
  }

  private startSkill(): void {
    this.cancel();
    this.charge = 0;
    this.stats.skills++;
    this.cutIn = CUT_IN;
    this.emit({ type: 'cutIn', lead: this.lead, skill: BREADS[this.lead].skill.id });
  }

  private runSkill(): void {
    this.cutIn = 0;
    this.idle = 0;
    const { id } = BREADS[this.lead].skill;
    const level = this.options.levelOf?.(this.lead) ?? 1;
    const plan = planSkill(id, level, this.board, this.lead, this.random);
    const targets = [...plan.pops, ...plan.converts, ...plan.bombs, ...plan.grows].map(({ piece }) => at(piece));
    this.emit({ type: 'skill', skill: id, lead: this.lead, path: plan.path, targets });
    this.popAll(plan.pops, 'skill', skillBonus(id, level), 0);
    this.applyPlan(plan);
  }

  private applyPlan({ converts, bombs, freeze, mix, grows }: SkillPlan): void {
    for (const { piece, delay } of converts) {
      this.later(delay, () => {
        if (piece.state !== 'free' || !piece.kind) return;
        piece.kind = this.lead;
        this.emit({ type: 'convert', piece });
      });
    }
    bombs.forEach(({ piece, delay }, i) => {
      this.later(delay, () => {
        if (piece.state !== 'free') return;
        piece.kind = null;
        piece.bomb = i === 0 ? 'star' : 'corn';
        this.emit({ type: 'bomb', bomb: piece.bomb, ...at(piece) });
      });
    });
    if (freeze > 0) {
      this.freezeLeft += freeze;
      this.emit({ type: 'freeze', seconds: freeze });
    }
    if (mix > 0) {
      this.mixLeft = mix;
      this.emit({ type: 'mix', seconds: mix });
    }
    for (const { piece, delay } of grows) {
      this.later(delay, () => {
        if (piece.state !== 'free' || !piece.kind) return;
        piece.kind = this.lead;
        this.emit({ type: 'grow', piece: this.board.grow(piece) });
      });
    }
  }

  // ---- 道具 ----

  /** 指の下にある物。slop は、少し外れても拾う幅。 */
  private find(p: Vec, slop: number): Piece | null {
    let best: Piece | null = null;
    let nearest = Infinity;
    for (const piece of this.board.pieces) {
      if (piece.state !== 'free') continue;
      const far = distance(p, at(piece)) - piece.r;
      if (far > slop || far >= nearest) continue;
      [best, nearest] = [piece, far];
    }
    return best;
  }

  private later(delay: number, run: () => void): void {
    this.plans.push({ at: this.now + delay, run });
  }

  private runPlans(): void {
    // 実行中に増えた予定も、時間が来ていれば続けて動かす
    for (;;) {
      let due = -1;
      this.plans.forEach((plan, i) => {
        if (plan.at <= this.now && (due < 0 || plan.at < this.plans[due]!.at)) due = i;
      });
      if (due < 0) return;
      this.plans.splice(due, 1)[0]!.run();
      if (this.cutIn > 0) return;
    }
  }

  private emit(event: GameEvent): void {
    this.events.push(event);
  }
}
