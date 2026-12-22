/** 1 つのステージを、出撃から帰還まで進める。 */
import { Vector3 } from 'three';
import type { PerspectiveCamera } from 'three';
import type { AudioOutput } from '../audio/output';
import { clamp, damp, easeInOutCubic, lerp } from '../core/math';
import { Rail, RailFrame } from '../core/rail';
import type { ControlFrame } from '../core/input';
import type { Settings } from '../core/storage';
import { DIFFICULTY_TUNING } from '../game/balance';
import type { Boss } from '../game/bosses/boss';
import { CameraRig } from '../game/camera';
import { Director } from '../game/director';
import type { StageEvent } from '../game/director';
import type { Effects } from '../game/effects';
import { ArenaFlight, RailFlight } from '../game/flight';
import type { FlightControl } from '../game/flight';
import { createHudModel } from '../game/hudModel';
import { Player } from '../game/player';
import { RadioQueue } from '../game/radio';
import { ScoreKeeper } from '../game/scoring';
import type { ScoreSnapshot, StageResult } from '../game/scoring';
import type { StageData } from '../game/stages/types';
import { PlayerWeapons } from '../game/weapons';
import type { WeaponControl } from '../game/weapons';
import { World } from '../game/world';
import { BattleEffects } from '../gfx/battleEffects';
import { disposeTree } from '../gfx/dispose';
import type { Graphics } from '../gfx/graphics';
import { PlayerView } from '../gfx/playerView';
import { projectToScreen, ReticleView } from '../gfx/reticle';
import type { Atmosphere, StageScene } from '../gfx/scenes/types';
import { GameViews } from '../gfx/views';
import { Wingmen } from '../gfx/wingmen';
import { WorldRenderer } from '../gfx/worldRenderer';
import { ShotSequence } from './cameraShots';
import type { CameraShot } from './cameraShots';

/** ステージの進み具合。 */
export type SessionPhase =
  /** 出撃の演出。 */
  | 'intro'
  /** レールに沿った道中。 */
  | 'rail'
  /** ボスの登場。 */
  | 'bossIntro'
  /** ボス戦。 */
  | 'boss'
  /** ボスが崩れていく演出。 */
  | 'bossDeath'
  /** 崩れる要塞からの脱出。 */
  | 'escape'
  /** 帰還の演出。 */
  | 'outro'
  /** 撃墜された。 */
  | 'dead'
  /** 終了。 */
  | 'finished';

/** 景色とボスを作るために渡すもの。 */
export interface StageContext {
  /** 描画。 */
  readonly gfx: Graphics;
  /** レール。 */
  readonly rail: Rail;
  /** 戦域の中心。 */
  readonly center: Vector3;
  /** 戦域の半径。 */
  readonly radius: number;
  /** 脱出するときのレール。脱出のないステージでは null。 */
  readonly escapeRail: Rail | null;
  /** 爆発などの演出。 */
  readonly effects: () => Effects;
}

/** ステージの内容と、その見た目の作り方。 */
export interface StagePackage {
  /** 内容。 */
  readonly data: StageData;
  /** 空・明かり・色調。 */
  readonly atmosphere: Atmosphere;
  /** 景色を作る。 */
  readonly createScene: (context: StageContext) => StageScene;
  /** ボスを作る。 */
  readonly createBoss: (context: StageContext) => Boss;
}

/** やり直しを始める場所。 */
interface Checkpoint {
  /** レール上の距離。 */
  readonly distance: number;
  /** どこから始めるか。 */
  readonly from: 'rail' | 'boss' | 'escape';
  /** その時点の得点。 */
  readonly score: ScoreSnapshot;
}

/** 操作していない状態。 */
const HANDS_OFF: FlightControl = { steerX: 0, steerY: 0, pointer: null, aimPoint: null };
/** 武器を使わない状態。 */
const HOLD_FIRE: WeaponControl = { fire: false, autoFire: false, missile: false, assistCone: 0 };

