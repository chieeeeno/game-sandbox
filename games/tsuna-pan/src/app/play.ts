/** 1 回の遊び。進行・表示・操作・音をつなぐ。 */
import type { GameAudio } from '../audio/audio';
import * as sounds from '../audio/sounds';
import type { DateKey } from '../core/calendar';
import type { SaveStore } from '../core/storage';
import { CUT_IN, LAST_SPURT, STEP } from '../game/balance';
import { at } from '../game/board';
import type { Piece } from '../game/board';
import type { BoostId } from '../game/boosts';
import { BREADS } from '../game/breads';
import type { GameEvent } from '../game/events';
import { canLink, clusters, longestPath } from '../game/links';
import { Session } from '../game/session';
import type { SessionOptions } from '../game/session';
import { BoardView } from '../gfx/boardView';
import { layoutOf } from '../gfx/layout';
import type { Insets, Viewport } from '../gfx/layout';
import type { Renderer } from '../gfx/renderer';
import type { TextureStore } from '../gfx/textures';
import { pauseDialog, resultDialog } from '../ui/dialogs';
import { Hud } from '../ui/hud';
import { quickButtons } from '../ui/parts';
import type { ScreenActions } from '../ui/parts';
import type { ThemeId } from '../meta/themes';
import { Controls } from './controls';
import type { Haptics } from './haptics';

/** 1 回の描画で進めてよい物理計算の回数。重い端末で処理が雪だるま式に増えないようにする。 */
const MAX_STEPS = 6;

/** 手本に使う道の、パンどうしの近さ。となりにぴったりくっついているくらい。 */
const CLOSE = 1.25;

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
  readonly insets: () => Insets;
  readonly today: DateKey;
  readonly theme: ThemeId;
  readonly boosts: readonly BoostId[];
  /** 一時停止をやめて、続きを遊ぶ。 */
  readonly onResume: () => void;
  /** 結果を友だちに伝える。使えない端末では null。 */
  readonly share: ((text: string) => void) | null;
}

/** 1 回の遊び。 */
export class Play {
  readonly session: Session;
  readonly view: BoardView;
  private readonly hud: Hud;
  private readonly controls: Controls;
  private readonly timers: number[] = [];
  private accumulator = 0;
  private dialog: HTMLElement | null = null;
  private ended = false;
  /** 初めて遊ぶ人への手引き。 */
  private readonly isLesson: boolean;
  private lessonPath: readonly Piece[] = [];
  private lessonTime = 0;
  private readonly told = new Set<string>();
  private rush = false;

  constructor(options: Pick<SessionOptions, 'lead' | 'others' | 'seed'>, private readonly context: PlayContext) {
    const { renderer, store, audio, ui, surface, save, actions, insets, boosts } = context;
    this.isLesson = !save.data.taught;
    const { shape } = layoutOf(renderer.viewport, insets());
    this.session = new Session({ ...options, boosts, shape, levelOf: (kind) => save.levelOf(kind), practice: this.isLesson });
    this.view = new BoardView(store, this.session, renderer.viewport, insets(), context.theme);
    this.hud = new Hud(this.session, { widen: actions.widen, click: actions.click, pause: () => this.pause(), useSkill: () => this.useSkill(), shake: () => this.shake() });
    this.hud.arrange(this.view.layout);
    ui.replaceChildren(this.hud.root);
    this.hud.shout('ready', 'よーい…', 1.7);
    const active = (run: () => void) => (): void => { if (!this.dialog) run(); };
    this.controls = new Controls(surface, {
      press: (p) => { if (!this.dialog) this.session.press(p); },
      move: (p) => { if (!this.dialog) this.session.move(p); },
      release: active(() => this.session.release()),
      cancel: () => this.session.cancel(),
      skill: active(() => this.useSkill()),
      shake: active(() => this.shake()),
    }, (p) => this.view.toBoard(p));
    audio.stopSong();
  }

