/** 1 ステージを遊ぶ。進行・表示・操作・音をつなぐ。 */
import type { GameAudio } from '../audio/audio';
import * as sounds from '../audio/sounds';
import type { SongId } from '../audio/songs';
import type { DateKey } from '../core/calendar';
import type { SaveStore } from '../core/storage';
import { SPARE_BONUS, STEP } from '../game/balance';
import type { GameEvent } from '../game/events';
import { LATE_ABILITIES, MOCHI } from '../game/mochi';
import type { MochiKind } from '../game/mochi';
import type { Shot } from '../game/replay';
import { Session } from '../game/session';
import { pullFrom, pullPower } from '../game/sling';
import { nextStage, worldOf } from '../game/stages/index';
import type { StageDef, WorldId } from '../game/stages/types';
import { TANUKI } from '../game/tanuki';
import type { Renderer } from '../gfx/renderer';
import { StageView } from '../gfx/stageView';
import type { TextureStore } from '../gfx/textures';
import { newlyOwned } from '../rewards/outfits';
import { dailyResultDialog } from '../ui/daily';
import { pauseDialog, resultDialog } from '../ui/dialogs';
import { Hud } from '../ui/hud';
import { lookOf } from '../ui/look';
import { quickButtons } from '../ui/screens';
import type { ScreenActions } from '../ui/screens';
import { Controls } from './controls';
import type { Haptics } from './haptics';

/** 世界ごとの曲。 */
const WORLD_SONGS: Readonly<Record<WorldId, SongId>> = { 1: 'spring', 2: 'moon', 3: 'snow', 4: 'summer', 5: 'autumn', 6: 'bamboo', 7: 'ocean', 8: 'volcano', 9: 'heaven', 10: 'lunar' };

/** そのステージの曲。ボスのいるステージでは、対決の曲になる。 */
function songOf(stage: StageDef): SongId {
  const hasBoss = stage.layout.pieces.some((p) => p.type === 'tanuki' && TANUKI[p.kind].boss);
  return hasBoss ? 'boss' : WORLD_SONGS[worldOf(stage.id)];
}

/** 1 回の描画で進めてよい物理計算の回数。重い端末で処理が雪だるま式に増えないようにする。 */
const MAX_STEPS = 6;

/** とどめの瞬間に、時間がゆっくり流れる長さと、そのときの速さ。 */
const SLOW_MOTION = { seconds: 0.85, flow: 0.28 } as const;

/** 遊ぶのに必要な物。 */
export interface PlayContext {
  readonly renderer: Renderer;
  readonly store: TextureStore;
  readonly audio: GameAudio;
  readonly haptics: Haptics;
  readonly save: SaveStore;
  readonly surface: HTMLElement;
  readonly ui: HTMLElement;
  readonly actions: ScreenActions;
  /** 「きょうの おだい」として遊ぶときの日付。ふつうのステージなら null。 */
  readonly daily: DateKey | null;
  /** 最後のステージまでクリアして「おしまい」を押した。 */
  readonly finish: () => void;
  /** 一時停止をやめて、続きを遊ぶ。 */
  readonly onResume: () => void;
  /** 結果を友だちに伝える。使えない端末では null。 */
  readonly share: ((text: string) => void) | null;
}

/** 1 ステージを遊ぶ。 */
export class Play {
  readonly session: Session;
  readonly view: StageView;
  private readonly hud: Hud;
  private readonly controls: Controls;
  private readonly timers: number[] = [];
  private accumulator = 0;
  private dialog: HTMLElement | null = null;
  private ended = false;
  private bonus = 0;
  /** 0 より大きい間は、時間がゆっくり流れる。 */
  private slow = 0;
  /** 当たった瞬間に、ほんの一瞬だけ止める残り時間。 */
  private freeze = 0;
  private lastTick = 0;
  private fingerTime = 0;
  private hasLaunched = false;
  /** お手本が次に技を出す時刻。ゲームの中の時間で数える。 */
  private abilityCue: number | null = null;
  /** 使ったことのある技。慣れたら「おす！」の合図を出さない。 */
  private static readonly usedAbilities = new Map<MochiKind, number>();

  constructor(private readonly stage: StageDef, private readonly context: PlayContext) {
    const { renderer, store, audio, ui, surface, save, daily } = context;
    this.session = new Session(stage);
    this.view = new StageView(store, this.session, renderer.viewport, (kind) => save.outfitOf(kind));
    this.view.onBonus = () => {
      this.bonus += SPARE_BONUS;
      audio.bonus();
    };
    this.hud = new Hud(stage, () => this.pause(), lookOf(save), context.actions, daily !== null);
    ui.replaceChildren(this.hud.root);
    this.controls = new Controls(surface, {
      canAim: () => this.session.canAim && !this.dialog,
      onAimStart: () => this.view.skipIntro(),
      onAim: (pull) => this.aim(pull),
      onRelease: () => this.release(),
      onCancel: () => this.session.aim({ x: 0, y: 0 }),
      onTap: () => this.useAbility(),
    }, () => ({ viewport: renderer.viewport, scale: this.view.overviewScale }));
    audio.playSong(songOf(stage));
  }