/** 1 つのステージの進行。 */
export class StageSession {
  /** 画面表示に渡す値。 */
  readonly hud = createHudModel();
  /** 進み具合。 */
  phase: SessionPhase = 'intro';
  /** ステージの結果。終わるまでは null。 */
  result: StageResult | null = null;
  /** 撃墜され、続けるかどうかの返事を待っているか。 */
  awaitingRetry = false;
  /** 自機。 */
  readonly player = new Player();
  /** 戦場。 */
  readonly world: World;
  /** レール上の操縦。脱出が始まると、脱出用のものに替わる。 */
  railFlight: RailFlight;
  /** ボス戦の操縦。 */
  readonly arenaFlight: ArenaFlight;
  /** 現在のボス。 */
  boss: Boss | null = null;
  /** 得点。 */
  private readonly score: ScoreKeeper;
  /** 武器。 */
  private readonly weapons = new PlayerWeapons();
  /** カメラの動き。 */
  private readonly rig: CameraRig;
  /** 進行係。脱出が始まると、脱出用のものに替わる。 */
  private director: Director;
  /** 無線。 */
  private readonly radio = new RadioQueue();
  /** 敵と品物の表示物。 */
  private readonly views: GameViews;
  /** 自機の表示。 */
  private readonly playerView: PlayerView;
  /** 僚機。 */
  private readonly wingmen: Wingmen;
  /** 弾などの表示。 */
  private readonly renderer: WorldRenderer;
  /** 照準の表示。 */
  private readonly reticle: ReticleView;
  /** 景色。 */
  private readonly scene: StageScene;
  /** 景色やボスを作るときに渡すもの。 */
  private readonly context: StageContext;
  /** やり直しを始める場所。 */
  private checkpoint: Checkpoint;
  /** 再生中の演出。 */
  private sequence: ShotSequence | null = null;
  /** 現在の段階が始まってからの時間（秒）。 */
  private phaseTime = 0;
  /** ゆっくり見せる残り時間（秒）。 */
  private slowTime = 0;
  /** 時間の進む速さ。 */
  private timeScale = 1;
  /** 操作の説明を表示する残り時間（秒）。 */
  private hintTime = 0;
  /** 短い知らせの番号。 */
  private toastId = 0;
  /** ボスの出現位置までの距離。 */
  private readonly bossAt: number;
  /** 脱出までの残り時間（秒）。 */
  private countdown = 0;
  /** 帰還の演出で、僚機を並ばせるか。 */
  private escorted = false;
  /** 計算用の一時領域。 */
  private readonly temp = new Vector3();
  /** 計算用の一時領域。 */
  private readonly aimPoint = new Vector3();
  /** 計算用の一時領域。 */
  private readonly frame = new RailFrame();

  /**
   * @param stage ステージの内容
   * @param gfx 描画
   * @param audio 音の出口
   * @param settings 設定
   */
  constructor(
    private readonly stage: StagePackage,
    private readonly gfx: Graphics,
    private readonly audio: AudioOutput,
    private readonly settings: Settings,
  ) {
    const { data } = stage;
    const tuning = DIFFICULTY_TUNING[settings.difficulty];
    this.rig = new CameraRig(gfx.camera);
    this.score = new ScoreKeeper(tuning.score);
    this.views = new GameViews(gfx.textures, gfx.profile.bump);
    this.world = new World(this.player, this.score, new BattleEffects(gfx, audio, this.rig), this.views, tuning);
    const toRail = (points: StageData['railPoints']): Rail => new Rail(points.map((p) => new Vector3(...p)));
    const rail = toRail(data.railPoints);
    this.railFlight = new RailFlight(rail, data.cruise);
    const center = rail.sample(rail.length, this.frame).position.clone();
    this.arenaFlight = new ArenaFlight(center, data.arenaRadius);
    this.director = new Director(data.events);
    this.bossAt = data.events.find((event) => event.type === 'boss')?.at ?? rail.length;
    this.playerView = new PlayerView(gfx);
    this.wingmen = new Wingmen(gfx);
    this.renderer = new WorldRenderer(gfx);
    this.reticle = new ReticleView(gfx.markers);
    this.context = {
      gfx,
      rail,
      center,
      radius: data.arenaRadius,
      escapeRail: data.escape ? toRail(data.escape.railPoints) : null,
      effects: () => this.world.effects,
    };
    this.scene = stage.createScene(this.context);
    this.world.obstacles = this.scene.obstacles;
    this.checkpoint = { distance: 0, from: 'rail', score: this.score.snapshot() };
    gfx.scene.add(this.scene.group, this.views.group, this.playerView.object, this.wingmen.group, this.renderer.group);
  }

  /** 初めて出す物で画面が止まらないよう、描画の準備をする。 */
  async prepare(): Promise<void> {
    const { grade } = this.stage.atmosphere;
    const post = this.gfx.post.settings;
    post.exposure = grade.exposure;
    post.saturation = grade.saturation;
    post.contrast = grade.contrast;
    post.bloom = grade.bloom;
    post.tint.setRGB(...grade.tint);
    this.gfx.dust.setColor(grade.dust);
    this.views.prewarm();
    const boss = this.stage.createBoss(this.context);
    this.railFlight.update(0, HANDS_OFF, this.player);
    this.rig.followRail(0.016, this.railFlight, this.player);
    for (const child of this.views.group.children) child.visible = true;
    await this.gfx.prepare([boss.object]);
    for (const child of this.views.group.children) child.visible = false;
    boss.dispose();
  }

