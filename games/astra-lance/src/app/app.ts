/** ゲーム全体の流れ。タイトルから出撃、結果、結末までの画面の移り変わりを受け持つ。 */
import type { GameAudio } from '../audio/audio';
import { InputManager } from '../core/input';
import { detectInitialTier, lowerTier, ResolutionController } from '../core/quality';
import type { QualityTier } from '../core/quality';
import type { SaveStore, StageId } from '../core/storage';
import { computeViewport } from '../core/viewport';
import type { Viewport } from '../core/viewport';
import { Graphics } from '../gfx/graphics';
import { TitleBackdrop } from '../gfx/scenes/titleBackdrop';
import { find, h } from '../ui/dom';
import { Hud } from '../ui/hud';
import { MenuNavigator } from '../ui/navigator';
import {
  briefingScreen,
  defeatScreen,
  endingScreen,
  helpScreen,
  pauseScreen,
  resultScreen,
  selectScreen,
  settingsScreen,
  titleScreen,
} from '../ui/screens';
import { TouchControls } from '../ui/touchControls';
import { StageSession } from './session';
import { STAGES } from './stages';

/** 現在の状態。 */
type Mode =
  /** タイトルなどの画面を見ている。 */
  | 'menu'
  /** ステージを読み込んでいる。 */
  | 'loading'
  /** 遊んでいる。 */
  | 'play'
  /** 一時停止している。 */
  | 'paused'
  /** 撃墜・結果・結末の画面を見ている。 */
  | 'report';

/**
 * 画面が 1 度描き直されるのを待つ。重い処理の前に、画面の変化を見せるために使う。
 * @returns 描き直された後に完了する約束
 */
function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    // 画面が隠れていると requestAnimationFrame が止まるので、時間でも進める
    const timer = window.setTimeout(resolve, 120);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        window.clearTimeout(timer);
        resolve();
      }),
    );
  });
}

/**
 * GPU の名前を調べる。
 * @returns 名前。分からなければ空文字。WebGL 2 が使えなければ null
 */
function detectGpu(): string | null {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return null;
  let name = String(gl.getParameter(gl.RENDERER) ?? '');
  // Chrome と Safari は本当の名前を隠しているので、専用の機能で調べる
  const info = /webkit/i.test(name) ? gl.getExtension('WEBGL_debug_renderer_info') : null;
  if (info) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return name;
}

/** ゲーム全体の流れ。 */
export class App {
  /** 描画。 */
  readonly gfx: Graphics;
  /** 入力。 */
  readonly input = new InputManager();
  /** 進行中のステージ。 */
  session: StageSession | null = null;
  /** 自動操縦など、開発用に操作を差し替える処理。 */
  pilot: ((dt: number, session: StageSession) => ReturnType<InputManager['update']>) | null = null;
  /** 現在の状態。 */
  private mode: Mode = 'menu';
  /** タイトルの背景。 */
  private backdrop: TitleBackdrop | null = null;
  /** 計器表示。 */
  private readonly hud: Hud;
  /** スマホ用の操作部品。 */
  private readonly controls: TouchControls;
  /** 画面の選択肢の移動。 */
  private readonly navigator: MenuNavigator;
  /** 画面を置く場所。 */
  private readonly screens: HTMLElement;
  /** 解像度の自動調整。 */
  private readonly resolution = new ResolutionController();
  /** 画面の大きさと向き。 */
  private view: Viewport;
  /** 端末に合わせて選んだ画質。 */
  private readonly autoTier: QualityTier;
  /** 指で操作しているか。 */
  private touching: boolean;
  /** 進行中のステージの番号。 */
  private stageId: StageId = 1;
  /** 直前のフレームの時刻（ミリ秒）。 */
  private last = 0;
  /** 戻るボタンを押したときの処理。 */
  private goBack: (() => void) | null = null;