  /** 1 コマ進める。 */
  update(dt: number): void {
    if (!this.dialog) this.controls.update(dt);
    const paused = this.dialog !== null && !this.ended;
    this.freeze = Math.max(0, this.freeze - dt);
    this.slow = Math.max(0, this.slow - dt);
    const flow = paused || this.freeze > 0 ? 0 : this.slow > 0 ? SLOW_MOTION.flow : 1;
    this.accumulator = Math.min(this.accumulator + dt * flow, STEP * MAX_STEPS);
    while (this.accumulator >= STEP) {
      this.accumulator -= STEP;
      if (this.abilityCue !== null && this.session.world.time > this.abilityCue - STEP / 2) {
        this.abilityCue = null;
        this.useAbility();
      }
      this.session.step();
      for (const event of this.session.drainEvents()) this.handle(event);
    }
    this.view.update(paused ? 0 : dt * (flow === 0 ? 0.15 : flow), this.accumulator / STEP, paused ? 0 : dt);
    this.hud.setScore(this.session.score + this.bonus);
    this.hud.update(dt);
    this.hud.setTapCue(this.shouldCueTap());
    this.updateFinger(dt);
  }

  /** 画面の大きさが変わった。 */
  resize(): void {
    this.view.resize(this.context.renderer.viewport);
  }

  /** 一時停止する。もう止まっていれば再開する。 */
  pause(): void {
    if (this.ended) return;
    if (this.dialog) {
      this.closeDialog();
      return;
    }
    const { audio, actions, save } = this.context;
    audio.play(sounds.press);
    this.controls.cancel();
    const [title, leaveLabel] = this.context.daily ? ['きょうの おだい', 'おだいに もどる'] : [`${this.stage.id} ${this.stage.name}`, 'ステージを えらぶ'];
    this.openDialog(pauseDialog(title, leaveLabel, quickButtons(save, actions), {
      resume: () => { actions.click(); this.context.onResume(); this.closeDialog(); },
      retry: () => { actions.click(); this.retry(); },
      leave: () => { actions.click(); this.leave(); },
    }));
  }

  /** 同じ内容で、最初からやりなおす。 */
  retry(): void {
    const { actions, daily } = this.context;
    if (daily) actions.playDaily();
    else actions.play(this.stage.id);
  }

  /** 遊ぶのをやめて、選ぶ画面へ戻る。 */
  private leave(): void {
    const { actions, daily } = this.context;
    if (daily) actions.openDaily();
    else actions.openMap(worldOf(this.stage.id));
  }

  /** 別のアプリへ移ったときなどに、止まっていなければ止める。 */
  pauseIfRunning(): void {
    if (!this.dialog) this.pause();
  }

  /** お手本どおりに飛ばす。開発中の確認に使う。 */
  autoplay(shots: readonly Shot[]): void {
    const next = [...shots];
    const tick = (): void => {
      const shot = next[0];
      if (!shot || this.ended) return;
      if (this.session.canAim) {
        next.shift();
        this.view.skipIntro();
        this.aim(pullFrom(shot.angle, shot.power));
        this.later(700, () => {
          const { time } = this.session.world;
          this.release();
          if (shot.ability !== null) this.abilityCue = time + Math.round(shot.ability / STEP) * STEP;
        });
      }
      this.later(300, tick);
    };
    this.later(2200, tick);
  }

  /** 片づける。 */
  dispose(): void {
    for (const timer of this.timers) clearTimeout(timer);
    this.controls.dispose();
    this.view.destroy();
  }

  private aim(pull: { x: number; y: number }): void {
    this.session.aim(pull);
    // 引くにつれて、きりきりと鳴る
    const tick = Math.round(pullPower(this.session.pull) * 9);
    if (tick !== this.lastTick) this.context.audio.play((s) => sounds.stretch(s, tick / 9));
    this.lastTick = tick;
  }

  private release(): void {
    this.lastTick = 0;
    if (!this.session.launch()) return;
    this.hasLaunched = true;
    this.hud.hideHint();
    this.hud.setFinger(null);
    for (const event of this.session.drainEvents()) this.handle(event);
  }

  private useAbility(): void {
    const mochi = this.session.world.mochis[0];
    if (this.dialog || !this.session.useAbility() || !mochi) return;
    Play.usedAbilities.set(mochi.type, (Play.usedAbilities.get(mochi.type) ?? 0) + 1);
    for (const event of this.session.drainEvents()) this.handle(event);
  }