  /** 1 コマ進める。 */
  update(dt: number): void {
    const paused = this.dialog !== null && !this.ended;
    this.accumulator = Math.min(this.accumulator + (paused ? 0 : dt), STEP * MAX_STEPS);
    while (this.accumulator >= STEP) {
      this.accumulator -= STEP;
      this.session.step();
      for (const event of this.session.drain()) this.handle(event);
    }
    // 指の操作で起きたことは、次の計算を待たずに伝える
    for (const event of this.session.drain()) this.handle(event);
    this.watchRush();
    this.view.update(paused ? 0 : dt, this.accumulator / STEP);
    if (!paused) this.hud.update(dt);
    this.teach(paused ? 0 : dt);
  }

  /** 画面の大きさや向きが変わった。 */
  resize(viewport: Viewport): void {
    const before = this.view.layout.shape;
    this.view.resize(viewport, this.context.insets());
    const { layout } = this.view;
    if (layout.shape !== before) this.session.reshape(layout.shape);
    this.hud.arrange(layout);
    this.lessonPath = [];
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
    this.openDialog(pauseDialog(quickButtons(save, actions), {
      resume: () => { actions.click(); this.context.onResume(); this.closeDialog(); },
      retry: () => { actions.click(); this.retry(); },
      leave: () => { actions.click(); actions.openTitle(); },
    }));
  }

  /** 別のアプリへ移ったときなどに、止まっていなければ止める。 */
  pauseIfRunning(): void {
    if (!this.dialog) this.pause();
  }

  /** 同じパンで、最初からやりなおす。 */
  retry(): void {
    this.context.actions.play([]);
  }

  /** 片づける。 */
  dispose(): void {
    this.context.audio.setRush(false);
    for (const timer of this.timers) clearTimeout(timer);
    this.controls.dispose();
    this.view.destroy();
  }

  /** ラストスパートに入ったら、曲と画面で盛り上げる。時間が増えて抜けたら、元に戻す。 */
  private watchRush(): void {
    const { phase, timeLeft } = this.session;
    const rush = phase === 'playing' && timeLeft <= LAST_SPURT;
    if (rush === this.rush) return;
    this.rush = rush;
    this.hud.setRush(rush);
    this.context.audio.setRush(rush);
    if (rush && this.once('rush')) this.hud.shout('rush', 'ラスト 10びょう！', 1);
  }

  private useSkill(): void {
    if (!this.session.useSkill()) this.context.audio.play(sounds.denied);
  }

  private shake(): void {
    if (this.session.shake()) this.told.add('shake');
  }

  private handle(event: GameEvent): void {
    const { audio, haptics } = this.context;
    this.view.handle(event);
    this.hud.handle(event);
    audio.handle(event);
    haptics.handle(event);
    switch (event.type) {
      case 'start':
        this.hud.shout('start', 'スタート！', 0.9);
        audio.playSong('play');
        break;
      case 'cleared':
        if (this.isLesson && this.once('cleared')) {
          this.hud.setFinger(null);
          this.hud.tip('そのちょうし！ たくさん つなぐほど いいよ', 3);
        }
        break;
      case 'bomb':
        if (this.isLesson && this.once('bomb')) this.hud.tip('ボムは タッチで はじけるよ！', 3);
        break;
      case 'ready':
        if (this.isLesson && this.once('ready')) this.hud.tip('スキルが たまった！ ひだりの ボタンを おしてみて', 3.5);
        break;
      case 'mix':
        if (this.once('mix')) this.hud.tip('ちがう パンとも つながるよ！', 1.5);
        break;
      case 'guest':
        if (this.context.save.data.guests === 0 && this.once('guest')) this.hud.tip('おきゃくさんだ！ ほしい パンを けして とどけよう', 4);
        break;
      case 'serve': {
        const { spot } = this.hud.guest;
        if (spot) this.view.deliver(event.kind, event, spot);
        break;
      }
      case 'thanks': {
        const { spot } = this.hud.guest;
        if (spot) this.view.thank(spot);
        break;
      }
      case 'cutIn':
        this.hud.cutIn(CUT_IN);
        break;
      case 'fever':
        this.hud.shout('fever', 'フィーバー！', 1.2);
        break;
      case 'shake':
        if (event.auto) this.hud.shout('shake', 'つながらないから まぜるね！', 1.1);
        break;
      case 'tick':
        if (event.left <= 5) this.hud.countdown(event.left);
        break;
      case 'timeUp':
        this.controls.cancel();
        this.hud.shout('timeUp', 'チーン！', 1.3);
        if (this.session.board.pieces.some((p) => p.bomb) || this.session.isSkillReady) this.later(1400, () => this.hud.shout('bonus', 'ラストボーナス！', 1.1));
        break;
      case 'over':
        this.ended = true;
        this.later(350, () => this.showResult());
        break;
      default:
        break;
    }
  }