  /**
   * @param root ゲーム全体を入れる要素
   * @param store 設定と進み具合
   * @param audio 音
   * @param gpu GPU の名前
   */
  constructor(
    private readonly root: HTMLElement,
    private readonly store: SaveStore,
    private readonly audio: GameAudio,
    gpu: string,
  ) {
    this.touching = window.matchMedia('(pointer: coarse)').matches;
    this.autoTier = detectInitialTier({ mobile: this.touching, cores: navigator.hardwareConcurrency ?? 0, gpu });
    this.view = computeViewport(window.innerWidth, window.innerHeight, this.touching);
    const canvas = find<HTMLCanvasElement>(root, '#view');
    this.gfx = new Graphics(canvas, this.chosenTier());
    this.screens = find(root, '#screens');
    this.hud = new Hud(find(root, '#hud'), find(root, '#banner'));
    this.controls = new TouchControls(find(root, '#touch'), this.input.touch, () => this.view);
    this.navigator = new MenuNavigator(this.screens);
    this.input.attach(canvas, () => this.view);
    this.bindEvents(canvas);
    this.layout();
    this.applySettings();
  }

  /** 設定された画質。自動のときは端末に合わせて選んだもの。 */
  private chosenTier(): QualityTier {
    const { quality } = this.store.data.settings;
    return quality === 'auto' ? this.autoTier : quality;
  }