  /** 出撃の演出を始める。 */
  start(): void {
    this.enter('intro');
    this.world.rail = this.railFlight.rail;
    this.railFlight.reset(0);
    this.railFlight.update(0, HANDS_OFF, this.player);
    this.audio.playMusic(this.stage.data.music, 0.6);
    this.hud.banner = {
      kind: 'mission',
      title: this.stage.data.title,
      sub: `MISSION ${this.stage.data.id}　${this.stage.data.codename}`,
    };
    this.sequence = new ShotSequence(this.introShots());
  }

  /**
   * 段階を切り替える。
   * @param phase 新しい段階
   */
  private enter(phase: SessionPhase): void {
    this.phase = phase;
    this.phaseTime = 0;
  }

  /** 演出を飛ばせる場面なら飛ばす。 */
  skip(): void {
    if (this.phaseTime < 0.4) return;
    if (this.phase === 'intro' || this.phase === 'bossIntro') this.sequence?.skip();
  }

  /**
   * 自機を基準にした位置をワールド座標で求める。
   * @param x 右方向
   * @param y 上方向
   * @param z 前方向（前が正）
   * @returns ワールド座標（次に呼ぶと上書きされる）
   */
  private aroundPlayer(x: number, y: number, z: number): Vector3 {
    const { frame } = this.railFlight;
    return this.temp
      .copy(this.player.position)
      .addScaledVector(frame.right, x)
      .addScaledVector(frame.up, y)
      .addScaledVector(frame.forward, z);
  }

  /**
   * 出撃の演出で使う画面を作る。
   * @returns 画面の一覧
   */
  private introShots(): CameraShot[] {
    const anchor = new Vector3();
    const gaze = new Vector3();
    let placed = false;
    return [
      {
        // 行く手の景色を映しているところへ、3 機が頭上を追い越していく
        duration: 2.5,
        place: (t, camera) => {
          if (!placed) {
            placed = true;
            anchor.copy(this.aroundPlayer(-7, -7, 78));
            gaze.copy(this.aroundPlayer(16, 9, 300));
          }
          camera.position.copy(anchor);
          camera.up.set(0, 1, 0);
          camera.lookAt(gaze);
          this.setFov(camera, lerp(1.04, 0.9, t));
        },
      },
      {
        // 横を回り込んで、いつもの視点に入る
        duration: 2.1,
        place: (t, camera) => {
          const s = easeInOutCubic(t);
          const angle = lerp(-2.45, 0, s);
          const distance = lerp(27, 15.5, s);
          camera.position.copy(this.aroundPlayer(Math.sin(angle) * distance, lerp(7, 3.4, s), -Math.cos(angle) * distance));
          camera.lookAt(this.aroundPlayer(0, lerp(0, 0.6, s), lerp(2, 58, s * s)));
          this.setFov(camera, lerp(0.82, 1, s));
        },
      },
    ];
  }

  /**
   * 演出のときの画角を決める。
   * @param camera カメラ
   * @param scale 通常の画角に対する倍率
   */
  private setFov(camera: PerspectiveCamera, scale: number): void {
    const base = 2 * Math.atan(Math.tan((94 * Math.PI) / 360) / camera.aspect);
    camera.fov = clamp((base * 180) / Math.PI, 46, 74) * scale;
    camera.updateProjectionMatrix();
  }

  /**
   * 1 フレーム分進める。
   * @param rawDt 実際の経過秒数
   * @param control 操作内容
   */
  update(rawDt: number, control: ControlFrame): void {
    this.slowTime = Math.max(0, this.slowTime - rawDt);
    this.timeScale = damp(this.timeScale, this.slowTime > 0 ? 0.22 : 1, 9, rawDt);
    const dt = Math.min(rawDt, 0.05) * this.timeScale;
    this.phaseTime += dt;
    this.gfx.beams.begin();
    this.gfx.markers.begin();

    switch (this.phase) {
      case 'intro':
        this.updateIntro(dt);
        break;
      case 'rail':
        this.updateRail(dt, control);
        break;
      case 'bossIntro':
        this.updateBossIntro(dt);
        break;
      case 'boss':
        this.updateArena(dt, control);
        break;
      case 'bossDeath':
        this.updateBossDeath(dt);
        break;
      case 'escape':
        this.updateEscape(dt, control);
        break;
      case 'outro':
        this.updateOutro(dt);
        break;
      case 'dead':
        this.updateDead(dt);
        break;
      case 'finished':
        break;
    }
    this.updateViews(dt, control);
    this.updateHud(dt);
    this.gfx.update(dt);
  }

  /**
   * 操作内容を操縦の計算に渡す形へ直す。
   * @param control 操作内容
   * @returns 操縦の内容
   */
  private toFlight(control: ControlFrame): FlightControl {
    if (control.scheme !== 'mouse') {
      return { steerX: control.steerX, steerY: control.steerY, pointer: null, aimPoint: null };
    }
    const { camera } = this.gfx;
    this.aimPoint
      .set(control.pointerX, control.pointerY, 0.5)
      .unproject(camera)
      .sub(camera.position)
      .normalize()
      .multiplyScalar(this.phase === 'boss' ? 320 : 175)
      .add(camera.position);
    return { steerX: 0, steerY: 0, pointer: { x: control.pointerX, y: control.pointerY }, aimPoint: this.aimPoint };
  }

