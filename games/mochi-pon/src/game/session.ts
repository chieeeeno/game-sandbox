/**
 * 1 ステージの進行。
 *
 * 狙う → 飛ぶ → 落ち着くのを待つ、を繰り返し、クリアか失敗かを決める。
 * 画面や音のことは知らず、起きたことを drainEvents で渡すだけ。
 */
import type { Vec } from '../core/math';
import { PACE, STEP } from './balance';
import type { Mochi } from './entities';
import type { GameEvent } from './events';
import type { MochiKind } from './mochi';
import { chainBonus, summarize } from './scoring';
import type { StageResult } from './scoring';
import { canLaunch, constrainPull } from './sling';
import type { StageDef } from './stages/types';
import { GameWorld } from './world';

/** ステージの進み具合。 */
export type Phase =
  /** 狙いをつけている。 */
  | 'ready'
  /** もちうさが飛んでいる。 */
  | 'flying'
  /** 積み木が落ち着くのを待っている。 */
  | 'settling'
  /** クリアした。 */
  | 'cleared'
  /** もちうさを使い切った。 */
  | 'failed';

/** 1 ステージの進行。 */
export class Session {
  /** 物理の世界。 */
  readonly world: GameWorld;
  /** まだ飛ばしていないもちうさ。先頭がパチンコに乗っている。 */
  readonly waiting: MochiKind[];
  /** 今の引き。 */
  pull: Vec = { x: 0, y: 0 };

  private events: GameEvent[] = [];
  private currentPhase: Phase = 'ready';
  /** 今の段階に入ってからの時間。 */
  private phaseTime = 0;
  /** 最後のたぬきがいなくなってからの時間。 */
  private sinceVictory: number | null = null;
  private earned = 0;
  /** 今飛ばしたもちうさが倒したたぬきの数。 */
  private chain = 0;
  private longestChain = 0;

  constructor(readonly stage: StageDef) {
    this.waiting = [...stage.mochi];
    this.world = new GameWorld(stage.layout, (event) => this.record(event), stage.rule);
  }

  /** 進み具合。 */
  get phase(): Phase {
    return this.currentPhase;
  }

  /** これまでの得点。残ったもちうさのボーナスは含まない。 */
  get score(): number {
    return this.earned;
  }

  /** 1 匹のもちうさで倒したたぬきの、いちばん多い数。 */
  get bestChain(): number {
    return this.longestChain;
  }

  /** 結果。クリアか失敗が決まるまでは null。 */
  get result(): StageResult | null {
    if (this.currentPhase !== 'cleared' && this.currentPhase !== 'failed') return null;
    return summarize(this.currentPhase === 'cleared', this.earned, this.waiting.length, this.stage.stars);
  }

  /** 狙いをつけられるか。たぬきが全員いなくなったら、もう飛ばす必要はない。 */
  get canAim(): boolean {
    return this.currentPhase === 'ready' && this.sinceVictory === null;
  }

  /** 狙いを変える。 */
  aim(raw: Vec): void {
    if (this.canAim) this.pull = constrainPull(raw);
  }

  /**
   * 今の引きで飛ばす。
   * @returns 飛ばしたか。引きが弱すぎるときは飛ばさず、元に戻す
   */
  launch(): boolean {
    const { pull } = this;
    this.pull = { x: 0, y: 0 };
    if (!this.canAim || !canLaunch(pull)) return false;
    const kind = this.waiting.shift();
    if (!kind) return false;
    this.chain = 0;
    this.world.launch(kind, pull);
    this.enter('flying');
    return true;
  }

  /**
   * 飛んでいるもちうさの技を使う。
   * @returns 技が出たか
   */
  useAbility(): boolean {
    const mochi = this.world.mochis[0];
    return mochi !== undefined && this.currentPhase === 'flying' && this.world.useAbility(mochi);
  }

  /** 1 コマ進める。 */
  step(): void {
    this.world.step();
    this.phaseTime += STEP;
    if (this.currentPhase === 'cleared' || this.currentPhase === 'failed') return;

    if (this.currentPhase === 'flying') {
      for (const mochi of this.world.mochis) if (isSpent(mochi)) this.world.dismiss(mochi);
      if (this.world.mochis.length === 0) this.enter('settling');
    }
    if (this.world.tanukis.length === 0) this.celebrate();
    else if (this.currentPhase === 'settling') this.settle();
  }

  /** たまっている出来事を受け取る。受け取ったものは消える。 */
  drainEvents(): GameEvent[] {
    const events = this.events;
    this.events = [];
    return events;
  }

  /** 最後のたぬきがいなくなったら、少し余韻を置いてクリアにする。 */
  private celebrate(): void {
    if (this.sinceVictory === null) {
      this.sinceVictory = 0;
      this.pull = { x: 0, y: 0 };
      this.record({ type: 'victory' });
    }
    this.sinceVictory += STEP;
    if (this.sinceVictory < PACE.clearDelay) return;
    if (!this.world.isCalm() && this.sinceVictory < PACE.maxSettle) return;
    this.enter('cleared');
    this.record({ type: 'cleared', spare: this.waiting.length });
  }

  /** 落ち着いたら、次の番か失敗へ進む。 */
  private settle(): void {
    const isLast = this.waiting.length === 0;
    const limit = isLast ? PACE.maxFinalSettle : PACE.maxSettle;
    if (!this.world.isCalm() && this.phaseTime < limit) return;
    this.enter(isLast ? 'failed' : 'ready');
    this.record({ type: isLast ? 'failed' : 'next' });
  }

  private enter(phase: Phase): void {
    this.currentPhase = phase;
    this.phaseTime = 0;
  }

  private record(event: GameEvent): void {
    // クリアが決まったあとに崩れたぶんまで数えると、待つほど得になってしまう
    if ('points' in event && this.currentPhase !== 'cleared') this.earned += event.points;
    this.events.push(event);
    if (event.type === 'gone' && this.currentPhase !== 'cleared') this.countChain(event.tanuki.pose);
  }

  /** 同じもちうさで 2 ひき目を倒したところから「れんさ」になる。 */
  private countChain({ x, y }: Vec): void {
    this.chain++;
    this.longestChain = Math.max(this.longestChain, this.chain);
    if (this.chain > 1) this.record({ type: 'chain', count: this.chain, x, y, points: chainBonus(this.chain) });
  }
}

/** もう片づけてよいか。 */
function isSpent(mochi: Mochi): boolean {
  if (mochi.age > PACE.maxFlight) return true;
  if (mochi.sinceHit === null) return false;
  // ふくらんだり引きよせたりしている途中で消えると、不発に見えてしまう
  if (mochi.type === 'yaki' || (mochi.type === 'mitarashi' && mochi.sinceAbility !== null && !mochi.stomped)) return false;
  return mochi.sinceHit > PACE.restAfterHit || mochi.still > PACE.restWhenStill;
}
