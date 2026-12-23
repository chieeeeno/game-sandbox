/** 画面の流れ。題名 → パン選び → 遊ぶ、を切り替える。 */
import { GameAudio } from '../audio/audio';
import * as sounds from '../audio/sounds';
import { dateKey, dayNumber } from '../core/calendar';
import type { DateKey } from '../core/calendar';
import { clamp } from '../core/math';
import { browserStorage, SaveStore } from '../core/storage';
import { BOOSTS } from '../game/boosts';
import type { BoostId } from '../game/boosts';
import type { BreadKind } from '../game/breads';
import { VOICES } from '../game/voices';
import { layoutOf } from '../gfx/layout';
import { LOOKS } from '../art/looks';
import { bakeBreads, bakePlay, bakeShop, isOldLook, isUnused } from '../gfx/library';
import type { Renderer } from '../gfx/renderer';
import { ShopView } from '../gfx/shopView';
import type { Stage } from '../gfx/shopView';
import { TextureStore } from '../gfx/textures';
import type { ThemeId } from '../meta/themes';
import { helpDialog, ordersDialog, settingsDialog, stampsDialog } from '../ui/dialogs';
import { h } from '../ui/dom';
import { homeScreenDialog } from '../ui/guide';
import { readInsets } from '../ui/insets';
import { applySize } from '../ui/sizing';
import { speech } from '../ui/parts';
import type { ScreenActions } from '../ui/parts';
import { bookScreen, prepScreen, themeScreen, titleScreen } from '../ui/screens';
import { canShare, share } from '../ui/share';
import { deviceTraits, FullScreen, isInsideApp, wideMeans } from './fullscreen';
import { offerSave } from './handoff';
import { Haptics } from './haptics';
import { Play } from './play';
import { companions } from './companions';