  /**
   * 操作内容を武器に渡す形へ直す。
   * @param control 操作内容
   * @returns 武器の操作内容
   */
  private toWeapons(control: ControlFrame): WeaponControl {
    const touch = control.scheme === 'touch';
    const auto = this.settings.autoFire;
    const cone = control.scheme === 'mouse' ? 0.045 : touch ? 0.125 : 0.09;
    return {
      fire: control.fire,
      autoFire: auto === 'on' || (auto === 'auto' && touch),
      missile: control.missile,
      assistCone: cone * this.world.tuning.assist,
    };
  }

  /**
   * 回避や加速など、道中とボス戦に共通の操作を反映する。
   * @param dt 経過秒数
   * @param control 操作内容
   */
  private applyControls(dt: number, control: ControlFrame): void {
    const wasBoosting = this.player.boosting;
    this.player.updateStatus(dt, control.boost, control.brake);
    if (this.player.boosting && !wasBoosting) this.audio.play('boost', 0.6, 0, 1);
    if (control.roll !== 0 && this.player.startRoll(control.roll)) this.audio.play('roll', 0.6, 0, 1);
  }

  /**
   * 出撃の演出を進める。
   * @param dt 経過秒数
   */
  private updateIntro(dt: number): void {
    this.player.updateStatus(dt, false, false);
    this.railFlight.update(dt, HANDS_OFF, this.player);
    this.syncRail();
    this.world.update(dt);
    this.runEvents();
    if (this.sequence?.update(dt, this.gfx.camera)) return;
    this.sequence = null;
    this.hud.banner = null;
    this.hud.visible = true;
    this.rig.align();
    this.enter('rail');
    this.rig.followRail(dt, this.railFlight, this.player);
  }

  /** 戦場に、レール上の現在地を伝える。 */
  private syncRail(): void {
    const { world, railFlight } = this;
    world.railDistance = railFlight.distance;
    world.carrier.copy(railFlight.carrier);
    world.forward.copy(railFlight.frame.forward);
  }

  /**
   * 道中を進める。
   * @param dt 経過秒数
   * @param control 操作内容
   */
  private updateRail(dt: number, control: ControlFrame): void {
    this.flyRail(dt, control);
    if (this.phaseTime > 5) this.wingmen.leave();
    this.runEvents();
    if (!this.player.alive) this.die();
  }

  /**
   * レールに沿って飛び、戦場と武器とカメラを進める。
   * @param dt 経過秒数
   * @param control 操作内容
   */
  private flyRail(dt: number, control: ControlFrame): void {
    const { player, world, railFlight } = this;
    this.applyControls(dt, control);
    railFlight.update(dt, this.toFlight(control), player);
    this.syncRail();
    world.update(dt);
    if (world.nudge.lengthSq() > 0) {
      // 岩や壁に当たった分だけ押し戻す
      railFlight.x += world.nudge.dot(railFlight.frame.right);
      railFlight.y += world.nudge.dot(railFlight.frame.up);
      railFlight.vx *= 0.3;
      railFlight.vy *= 0.3;
    }
    this.weapons.update(dt, this.toWeapons(control), world);
    this.rig.followRail(dt, railFlight, player);
  }

  /** 進んだ距離に応じた出来事を起こす。 */
  private runEvents(): void {
    for (const event of this.director.advance(this.railFlight.distance)) this.handleEvent(event);
  }

  /**
   * 出来事を 1 つ処理する。
   * @param event 出来事
   */
  private handleEvent(event: StageEvent): void {
    const { world } = this;
    switch (event.type) {
      case 'wave':
        world.spawnWave(event.wave);
        break;
      case 'place':
        world.placeOnRail(event.kind, event.at + event.ahead, event.x, event.y, event.roll ?? 0);
        break;
      case 'radio':
        this.radio.push(...event.lines);
        break;
      case 'hint':
        this.hud.hint = event.hint;
        this.hintTime = 6;
        break;
      case 'cue':
        this.scene.cue(event.cue);
        break;
      case 'pickup':
        world.dropPickup(event.kind, world.rail!.toWorld(event.at + 190, event.x, event.y, new Vector3()));
        break;
      case 'speed':
        this.railFlight.factor = event.factor;
        break;
      case 'checkpoint':
        this.checkpoint = { distance: event.at, from: 'rail', score: this.score.snapshot() };
        break;
      case 'boss':
        this.beginBoss();
        break;
    }
  }

