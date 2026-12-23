/** 画面の流れ。題名 → ステージ選択 → 遊ぶ、を切り替える。 */
import { GameAudio } from '../audio/audio';
import * as sounds from '../audio/sounds';
import { dateKey } from '../core/calendar';
import { browserStorage, SaveStore } from '../core/storage';
import { clamp } from '../core/math';
import { findStage, STAGES, worldOf, WORLDS } from '../game/stages/index';
import type { StageDef, StageId, WorldId } from '../game/stages/types';
import { bakeMochi, bakeParticles, bakeStage, bakeTanuki, bakeWorld, isStale } from '../gfx/library';
import type { Renderer } from '../gfx/renderer';
import { TextureStore } from '../gfx/textures';
import { CAST, NEWCOMERS, TitleView } from '../gfx/titleView';
import { challengeOf, challengeStage } from '../rewards/daily';
import { dailyScreen, dailyWorld } from '../ui/daily';
import { h } from '../ui/dom';
import { dressScreen } from '../ui/dress';
import { homeScreenDialog } from '../ui/guide';
import { bookScreen, mapScreen, titleScreen } from '../ui/screens';
import { worldsScreen } from '../ui/worlds';
import type { ScreenActions } from '../ui/screens';
import { settingsDialog } from '../ui/settings';
import { canShare, share } from '../ui/share';
import { CHAPTERS, ENDING, OPENING, storyOverlay } from '../ui/story';
import { deviceTraits, FullScreen, isInsideApp, wideMeans } from './fullscreen';
import { offerSave } from './handoff';
import { Haptics } from './haptics';
import { Play } from './play';

/** 画面に映している物。 */
type Scene = { readonly kind: 'title'; readonly view: TitleView; readonly world: WorldId; readonly cast: boolean; readonly dressing: string } | { readonly kind: 'play'; readonly play: Play };

/** ゲーム全体。 */
export class App {
  private readonly storage = browserStorage();
  private readonly save = new SaveStore(this.storage);
  private readonly audio = new GameAudio(this.save.data);
  private readonly haptics = new Haptics(this.save.data);
  private readonly wide = new FullScreen(wideMeans(deviceTraits()), this.save, (active) => this.ui.classList.toggle('is-wide', active));
  private readonly store: TextureStore;
  private scene: Scene | null = null;
  private lastFrame = 0;
  /** 絵を用意している間に別の画面へ移ったら、古い方を捨てるための番号。 */
  private ticket = 0;
  /** もうお話を見せた世界。やりなおすたびに同じ話をしないようにする。 */
  private readonly told = new Set<WorldId>();

  private readonly actions: ScreenActions = {
    openTitle: () => void this.openTitle(),
    start: () => { this.wide.restore(); this.start(); },
    openMap: (world) => void this.openMap(world ?? worldOf(this.save.nextToPlay)),
    openWorlds: () => void this.openWorlds(),
    openBook: () => this.ui.replaceChildren(bookScreen(this.save, this.actions)),
    openDress: () => void this.openDress(),
    openDaily: () => void this.openDaily(),
    openSettings: () => this.openSettings(),
    playDaily: () => { this.wide.restore(); void this.startDaily(); },
    play: (id) => { this.wide.restore(); this.begin(id); },
    toggle: (key) => {
      const on = this.save.toggle(key);
      this.audio.refresh();
      return on;
    },
    click: () => this.audio.play(sounds.press),
    denied: () => this.audio.play(sounds.denied),
    canVibrate: this.haptics.supported,
    widen: this.wide.means === 'none' ? null : () => void this.widen(),
  };

  constructor(
    private readonly renderer: Renderer,
    private readonly canvas: HTMLCanvasElement,
    private readonly ui: HTMLElement,
  ) {
    const { width, height } = renderer.viewport;
    // いちばん大きく映したときに、ちょうどぼやけない細かさ
    this.store = new TextureStore(clamp((Math.max(width, height) / 20) * 1.35 * renderer.resolution, 100, 190));
    this.listen();
    requestAnimationFrame((now) => this.frame(now));
  }

  /** 題名の画面を開く。 */
  async openTitle(): Promise<void> {
    if (!(await this.showScenery(1, true))) return;
    this.audio.playSong('title');
    this.ui.replaceChildren(titleScreen(this.save, this.actions, this.save.data.stamps.includes(this.today)));
  }

  /** 遊ぶ人のいる所の、今日の日付。 */
  private get today(): string {
    return dateKey(new Date());
  }

  /** おめかしの画面を開く。 */
  async openDress(): Promise<void> {
    if (!(await this.showScenery(1, false))) return;
    this.audio.playSong('title');
    this.ui.replaceChildren(dressScreen(this.save, this.actions, () => this.audio.play(sounds.sparkle)));
  }