  private shouldCueTap(): boolean {
    const mochi = this.session.world.mochis[0];
    if (!mochi || this.session.phase !== 'flying' || !mochi.hasAbility || !mochi.released) return false;
    const { ability } = MOCHI[mochi.type];
    // 当たったあとでも使える技は、当たったあとも合図を出しておく。ヤキは放っておいてもはじける
    const isLate = ability !== 'puff' && LATE_ABILITIES.includes(ability);
    return ability !== 'none' && mochi.sinceAbility === null && (mochi.sinceHit === null || isLate) && (Play.usedAbilities.get(mochi.type) ?? 0) < 2;
  }

  /** 最初のステージで、引っぱり方の手本を見せる。 */
  private updateFinger(dt: number): void {
    if (this.stage.id !== '1-1' || this.hasLaunched || this.dialog) return;
    this.fingerTime += dt;
    if (this.fingerTime < 1.7 || pullPower(this.session.pull) > 0.05) {
      this.hud.setFinger(null);
      return;
    }
    const cycle = ((this.fingerTime - 1.7) % 2) / 2;
    const t = Math.min(1, cycle / 0.6);
    const { x, y } = this.view.slingOnScreen;
    const reach = 92 * (1 - (1 - t) ** 2);
    this.hud.setFinger(cycle > 0.86 ? null : { x: x - 22 - reach, y: y - 6 + reach * 0.42 });
  }

  private handle(event: GameEvent): void {
    const { audio, haptics } = this.context;
    this.view.handle(event);
    audio.handle(event);
    haptics.handle(event);
    switch (event.type) {
      case 'gone':
        this.freeze = Math.max(this.freeze, 0.045);
        break;
      case 'chain':
        this.hud.showChain(event.count, event.points);
        break;
      case 'next':
        if (this.session.waiting.length === 1 && this.stage.mochi.length > 1) this.hud.showLastMochi(this.session.waiting[0]!);
        break;
      case 'victory':
        this.freeze = 0.09;
        this.slow = SLOW_MOTION.seconds;
        this.hud.showFinish();
        break;
      case 'cleared':
        this.finishCleared(event.spare);
        break;
      case 'failed':
        this.ended = true;
        audio.playSong('fail');
        this.later(500, () => this.showResult(false));
        break;
      default:
        break;
    }
  }

  private finishCleared(spare: number): void {
    this.ended = true;
    this.context.audio.playSong('clear');
    this.controls.cancel();
    // 結果を出す前に、残ったもちうさのボーナスを見せる
    this.later(1300 + spare * 420, () => this.showResult(true));
  }

  private showResult(cleared: boolean): void {
    const { result } = this.session;
    if (!result) return;
    const { audio, actions, save, finish, daily, share } = this.context;
    const look = lookOf(save);
    const before = save.progress;
    save.recordChain(this.session.bestChain);
    const buttons = {
      retry: () => { actions.click(); this.retry(); },
      leave: () => { actions.click(); this.leave(); },
      dress: () => { actions.click(); actions.openDress(); },
      onGift: () => audio.play(sounds.gift),
    };
    if (daily) {
      const stamped = cleared && save.stamp(daily);
      const gifts = newlyOwned(before, save.progress);
      this.openDialog(dailyResultDialog({ save, cleared, stamped, gifts, look, lead: this.stage.mochi[0]! }, { ...buttons, onStamp: () => audio.play(sounds.stamp) }));
      return;
    }
    const improved = cleared && save.record(this.stage.id, result);
    const gifts = newlyOwned(before, save.progress);
    const next = nextStage(this.stage.id);
    const stars = '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars);
    this.openDialog(resultDialog({ stage: this.stage, result, improved, hasNext: next !== null, remaining: this.session.world.tanukis.length, gifts, look }, {
      ...buttons,
      next: () => { actions.click(); if (next) actions.play(next.id); else finish(); },
      onStar: (index) => audio.play((synth) => sounds.star(synth, index)),
      share: share && (() => { actions.click(); share(`もちぽん！ ${this.stage.id}「${this.stage.name}」を ${stars} で クリア！ ${result.score.toLocaleString('en-US')}てん`); }),
    }));
  }

  private openDialog(dialog: HTMLElement): void {
    this.dialog = dialog;
    this.context.ui.append(dialog);
    // キーボードで遊んでいる人が、そのまま Enter や Space で進めるようにする。
    // 技を出そうとして押した Space で進んでしまわないように、少し間を置く
    this.later(600, () => {
      if (this.dialog === dialog) dialog.querySelector<HTMLButtonElement>('.pill.pink')?.focus({ preventScroll: true });
    });
  }

  private closeDialog(): void {
    this.dialog?.remove();
    this.dialog = null;
  }

  private later(ms: number, run: () => void): void {
    this.timers.push(window.setTimeout(run, ms));
  }
}