  /** ボスを登場させる。 */
  private beginBoss(): void {
    const { world, player } = this;
    world.clear();
    this.renderer.clear();
    this.playerView.releaseTrails();
    this.weapons.reset();
    this.wingmen.hide();
    world.rail = null;
    world.carrier.set(0, 0, 0);
    this.boss?.dispose();
    if (this.boss) this.gfx.scene.remove(this.boss.object);
    const boss = this.stage.createBoss(this.context);
    this.boss = boss;
    this.gfx.scene.add(boss.object);
    world.extraTargets = boss.targets;
    world.obstacles = [...this.scene.obstacles, ...boss.obstacles];
    this.scene.cue('boss');

    // 戦域の手前の端から、中心へ向かって飛び込む
    const rail = this.context.rail.sample(this.context.rail.length, this.frame);
    player.position.copy(rail.position).addScaledVector(rail.forward, -this.arenaFlight.radius * 0.74);
    player.forward.copy(rail.forward);
    this.arenaFlight.begin(rail.forward);
    this.checkpoint = { distance: this.bossAt, from: 'boss', score: this.score.snapshot() };
    player.heal(30);

    this.hud.visible = false;
    this.hud.hint = null;
    this.hud.progress = null;
    this.hud.boss = { name: this.stage.data.bossName, title: this.stage.data.bossTitle, ratio: 1 };
    this.hud.banner = { kind: 'warning', title: this.stage.data.bossName, sub: this.stage.data.bossTitle };
    this.radio.interrupt(...this.stage.data.bossRadio);
    this.audio.play('warning', 0.9, 0, 1);
    this.audio.playMusic(this.stage.data.bossMusic, 0.8);
    this.sequence = new ShotSequence(this.bossShots(boss));
    this.enter('bossIntro');
  }

  /**
   * ボスの登場の演出で使う画面を作る。
   * @param boss ボス
   * @returns 画面の一覧
   */
  private bossShots(boss: Boss): CameraShot[] {
    const size = boss.size;
    const orbit = (from: number, to: number, height: number, distance: number): CameraShot['place'] => {
      return (t, camera) => {
        const angle = lerp(from, to, easeInOutCubic(t));
        camera.position
          .set(Math.sin(angle) * distance, height, Math.cos(angle) * distance)
          .add(boss.focus);
        camera.up.set(0, 1, 0);
        camera.lookAt(boss.focus);
        this.setFov(camera, 0.9);
      };
    };
    return [
      { duration: 2.3, place: orbit(-0.9, -0.2, size * 0.16, size * 1.0) },
      { duration: 2.5, place: orbit(1.5, 0.75, size * 0.5, size * 1.45) },
    ];
  }

  /**
   * ボスの登場の演出を進める。
   * @param dt 経過秒数
   */
  private updateBossIntro(dt: number): void {
    this.boss?.update(dt, this.world, false);
    this.player.updateStatus(dt, false, false);
    if (this.sequence?.update(dt, this.gfx.camera)) return;
    this.sequence = null;
    this.hud.banner = null;
    this.hud.visible = true;
    this.enter('boss');
    this.rig.align(this.player.forward);
    this.arenaFlight.update(dt, HANDS_OFF, this.player, null);
    this.rig.followArena(dt, this.arenaFlight, this.player);
  }

  /**
   * ボス戦を進める。
   * @param dt 経過秒数
   * @param control 操作内容
   */
  private updateArena(dt: number, control: ControlFrame): void {
    const { player, world, boss, arenaFlight } = this;
    if (!boss) return;
    this.applyControls(dt, control);
    const assist = this.settings.turnAssist;
    const helping = assist === 'on' || (assist === 'auto' && control.scheme === 'touch');
    arenaFlight.update(dt, this.toFlight(control), player, helping ? this.assistTarget(boss) : null);
    world.forward.copy(player.forward);
    boss.update(dt, world, true);
    world.update(dt);
    if (world.nudge.lengthSq() > 0) player.position.add(world.nudge);
    this.weapons.update(dt, this.toWeapons(control), world);
    this.rig.followArena(dt, arenaFlight, player);
    const message = boss.takeMessage();
    if (message) this.radio.interrupt({ from: 'iris', text: message });
    if (!player.alive) this.die();
    else if (boss.defeated) this.beginBossDeath();
  }

  /**
   * 機首を向ける補助の対象を選ぶ。撃てる部品のうち、機首に最も近いものにする。
   * @param boss ボス
   * @returns 対象の位置
   */
  private assistTarget(boss: Boss): Vector3 {
    const { player } = this;
    let best = boss.focus;
    let bestDot = -2;
    for (const target of boss.targets) {
      if (!target.alive || !target.lockable) continue;
      const dot = this.temp.copy(target.position).sub(player.position).normalize().dot(player.forward);
      if (dot > bestDot) {
        bestDot = dot;
        best = target.position;
      }
    }
    return best;
  }