  /** 「きょうの おだい」の画面を開く。 */
  async openDaily(): Promise<void> {
    const { today } = this;
    if (!(await this.showScenery(dailyWorld(today), false))) return;
    this.audio.playSong('title');
    this.ui.replaceChildren(dailyScreen(this.save, this.actions, today));
  }

  /** 設定の小窓を、今の画面の上に出す。 */
  private openSettings(): void {
    this.ui.append(settingsDialog(this.save, this.actions, () => void this.openTitle(), () => {
      // 最初からなので、お話ももう一度見せる
      this.told.clear();
      void this.openTitle();
    }));
  }

  /** 画面を広げる・戻す。ボタンでは切り替えられない端末では、やり方を案内する。 */
  private async widen(): Promise<void> {
    if (this.wide.means === 'homeScreen') this.showHomeScreenGuide();
    else if (!(await this.wide.toggle())) this.toast('ごめんね、ここでは ひろげられないみたい');
  }

  /** 「ホーム画面に追加」の案内を、今の画面の上に出す。遊んでいる最中なら、止めておく。 */
  private showHomeScreenGuide(): void {
    if (this.ui.querySelector('.guide-panel')) return;
    if (this.scene?.kind === 'play') this.scene.play.pauseIfRunning();
    // 小窓どうしが重ならないように、下の小窓は閉じるまで隠しておく
    const below = [...this.ui.querySelectorAll<HTMLElement>('.overlay')];
    const show = (visible: boolean): void => below.forEach((overlay) => { overlay.hidden = !visible; });
    const offer = (): void => offerSave(this.storage);
    offer();
    this.save.onSave = offer;
    const guide = homeScreenDialog(isInsideApp(navigator), () => {
      this.actions.click();
      guide.remove();
      show(true);
    });
    show(false);
    this.ui.append(guide);
  }

  /** 「あそぶ」を押した。初めてなら、お話を見せてからそのまま最初のステージへ進む。 */
  private start(): void {
    if (this.save.data.storySeen || Object.keys(this.save.data.best).length > 0) {
      this.actions.openMap();
      return;
    }
    this.ui.append(storyOverlay(OPENING(), 'しゅっぱつ！', this.actions.click, () => {
      this.save.markStorySeen();
      this.actions.play('1-1');
    }));
  }

  /** ステージを始める。新しい世界に初めて入るときは、その前にお話を見せる。 */
  private begin(id: StageId): void {
    const world = worldOf(id);
    const chapter = CHAPTERS[world];
    const isEntrance = WORLDS[world - 1]?.stages[0]?.id === id;
    if (!chapter || !isEntrance || this.save.data.best[id] || this.told.has(world)) {
      void this.startStage(id);
      return;
    }
    this.told.add(world);
    const story = storyOverlay(chapter(), 'しゅっぱつ！', this.actions.click, () => void this.startStage(id));
    // クリアしてそのまま進むときは、結果の小窓と重ならないように入れ替える
    if (this.scene?.kind === 'play') this.ui.replaceChildren(story);
    else this.ui.append(story);
  }

  /** 最後のステージをクリアしたあとのお話。 */
  private async showEnding(): Promise<void> {
    await this.openTitle();
    this.ui.append(storyOverlay(ENDING(this.save.totalStars, STAGES.length * 3), 'おしまい', this.actions.click, () => this.actions.openTitle()));
  }

  /** ステージ選択を開く。 */
  async openMap(world: WorldId): Promise<void> {
    if (!(await this.showScenery(world, false))) return;
    this.audio.playSong('title');
    this.ui.replaceChildren(mapScreen(this.save, world, this.actions));
  }

  /** 世界の一覧を開く。背景は、今までいた世界のまま。 */
  async openWorlds(): Promise<void> {
    const world = this.scene?.kind === 'title' && !this.scene.cast ? this.scene.world : worldOf(this.save.nextToPlay);
    if (!(await this.showScenery(world, false))) return;
    this.audio.playSong('title');
    this.ui.replaceChildren(worldsScreen(this.save, world, this.actions));
  }

  /** ステージを始める。 */
  startStage(id: StageId): Promise<Play | null> {
    return this.play(findStage(id), null);
  }

  /** 「きょうの おだい」を始める。日付が変わったあとのやりなおしは、新しい日のおだいになる。 */
  startDaily(date = this.today): Promise<Play | null> {
    return this.play(challengeStage(challengeOf(date)), date);
  }

  private async play(stage: StageDef, daily: string | null): Promise<Play | null> {
    const { id } = stage;
    if (!(await this.prepare(() => bakeStage(this.store, stage, (kind) => this.save.outfitOf(kind))))) return null;
    this.closeScene();
    this.store.release((key) => isStale(key, worldOf(id), id));
    const play = new Play(stage, {
      renderer: this.renderer, store: this.store, audio: this.audio, haptics: this.haptics, save: this.save, surface: this.canvas, ui: this.ui, actions: this.actions,
      daily,
      finish: () => void this.showEnding(),
      onResume: () => this.wide.restore(),
      share: canShare() ? (text) => void this.share(text) : null,
    });
    this.scene = { kind: 'play', play };
    this.renderer.root.addChild(play.view.root);
    return play;
  }