/** 画面に映している物。 */
type Scene = { readonly kind: 'shop'; readonly view: ShopView; readonly cast: readonly BreadKind[]; readonly theme: ThemeId } | { readonly kind: 'play'; readonly play: Play };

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
  /** 題名の画面で、それぞれのパンが何回つつかれたか。 */
  private readonly pokes = new Map<BreadKind, number>();

  private readonly actions: ScreenActions = {
    openTitle: () => void this.openTitle(),
    start: () => {
      this.wide.restore();
      // 初めての人は、パン選びを飛ばして、すぐに練習を始める
      if (this.save.data.taught) void this.openPrep();
      else void this.play([]);
    },
    openPrep: () => void this.openPrep(),
    openBook: () => void this.openBook(),
    openThemes: () => void this.openThemes(),
    openOrders: () => this.popUp((close) => ordersDialog(this.save, this.today, close)),
    openStamps: () => this.popUp((close) => stampsDialog(this.save, this.actions, close)),
    openSettings: () => this.popUp((close) => settingsDialog(this.save, this.actions, close, () => { close(); void this.openTitle(); })),
    openHelp: () => this.popUp((close) => helpDialog(() => this.actions.click(), close)),
    play: (boosts) => { this.wide.restore(); void this.play(boosts); },
    choose: (kind) => this.save.choose(kind),
    buy: (kind) => {
      const bought = this.save.buy(kind);
      if (bought) this.audio.play(sounds.levelUp);
      return bought;
    },
    decorate: (choice) => {
      if (this.save.decorate(choice, this.today)) void this.redecorate();
    },
    buyTheme: (id) => {
      const bought = this.save.buyTheme(id);
      if (bought) {
        this.audio.play(sounds.levelUp);
        void this.redecorate();
      }
      return bought;
    },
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

  constructor(private readonly renderer: Renderer, private readonly canvas: HTMLCanvasElement, private readonly ui: HTMLElement) {
    const { width, height } = renderer.viewport;
    // 向きを変えても、いちばん大きく映したときに、ちょうどぼやけない細かさ
    const scale = Math.max(layoutOf({ width, height }).scale, layoutOf({ width: height, height: width }).scale);
    this.store = new TextureStore(clamp(scale * 1.2 * renderer.resolution, 90, 200));
    applySize(renderer.viewport);
    this.listen();
    requestAnimationFrame((now) => this.frame(now));
  }

  /** 題名の画面を開く。 */
  async openTitle(): Promise<void> {
    if (!(await this.showShop(this.cast()))) return;
    this.audio.playSong('title');
    this.showTitle();
  }

  /** パンを選ぶ画面を開く。 */
  async openPrep(): Promise<void> {
    if (!(await this.showShop([]))) return;
    this.audio.playSong('title');
    this.ui.replaceChildren(prepScreen(this.save, this.actions));
  }

  /** パンずかんを開く。 */
  async openBook(): Promise<void> {
    if (!(await this.showShop([]))) return;
    this.audio.playSong('title');
    this.ui.replaceChildren(bookScreen(this.save, this.actions));
  }

  /** もようがえの画面を開く。 */
  async openThemes(): Promise<void> {
    if (!(await this.showShop([]))) return;
    this.audio.playSong('title');
    this.ui.replaceChildren(themeScreen(this.save, this.actions, this.today));
  }

  /** 遊び始める。 */
  async play(boosts: readonly BoostId[], seed = Math.floor(Math.random() * 1e9), lead: BreadKind = this.save.data.lead): Promise<Play | null> {
    const others = companions(lead, this.save.owned, seed);
    const { theme } = this;
    if (!(await this.prepare(() => bakePlay(this.store, [lead, ...others], lead, theme)))) return null;
    this.save.spend(boosts.reduce((sum, id) => sum + BOOSTS[id].price, 0));
    this.closeScene();
    this.store.release((key) => isUnused(key, [lead, ...others], [lead, ...this.cast()]) || isOldLook(key, theme));
    const play = new Play({ lead, others, seed }, {
      renderer: this.renderer, store: this.store, audio: this.audio, haptics: this.haptics, save: this.save, surface: this.canvas, ui: this.ui, actions: this.actions, boosts,
      insets: readInsets, today: this.today, theme,
      onResume: () => this.wide.restore(),
      share: canShare() ? (text) => void this.share(text) : null,
    });
    this.scene = { kind: 'play', play };
    this.renderer.root.addChild(play.view.root);
    return play;
  }

  /** 遊んでいる最中の回。開発中の確認に使う。 */
  get current(): Play | null {
    return this.scene?.kind === 'play' ? this.scene.play : null;
  }

  /** 遊ぶ人のいる所の、今日の日付。 */
  private get today(): DateKey {
    return dateKey(new Date());
  }

  /** 今日のお店の模様。 */
  private get theme(): ThemeId {
    return this.save.themeOn(this.today);
  }

  /** 小窓を、今の画面の上に出す。 */
  private popUp(make: (close: () => void) => HTMLElement): void {
    const dialog = make(() => {
      this.actions.click();
      dialog.remove();
      // 設定や注文を見たあとは、題名の印も新しくする
      if (this.scene?.kind === 'shop' && this.scene.cast.length > 0) this.showTitle();
    });
    this.ui.append(dialog);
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

  /** 題名の画面でパンをつつくと、はねて、ひとこと話す。 */
  private poke(view: ShopView, x: number, y: number): void {
    const hit = view.poke(x, y);
    if (!hit) return;
    this.audio.play(sounds.squish);
    const count = this.pokes.get(hit.kind) ?? 0;
    this.pokes.set(hit.kind, count + 1);
    this.ui.querySelector('.title-screen > .speech')?.remove();
    const bubble = speech(VOICES[hit.kind].poke[count % 2]!);
    this.ui.querySelector('.title-screen')?.append(bubble);
    // 端のパンでも、ふきだしが画面からはみ出さないようにする
    const half = bubble.offsetWidth / 2 + 8;
    const { width } = this.renderer.viewport;
    const left = clamp(hit.x, half, Math.max(half, width - half));
    bubble.style.left = `${left}px`;
    bubble.style.top = `${hit.y}px`;
    bubble.style.setProperty('--tail', `${hit.x - left}px`);
    setTimeout(() => bubble.remove(), 2000);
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

  /** 題名の画面の部品を並べる。 */
  private showTitle(): void {
    this.ui.replaceChildren(titleScreen(this.save, this.actions, this.today));
    if (this.scene?.kind === 'shop') this.scene.view.settle();
  }

  /** 題名に並ぶパン。まんなかが相棒で、その両どなりに、持っているパンが日替わりで並ぶ。 */
  private cast(): readonly BreadKind[] {
    const { lead } = this.save.data;
    const [a, b, c, d] = companions(lead, this.save.owned, dayNumber(this.today)) as [BreadKind, BreadKind, BreadKind, BreadKind];
    return [a, b, lead, c, d];
  }

  /** 題名の文字とボタンの間の、パンが並べる所。ほかの画面では null。 */
  private readonly stage = (): Stage | null => {
    const [above, below] = ['.title-tagline', '.title-menu'].map((name) => this.ui.querySelector(name)?.getBoundingClientRect());
    return above && below && below.top > above.bottom ? { top: above.bottom, bottom: below.top } : null;
  };

  /** お店の背景を映す。同じ背景なら、動きを止めずにそのまま使う。 */
  private async showShop(cast: readonly BreadKind[]): Promise<boolean> {
    const { theme } = this;
    if (this.scene?.kind === 'shop' && this.scene.cast.join() === cast.join() && this.scene.theme === theme) {
      this.ticket++;
      return true;
    }
    if (!(await this.prepare(() => Promise.all([bakeShop(this.store, theme), bakeBreads(this.store, [], cast)])))) return false;
    this.setShop(cast, theme);
    return true;
  }

  /** もようがえをした。上の画面はそのままで、うしろのお店だけを入れ替える。 */
  private async redecorate(): Promise<void> {
    const { theme } = this;
    await bakeShop(this.store, theme);
    // 用意している間に、別の画面へ移ったり、また選び直したりしたかもしれない
    if (this.scene?.kind === 'shop' && this.scene.theme !== theme && theme === this.theme) this.setShop(this.scene.cast, theme);
  }

  private setShop(cast: readonly BreadKind[], theme: ThemeId): void {
    this.closeScene();
    const view = new ShopView(this.store, cast, theme, this.stage);
    this.scene = { kind: 'shop', view, cast, theme };
    this.renderer.root.addChild(view.root);
    this.store.release((key) => isOldLook(key, theme));
    // 文字の下に敷く、うすい色も合わせる
    this.ui.style.setProperty('--haze', LOOKS[theme].haze);
  }

  /**
   * 絵を用意する。時間がかかるときだけ、読み込み中の表示を出す。
   * @returns 用意している間に別の画面へ移っていたら false
   */
  private async prepare(bake: () => Promise<unknown>): Promise<boolean> {
    const ticket = ++this.ticket;
    const notice = setTimeout(() => {
      if (ticket === this.ticket) this.ui.replaceChildren(h('div', { class: 'loading' }, h('i'), 'やいているよ…'));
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
      applySize(this.renderer.viewport);
      if (this.scene?.kind === 'play') this.scene.play.resize(this.renderer.viewport);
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
      if (this.scene?.kind === 'play' && (event.code === 'Escape' || event.code === 'KeyP')) this.scene.play.pause();
    });
    this.canvas.addEventListener('pointerdown', (event) => {
      if (this.scene?.kind === 'shop') this.poke(this.scene.view, event.clientX, event.clientY);
    });
    // 長押しのメニューや、2 本指の拡大で操作が乱れないようにする
    document.addEventListener('contextmenu', (event) => event.preventDefault());
    document.addEventListener('gesturestart', (event) => event.preventDefault());
  }
}