  /** ボスを倒した演出を始める。 */
  private beginBossDeath(): void {
    this.enter('bossDeath');
    this.slowTime = 1.1;
    this.world.clearHostileFire();
    for (const enemy of this.world.enemies) enemy.hp = Math.min(enemy.hp, 1);
    this.weapons.reset();
    this.player.invulnerable = 999;
    this.hud.visible = false;
    this.hud.boss = null;
    this.audio.playMusic(null, 2.4);
    this.score.addKill(10000, false);
  }

  /**
   * ボスが崩れていく演出を進める。
   * @param dt 経過秒数
   */
  private updateBossDeath(dt: number): void {
    const { boss, world, player } = this;
    if (!boss) return;
    player.updateStatus(dt, false, false);
    this.arenaFlight.update(dt, HANDS_OFF, player, null);
    world.update(dt);
    this.weapons.update(dt, HOLD_FIRE, world);
    const done = boss.collapse(dt, world);
    // 自機の後ろ斜めから、崩れるボスをゆっくり映す
    const { camera } = this.gfx;
    const angle = this.phaseTime * 0.1 + 0.6;
    this.temp.set(Math.sin(angle), 0.32, Math.cos(angle)).multiplyScalar(boss.size * 1.45).add(boss.focus);
    if (this.phaseTime <= dt * 1.5) camera.position.copy(this.temp);
    camera.position.lerp(this.temp, 1 - Math.exp(-2 * dt));
    camera.up.set(0, 1, 0);
    camera.lookAt(boss.focus);
    this.setFov(camera, 0.95);
    this.rig.applyShake(dt);
    camera.updateMatrixWorld();
    if (!done) return;
    this.gfx.scene.remove(boss.object);
    boss.dispose();
    this.boss = null;
    world.extraTargets = [];
    world.obstacles = this.scene.obstacles;
    if (this.stage.data.escape && this.context.escapeRail) this.beginEscape();
    else this.beginOutro();
  }

  /** 崩れる要塞からの脱出を始める。 */
  private beginEscape(): void {
    const { escape } = this.stage.data;
    const { escapeRail } = this.context;
    const { world, player } = this;
    if (!escape || !escapeRail) return;
    world.clear();
    this.renderer.clear();
    this.playerView.releaseTrails();
    this.gfx.post.settings.flash.setRGB(3.4, 2.6, 3.6);
    this.scene.cue('escape');
    this.railFlight = new RailFlight(escapeRail, escape.cruise);
    this.director = new Director(escape.events);
    this.railFlight.update(0, HANDS_OFF, player);
    world.rail = escapeRail;
    this.syncRail();
    this.checkpoint = { distance: 0, from: 'escape', score: this.score.snapshot() };
    this.countdown = escape.limit;
    player.heal(40);
    player.invulnerable = 1.5;
    this.hud.visible = true;
    this.hud.progress = 0;
    this.hud.hint = 'boost';
    this.hintTime = 5;
    this.audio.playMusic(escape.music, 0.4);
    this.audio.play('warning', 0.8, 0, 1.1);
    this.rig.align();
    this.enter('escape');
    this.rig.followRail(0.016, this.railFlight, player);
  }

  /**
   * 脱出を進める。
   * @param dt 経過秒数
   * @param control 操作内容
   */
  private updateEscape(dt: number, control: ControlFrame): void {
    const { escape } = this.stage.data;
    if (!escape) return;
    this.flyRail(dt, control);
    this.runEvents();
    this.rig.shake(dt * 0.55);
    // 外へ出たら、制限時間は関係なくなる
    const outside = this.director.remaining === 0;
    if (!outside) this.countdown -= dt;
    this.hud.countdown = outside ? null : this.countdown;
    this.hud.progress = clamp(this.railFlight.distance / escape.finishAt, 0, 1);
    if (this.countdown <= 0) this.world.player.hp = 0;
    if (!this.player.alive) {
      this.hud.countdown = null;
      this.die();
    } else if (this.railFlight.distance >= escape.finishAt) {
      this.arenaFlight.begin(this.railFlight.frame.forward);
      this.arenaFlight.speed = 120;
      this.beginOutro();
    }
  }