  /** 結果を友だちに伝える。写し取っただけのときは、そのことを知らせる。 */
  private async share(text: string): Promise<void> {
    const outcome = await share(text, location.href.split(/[?#]/)[0]!);
    if (outcome === 'copied') this.toast('コピーしたよ。ともだちに おくってね');
    if (outcome === 'failed') this.toast('ごめんね、おくれなかったよ');
  }

  /** しばらくすると消える、短い知らせ。 */
  private toast(text: string): void {
    const element = h('div', { class: 'toast' }, text);
    this.ui.append(element);
    setTimeout(() => element.remove(), 2400);
  }

  /** 遊んでいる最中のステージ。開発中の確認に使う。 */
  get current(): Play | null {
    return this.scene?.kind === 'play' ? this.scene.play : null;
  }

  /** 題名かステージ選択の背景を映す。同じ背景なら、動きを止めずにそのまま使う。 */
  private async showScenery(world: WorldId, cast: boolean): Promise<boolean> {
    const met = this.save.metMochi;
    const friends = NEWCOMERS.filter((kind) => met.has(kind));
    // おめかしを替えたり仲間がふえたりしたら、並び直す
    const dressing = cast ? JSON.stringify([this.save.data.outfits, friends]) : '';
    if (this.scene?.kind === 'title' && this.scene.world === world && this.scene.cast === cast && this.scene.dressing === dressing) {
      this.ticket++;
      return true;
    }
    const ready = await this.prepare(() => Promise.all([
      bakeWorld(this.store, world), bakeParticles(this.store),
      ...(cast ? [...[...CAST, ...friends].map((kind) => bakeMochi(this.store, kind, this.save.outfitOf(kind))), bakeTanuki(this.store, 'mame')] : []),
    ]));
    if (!ready) return false;
    this.closeScene();
    this.store.release((key) => isStale(key, world, null));
    const view = new TitleView(this.store, world, cast, (kind) => this.save.outfitOf(kind), friends);
    this.scene = { kind: 'title', view, world, cast, dressing };
    this.renderer.root.addChild(view.root);
    return true;
  }

  /**
   * 絵を用意する。時間がかかるときだけ、読み込み中の表示を出す。
   * @returns 用意している間に別の画面へ移っていたら false
   */
  private async prepare(bake: () => Promise<unknown>): Promise<boolean> {
    const ticket = ++this.ticket;
    const notice = setTimeout(() => {
      if (ticket === this.ticket) this.ui.replaceChildren(h('div', { class: 'loading' }, h('i'), 'じゅんびちゅう…'));
    }, 160);
    await bake();
    clearTimeout(notice);
    return ticket === this.ticket;
  }

  private closeScene(): void {
    if (this.scene?.kind === 'play') this.scene.play.dispose();
    else this.scene?.view.destroy();
    this.scene = null;
  }

  private frame(now: number): void {
    requestAnimationFrame((next) => this.frame(next));
    const elapsed = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    const dt = Math.min(elapsed, 0.1);
    if (this.scene?.kind === 'play') this.scene.play.update(dt);
    else this.scene?.view.update(this.renderer.viewport, dt);
    this.renderer.render(elapsed);
  }

  private listen(): void {
    new ResizeObserver(([entry]) => {
      if (!entry) return;
      this.renderer.resize(entry.contentRect.width, entry.contentRect.height);
      if (this.scene?.kind === 'play') this.scene.play.resize();
    }).observe(this.canvas.parentElement!);

    // 音は、押したときだけでなく離したときにも有効にする。iPhone は離すまで許してくれないことがある
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(type, () => this.audio.unlock(), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      this.audio.setHidden(document.hidden);
      if (document.hidden && this.scene?.kind === 'play') this.scene.play.pauseIfRunning();
    });
    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      // ページの中を探すときの Ctrl + F などとは区別する
      if (event.code === 'KeyF' && !event.ctrlKey && !event.metaKey && !event.altKey) this.actions.widen?.();
      if (this.scene?.kind !== 'play') return;
      if (event.code === 'Escape' || event.code === 'KeyP') this.scene.play.pause();
      if (event.code === 'KeyR') this.scene.play.retry();
    });
    this.canvas.addEventListener('pointerdown', (event) => {
      if (this.scene?.kind === 'title' && this.scene.view.poke(event.clientX, event.clientY)) this.audio.play(sounds.squish);
    });
    // 長押しのメニューや、2 本指の拡大で操作が乱れないようにする
    document.addEventListener('contextmenu', (event) => event.preventDefault());
    document.addEventListener('gesturestart', (event) => event.preventDefault());
  }
}