  /**
   * ブラウザの出来事を受け取る。
   * @param canvas 描画先
   */
  private bindEvents(canvas: HTMLCanvasElement): void {
    window.addEventListener('resize', () => this.layout());
    window.addEventListener('orientationchange', () => this.layout());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pause();
        this.audio.suspend();
      } else {
        this.audio.resume();
        this.last = performance.now();
      }
    });
    window.addEventListener('blur', () => this.pause());
    // iPhone では、指を離したときの出来事でないと音を出す許可が下りない
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
      window.addEventListener(type, () => this.audio.unlock(), { capture: true });
    }
    window.addEventListener(
      'pointerdown',
      (event) => {
        const touch = event.pointerType === 'touch';
        if (touch === this.touching) return;
        this.touching = touch;
        this.layout();
      },
      { capture: true },
    );
    window.addEventListener('keydown', (event) => {
      if (this.mode === 'play') {
        if (event.code === 'Enter' || event.code === 'Space') this.session?.skip();
        return;
      }
      if (event.code === 'Escape' || (event.code === 'KeyP' && this.mode === 'paused')) {
        event.preventDefault();
        this.goBack?.();
      } else {
        this.navigator.handleKey(event);
      }
    });
    canvas.addEventListener('pointerdown', () => this.session?.skip());
    find(this.root, '#pause').addEventListener('click', () => this.pause());
    this.screens.addEventListener('click', (event) => {
      if (event.target instanceof HTMLButtonElement) this.audio.play(event.target.classList.contains('primary') ? 'confirm' : 'select', 0.5, 0, 1);
    });
    // 指で画面を拡大したり、長押しで選択されたりするのを防ぐ
    for (const type of ['gesturestart', 'selectstart', 'dblclick']) {
      this.root.addEventListener(type, (event) => event.preventDefault());
    }
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.mode = 'report';
      this.show(
        h(
          'div',
          { class: 'screen dim' },
          h('h2', {}, '描画が中断されました'),
          h('p', {}, '端末の負荷が高くなったため、画面の描画が止まりました。読み込み直すと再開できます。'),
          h('nav', { class: 'menu' }, h('button', { type: 'button', class: 'primary', onclick: () => window.location.reload() }, '読み込み直す')),
        ),
      );
    });
  }

  /** 画面の大きさと向きに合わせて並べ直す。 */
  private layout(): void {
    this.view = computeViewport(window.innerWidth, window.innerHeight, this.touching);
    const { root, view } = this;
    root.style.width = `${view.width}px`;
    root.style.height = `${view.height}px`;
    root.style.transform = view.rotated ? `translateX(${view.clientWidth}px) rotate(90deg)` : '';
    root.style.setProperty('--u', `${view.height / 100}px`);
    root.classList.toggle('rotated', view.rotated);
    root.classList.toggle('touch', this.touching);
    root.classList.toggle('compact', view.height < 480);
    this.gfx.resize(view, window.devicePixelRatio || 1);
    if (this.mode !== 'play' && this.mode !== 'menu') this.gfx.render();
  }

  /** 設定を各部に反映する。 */
  private applySettings(): void {
    const { settings } = this.store.data;
    this.input.invertY = settings.invertY;
    this.audio.setVolumes(settings.music, settings.effects);
    this.resolution.reset();
    this.gfx.setTier(this.chosenTier());
  }

  /**
   * 画面を切り替える。
   * @param screen 出す画面。null なら何も出さない
   * @param back 戻るボタンを押したときの処理
   */
  private show(screen: HTMLElement | null, back: (() => void) | null = null): void {
    this.goBack = back;
    this.screens.replaceChildren(...(screen ? [screen] : []));
    this.root.classList.toggle('playing', this.mode === 'play');
    if (screen && !this.touching) this.navigator.focusPrimary();
  }

  /** ゲームを始める。 */
  start(): void {
    this.openTitle();
    this.last = performance.now();
    const frame = (now: number): void => {
      requestAnimationFrame(frame);
      this.tick(now);
    };
    requestAnimationFrame(frame);
  }

  /**
   * 1 フレーム分進める。
   * @param now 現在の時刻（ミリ秒）
   */
  private tick(now: number): void {
    const elapsed = now - this.last;
    this.last = now;
    const dt = Math.min(0.1, elapsed / 1000);
    const pads = navigator.getGamepads?.() ?? [];
    if (this.mode === 'play' && this.session) {
      this.play(dt, pads);
      this.adjustResolution(elapsed);
    } else {
      if (this.navigator.poll(pads)) this.goBack?.();
      if (this.mode === 'menu' && this.backdrop) {
        this.backdrop.update(Math.min(dt, 0.05));
        this.gfx.render();
        this.adjustResolution(elapsed);
      }
    }
  }

  /**
   * 遊んでいる間の 1 フレームを進める。
   * @param dt 経過秒数
   * @param pads 接続中のゲームパッド
   */
  private play(dt: number, pads: readonly (Gamepad | null)[]): void {
    const session = this.session as StageSession;
    const manual = this.input.update(pads);
    const control = this.pilot ? this.pilot(dt, session) : manual;
    session.update(dt, control);
    this.hud.update(dt, session.hud, control.scheme);
    this.controls.setVisible(this.touching && session.hud.visible);
    this.controls.setMissiles(session.hud.locks, session.hud.missiles);
    this.root.classList.toggle('aiming', control.scheme === 'mouse' && session.hud.visible);
    this.gfx.render();
    if (manual.pause) this.pause();
    else if (session.awaitingRetry) this.openDefeat();
    else if (session.phase === 'finished') this.openResult();
  }

  /**
   * フレームの時間を見て、解像度と画質を調整する。
   * @param elapsed 直前のフレームにかかった時間（ミリ秒）
   */
  private adjustResolution(elapsed: number): void {
    const advice = this.resolution.push(elapsed);
    if (!advice) return;
    if (advice.kind === 'scale') {
      this.gfx.setScale(advice.scale);
      return;
    }
    const lower = this.store.data.settings.quality === 'auto' ? lowerTier(this.gfx.tier) : null;
    if (!lower) return;
    this.resolution.reset();
    this.gfx.setTier(lower);
  }

  /** タイトル画面を開く。 */
  private openTitle(): void {
    this.closeSession();
    this.mode = 'menu';
    this.backdrop ??= new TitleBackdrop(this.gfx);
    this.audio.playMusic('title', 1.2);
    void this.audio.prepareMusic(['title']);
    const { progress } = this.store.data;
    const back = (): void => this.openTitle();
    this.show(
      titleScreen(progress, {
        start: () => void this.launch(progress.completed ? 1 : progress.unlocked),
        select: () => this.show(selectScreen(this.summaries(), progress, (id) => void this.launch(id), back), back),
        help: () => this.show(helpScreen(back), back),
        settings: () => this.openSettings(back),
      }),
    );
  }

  /**
   * 設定画面を開く。
   * @param back 戻る処理
   */
  private openSettings(back: () => void): void {
    const changed = (): void => {
      this.store.save();
      this.applySettings();
    };
    this.show(settingsScreen(this.store.data.settings, changed, back), back);
  }

  /**
   * ステージの一覧を作る。
   * @returns 画面に出す情報
   */
  private summaries(): (typeof STAGES)[StageId]['data'][] {
    return ([1, 2, 3] as const).map((id) => STAGES[id].data);
  }

  /**
   * ステージを読み込んで、出撃できるようにする。
   * @param id ステージの番号
   */
  async launch(id: StageId): Promise<void> {
    this.closeSession();
    this.mode = 'loading';
    this.stageId = id;
    const stage = STAGES[id];
    const briefing = briefingScreen(stage.data);
    this.show(briefing.element);
    this.audio.playMusic(null, 0.8);
    briefing.progress(0.08);
    await nextPaint();
    this.backdrop?.dispose();
    this.backdrop = null;
    this.gfx.setTheme(stage.atmosphere.sky, stage.atmosphere.lighting);
    briefing.progress(0.4);
    await nextPaint();
    const session = new StageSession(stage, this.gfx, this.audio, this.store.data.settings);
    briefing.progress(0.62);
    await nextPaint();
    await session.prepare();
    briefing.progress(0.8);
    // 音楽の準備が遅い端末では、出来上がりを待たずに出撃できるようにする
    const { music, bossMusic, escape } = stage.data;
    const tracks = [music, bossMusic, ...(escape ? [escape.music] : []), 'ending'] as const;
    await Promise.race([this.audio.prepareMusic(tracks), new Promise((resolve) => setTimeout(resolve, 7000))]);
    this.session = session;
    briefing.ready(() => {
      this.enterFullscreen();
      this.beginPlay();
      session.start();
    });
    if (!this.touching) this.navigator.focusPrimary();
  }

  /** スマホでは、対応していれば全画面にして横向きに固定する。 */
  private enterFullscreen(): void {
    if (!this.touching || !document.fullscreenEnabled || document.fullscreenElement) return;
    document.documentElement
      .requestFullscreen({ navigationUI: 'hide' })
      .then(() => (screen.orientation as ScreenOrientation & { lock?: (type: string) => Promise<void> }).lock?.('landscape'))
      .catch(() => {
        // 使えない環境では、そのまま遊べるので何もしない
      });
  }

  /** 遊んでいる状態にする。 */
  private beginPlay(): void {
    this.mode = 'play';
    this.input.releaseAll();
    if (this.touching) this.input.prefer('touch');
    this.resolution.reset();
    this.gfx.setScale(1);
    this.show(null);
    this.last = performance.now();
  }

  /** 一時停止する。 */
  pause(): void {
    if (this.mode !== 'play' || !this.session || this.pilot) return;
    this.mode = 'paused';
    this.controls.setVisible(false);
    this.root.classList.remove('aiming');
    this.audio.setEngine(0, 1);
    this.openPause();
  }

  /** 一時停止の画面を開く。 */
  private openPause(): void {
    const back = (): void => this.openPause();
    const resume = (): void => this.beginPlay();
    this.show(
      pauseScreen({
        resume,
        retry: () => {
          this.session?.retry();
          this.beginPlay();
        },
        help: () => this.show(helpScreen(back), back),
        settings: () => this.openSettings(back),
        quit: () => this.openTitle(),
      }),
      resume,
    );
  }

  /** 撃墜されたときの画面を開く。 */
  private openDefeat(): void {
    this.mode = 'report';
    this.controls.setVisible(false);
    this.show(
      defeatScreen(
        () => {
          this.session?.retry();
          this.beginPlay();
        },
        () => this.openTitle(),
      ),
    );
  }

  /** 結果の画面を開く。 */
  private openResult(): void {
    const { session, stageId } = this;
    if (!session?.result) return;
    this.mode = 'report';
    this.controls.setVisible(false);
    const { result } = session;
    const record = this.store.recordClear(stageId, result.score, result.rank);
    this.show(
      resultScreen(
        STAGES[stageId].data,
        result,
        record,
        () => {
          if (stageId === 3) this.openEnding();
          else void this.launch((stageId + 1) as StageId);
        },
        () => void this.launch(stageId),
        () => this.openTitle(),
      ),
    );
  }

  /** 結末の画面を開く。 */
  private openEnding(): void {
    const { best } = this.store.data.progress;
    const total = ([1, 2, 3] as const).reduce((sum, id) => sum + (best[id]?.score ?? 0), 0);
    this.show(endingScreen(total, () => this.openTitle()));
  }

  /** 進行中のステージを片付ける。 */
  private closeSession(): void {
    this.controls.setVisible(false);
    this.root.classList.remove('aiming');
    this.session?.dispose();
    this.session = null;
    this.hud.reset();
  }
}

/**
 * ゲームを組み立てる。
 * @param root ゲーム全体を入れる要素
 * @param store 設定と進み具合
 * @param audio 音
 * @returns ゲーム。この端末で動かせないときは null
 */
export function createApp(root: HTMLElement, store: SaveStore, audio: GameAudio): App | null {
  const gpu = detectGpu();
  return gpu === null ? null : new App(root, store, audio, gpu);
}