  /** 帰還の演出を始める。 */
  private beginOutro(): void {
    this.enter('outro');
    this.gfx.post.settings.flash.setRGB(2.5, 2.3, 2);
    this.radio.interrupt(...this.stage.data.clearRadio);
    this.audio.playMusic('ending', 1.5);
    this.hud.banner = { kind: 'clear', title: '作戦成功', sub: 'MISSION COMPLETE' };
    this.world.clear();
    this.world.rail = null;
    this.world.carrier.set(0, 0, 0);
    this.scene.cue('outro');
    this.hud.visible = false;
    this.hud.countdown = null;
    this.hud.progress = null;
    this.escorted = true;
    const { player } = this;
    player.invulnerable = 999;
    player.bank = 0;
    // 水平に、惑星を背にして飛び去る。正面から映したときに、背景に惑星が入る
    const planet = this.stage.atmosphere.sky.planets[0]?.direction;
    if (planet) this.arenaFlight.begin(new Vector3(-planet.x, 0, -planet.z).normalize());
    this.arenaFlight.update(0, HANDS_OFF, player, null);
    const special = this.scene.outroShots?.(player);
    if (special) {
      this.sequence = new ShotSequence(special);
      return;
    }
    const { forward } = player;
    const right = new Vector3().crossVectors(forward, new Vector3(0, 1, 0)).normalize();
    const at = (camera: PerspectiveCamera, x: number, y: number, z: number): void => {
      camera.position.copy(player.position).addScaledVector(right, x).addScaledVector(forward, z);
      camera.position.y += y;
      camera.up.set(0, 1, 0);
      camera.lookAt(player.position);
    };
    this.sequence = new ShotSequence([
      {
        duration: 3.4,
        place: (t, camera) => {
          at(camera, lerp(16, 10, t), lerp(-3, 2.5, t), lerp(24, 12, t));
          this.setFov(camera, 0.72);
        },
      },
      {
        duration: 3.6,
        place: (t, camera) => {
          at(camera, lerp(-9, -16, t), lerp(3, 7, t), lerp(-14, -60 - t * t * 130, t));
          this.setFov(camera, 0.8);
        },
      },
    ]);
  }

  /**
   * 帰還の演出を進める。
   * @param dt 経過秒数
   */
  private updateOutro(dt: number): void {
    this.player.updateStatus(dt, false, false);
    this.arenaFlight.returning = false;
    // 戦域の外へ飛び去れるよう、中心も一緒に動かす
    this.arenaFlight.center.copy(this.player.position);
    this.arenaFlight.update(dt, HANDS_OFF, this.player, null);
    this.world.update(dt);
    const playing = this.sequence?.update(dt, this.gfx.camera) ?? false;
    this.rig.applyShake(dt);
    this.gfx.camera.updateMatrixWorld();
    if (playing) return;
    this.sequence = null;
    this.hud.banner = null;
    this.result = this.score.finish();
    this.enter('finished');
  }

  /** 撃墜された演出を始める。 */
  private die(): void {
    this.enter('dead');
    this.slowTime = 0.9;
    this.world.effects.explosion(this.player.position, 12, this.player.velocity);
    this.world.effects.shake(1);
    this.weapons.reset();
    this.playerView.releaseTrails();
    this.hud.visible = false;
    this.hud.hint = null;
    this.audio.playMusic(null, 1.6);
    this.radio.interrupt({ from: 'iris', text: 'ランス1！応答してください、ランス1！' });
  }

  /**
   * 撃墜された後の様子を進める。
   * @param dt 経過秒数
   */
  private updateDead(dt: number): void {
    this.world.carrier.multiplyScalar(Math.exp(-1.2 * dt));
    this.world.update(dt);
    this.boss?.update(dt, this.world, false);
    this.rig.applyShake(dt);
    this.gfx.camera.updateMatrixWorld();
    if (this.phaseTime > 1.9) this.awaitingRetry = true;
  }

  /** 最後に通った確認地点からやり直す。 */
  retry(): void {
    const { player, world, checkpoint } = this;
    this.awaitingRetry = false;
    this.score.retryFrom(checkpoint.score);
    player.revive();
    world.clear();
    this.renderer.clear();
    this.weapons.reset();
    this.radio.clear();
    this.gfx.clearEffects();
    this.timeScale = 1;
    this.slowTime = 0;
    if (checkpoint.from === 'boss') {
      this.beginBoss();
      player.hp = 100;
      return;
    }
    if (checkpoint.from === 'escape') {
      this.beginEscape();
      player.hp = 100;
      return;
    }
    this.scene.reset(checkpoint.distance);
    world.rail = this.railFlight.rail;
    this.director.seek(checkpoint.distance);
    this.railFlight.factor = this.director.speedAt(checkpoint.distance);
    this.railFlight.reset(checkpoint.distance);
    this.railFlight.update(0, HANDS_OFF, player);
    this.syncRail();
    this.rig.align();
    this.hud.visible = true;
    this.hud.progress = 0;
    this.audio.playMusic(this.stage.data.music, 0.5);
    this.enter('rail');
  }