  private once(key: string): boolean {
    if (this.told.has(key)) return false;
    this.told.add(key);
    return true;
  }

  /** 初めて遊ぶ人に、なぞり方の手本を見せる。 */
  private teach(dt: number): void {
    if (!this.isLesson || this.told.has('cleared') || !this.session.canTouch) return;
    if (this.once('hello')) this.hud.tip('おなじ パンを 3つ いじょう なぞって つなげよう！', 60);
    if (this.session.chain.length > 0) {
      this.hud.setFinger(null);
      this.lessonTime = 0;
      this.lessonPath = [];
      return;
    }
    const { board } = this.session;
    // 覚えておくのは場所ではなくパン。山が少し崩れても、いつも今いる所をなぞる
    const isGood = this.lessonPath.length >= 3 && this.lessonPath.every((piece, i) => board.pieces.includes(piece) && (i === 0 || canLink(this.lessonPath[i - 1]!, piece)));
    if (!isGood) {
      this.lessonTime = 0;
      this.hud.setFinger(null);
      if (!board.isCalm) return;
      // 上の方は手引きのふきだしに隠れるので、下の方のパンで手本を見せる。
      // ぎりぎりの距離だと、少し揺れただけで道が切れて、指が急に飛んでしまう
      const low = board.pieces.filter((piece) => at(piece).y < board.shape.height * 0.62);
      const group = clusters(low, false, CLOSE).find((g) => g.length >= 3) ?? clusters(board.pieces, false, CLOSE)[0] ?? [];
      this.lessonPath = longestPath(group, false, 200, CLOSE).slice(0, 4);
      return;
    }
    this.lessonTime += dt;
    const cycle = (this.lessonTime % 2.2) / 2.2;
    const t = Math.min(1, cycle / 0.7) * (this.lessonPath.length - 1);
    const i = Math.min(this.lessonPath.length - 2, Math.floor(t));
    const [from, to] = [at(this.lessonPath[i]!), at(this.lessonPath[i + 1]!)];
    const p = this.view.toScreen({ x: from.x + (to.x - from.x) * (t - i), y: from.y + (to.y - from.y) * (t - i) });
    this.hud.setFinger(cycle > 0.88 ? null : { x: p.x - 20, y: p.y - 6 });
  }

  private showResult(): void {
    const { audio, actions, save, today, share } = this.context;
    const { score, coins, stats, lead } = this.session;
    const best = save.data.best.score;
    const summary = save.finish({ lead, score, coins, stats }, today);
    if (stats.chain > 0) save.markTaught();
    audio.playSong('result');
    this.openDialog(resultDialog({ lead, score, best, coins, stats, summary }, {
      retry: () => { actions.click(); this.retry(); },
      leave: () => { actions.click(); actions.openTitle(); },
      share: share && (() => { actions.click(); share(`つなパン！ ${BREADS[lead].name}と いっしょに ${score.toLocaleString('en-US')}てん！ さいちょう ${stats.chain}つなぎ`); }),
      onCoin: () => audio.play(sounds.coin),
      onLevelUp: () => audio.play(sounds.levelUp),
    }));
  }

  private openDialog(dialog: HTMLElement): void {
    this.dialog = dialog;
    this.context.ui.append(dialog);
    // キーボードで遊んでいる人が、そのまま Enter や Space で進めるようにする。
    // スキルを出そうとして押した Space で進んでしまわないように、少し間を置く
    this.later(700, () => {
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