  /**
   * 表示物を最新の状態に合わせる。
   * @param dt 経過秒数
   * @param control 操作内容
   */
  private updateViews(dt: number, control: ControlFrame): void {
    const { gfx, player, world } = this;
    this.playerView.update(dt, player, this.weapons.muzzleFlash, world.carrier);
    if (this.phase === 'intro' || this.phase === 'rail') this.wingmen.update(dt, gfx.time, this.railFlight.rail, this.railFlight.distance);
    else if (this.escorted) this.wingmen.escort(gfx.time, player.position, player.quaternion);
    this.renderer.update(dt, world);
    this.scene.update({ dt, time: gfx.time, distance: this.railFlight.distance, player: player.position, camera: gfx.camera });
    gfx.focusShadow(player.position);

    const speed = this.phase === 'dead' ? 0.2 : 1;
    gfx.dust.update(gfx.camera.position, player.velocity, (0.5 + Math.max(0, player.thrust) * 0.8) * speed);
    const post = gfx.post.settings;
    post.radial = damp(post.radial, Math.max(0, player.thrust) * 0.075, 6, dt);
    post.aberration = 0.004 + Math.max(0, player.thrust) * 0.006 + this.rig.trauma * 0.01;
    post.hurt = damp(post.hurt, player.alive && player.hp < 30 ? 0.22 + 0.12 * Math.sin(gfx.time * 6) : 0, 5, dt);
    post.glitch = Math.max(0, post.glitch - dt * 3);
    post.flash.multiplyScalar(Math.exp(-3.4 * dt));
    post.fade = this.phase === 'intro' ? Math.max(0, 1 - this.phaseTime * 1.6) : Math.max(0, post.fade - dt * 2);

    if (this.hud.visible) {
      this.reticle.update(
        dt,
        gfx.time,
        world,
        this.weapons.lockOn.locks,
        gfx.camera,
        gfx.viewHeight,
        control.scheme === 'mouse' ? { x: control.pointerX, y: control.pointerY } : null,
        world.extraTargets,
      );
    }
    const pace = this.phase === 'finished' ? 0 : 0.3 + Math.max(0, player.thrust) * 0.55;
    this.audio.setEngine(player.alive ? pace : 0, 1 + player.thrust * 0.45);
  }

  /**
   * 画面表示に渡す値を更新する。
   * @param dt 経過秒数
   */
  private updateHud(dt: number): void {
    const { hud, player, score, world } = this;
    hud.hp = player.hp / 100;
    hud.energy = player.energy;
    hud.overheated = player.overheated;
    hud.missiles = player.readyMissiles;
    hud.missileCapacity = player.missileCapacity;
    hud.reload = player.missiles >= player.missileCapacity ? 0 : player.missiles % 1;
    hud.locks = this.weapons.lockOn.locks.length;
    hud.gunLevel = player.gunLevel;
    hud.score = score.score;
    hud.chain = score.chain;
    hud.chainRatio = score.chainRatio;
    hud.multiplier = score.chainMultiplier;
    hud.returning = this.phase === 'boss' && this.arenaFlight.returning;
    if (this.phase === 'rail') hud.progress = clamp(this.railFlight.distance / this.bossAt, 0, 1);
    if (hud.boss && this.boss) hud.boss.ratio = this.boss.ratio;

    if (this.hintTime > 0) {
      this.hintTime -= dt;
      if (this.hintTime <= 0) hud.hint = null;
    }
    const line = this.radio.update(dt);
    if (line) this.audio.play('radio', 0.5, 0, line.from === 'nyx' ? 0.7 : 1);
    hud.radio = this.radio.current ? { line: this.radio.current, age: this.radio.age } : null;

    for (const notice of world.notices) {
      if (notice.type === 'hit') {
        this.reticle.registerHit();
      } else if (notice.type === 'kill') {
        const at = projectToScreen(notice.position, this.gfx.camera);
        if (at.front) hud.popup = { id: ++this.toastId, x: at.x, y: at.y, points: notice.points };
      } else if (notice.type === 'hurt') {
        this.playerView.showHit(null);
        this.gfx.post.settings.glitch = 1;
        this.gfx.post.settings.hurt = 0.75;
        if (player.hp > 0 && player.hp < 30) this.audio.play('alarm', 0.6, 0, 1);
      } else {
        const text = { repair: '装甲を修復', power: player.gunLevel >= 3 ? '機銃 最大出力' : '機銃を強化', missile: 'ミサイル増設' }[notice.kind];
        hud.toast = { id: ++this.toastId, text, tone: 'good' };
      }
    }
    world.notices.length = 0;
  }

  /** ステージを片付ける。 */
  dispose(): void {
    const { gfx } = this;
    this.world.clear();
    this.renderer.clear();
    this.playerView.releaseTrails();
    gfx.scene.remove(this.scene.group, this.views.group, this.playerView.object, this.wingmen.group, this.renderer.group);
    if (this.boss) {
      gfx.scene.remove(this.boss.object);
      this.boss.dispose();
      this.boss = null;
    }
    this.scene.dispose();
    for (const object of [this.views.group, this.playerView.object, this.wingmen.group, this.renderer.group]) disposeTree(object);
    gfx.clearEffects();
    gfx.beams.begin();
    gfx.markers.begin();
    this.audio.setEngine(0, 1);
  }
}
