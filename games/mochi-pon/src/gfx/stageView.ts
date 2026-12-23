/** 1 ステージの表示。進行（Session）の様子を読み取って描く。ゲームの結果には影響しない。 */
import { Container, Graphics } from 'pixi.js';
import type { Sprite } from 'pixi.js';
import { deepSoil, GROUND_DEPTH, GROUND_TILE } from '../art/terrain';
import { clamp, easeOutBack, lerp, smoothstep } from '../core/math';
import type { Vec } from '../core/math';
import { createRandom, range } from '../core/random';
import { airOf } from '../game/air';
import type { Air } from '../game/air';
import { SLING, SPARE_BONUS } from '../game/balance';
import { damageLevel } from '../game/damage';
import type { Balloon, Bell, Block, Entity, Mochi, Pose, Tanuki, Thread } from '../game/entities';
import type { GameEvent } from '../game/events';
import { ABILITY, MOCHI } from '../game/mochi';
import type { MochiKind } from '../game/mochi';
import type { Session } from '../game/session';
import { canLaunch, predictPath, pullPower } from '../game/sling';
import { BALLOON_RADIUS, BELL } from '../game/stages/builder';
import { worldOf } from '../game/stages/index';
import type { StageDef } from '../game/stages/types';
import { Backdrop } from './backdrop';
import { prefersCalm } from './calm';
import { Camera, closeUp, follow, overview, punchIn, toScreen } from './camera';
import type { View, Viewport } from './camera';
import { MochiView, RESTING, TanukiView } from './characterViews';
import { Emotes } from './emotes';
import type { Anchor } from './emotes';
import { GimmickView } from './gimmickView';
import { balloonKey, blockKey, PLAIN, poleKey, terrainKey } from './library';
import type { Wardrobe } from './library';
import { Particles } from './particles';
import { Popups } from './popups';
import { SlingView } from './slingView';
import { StageEffects } from './stageEffects';
import type { TextureStore } from './textures';

/** 狙いの点線の数と、点どうしの間隔（コマ数）。 */
const AIM_DOTS = 12;
const AIM_DOT_STEPS = 3;

/** 風や鳥居や小さな星で曲がるステージでの、点線の数。曲がったあとの行き先まで見えるようにする。 */
const LONG_AIM_DOTS = 24;

/** ステージが始まって、たぬきを紹介している時間。 */
const INTRO_TIME = 1.5;

/** 最後の 1 ぴきを倒したところを、大きく映している時間。 */
const FINALE_TIME = 1.05;

/** 手を止めてからこれだけたつと、たぬきたちが気を抜き始める。 */
const RELAX_AFTER = 6;

/** 順番待ちの列の、先頭の位置と間隔。 */
const QUEUE_START = -1.75;
const QUEUE_GAP = 1.05;

/** 順番待ちをしているもちうさ。 */
interface Waiting {
  readonly view: MochiView;
  readonly kind: MochiKind;
  /** 今いる所と、跳んでいく先。 */
  from: Vec;
  to: Vec;
  /** 跳び始めてからの時間。 */
  hop: number;
  /** 次にその場で小さく跳ねるまでの時間。 */
  idle: number;
}

/** はね返す物が、ぽよんとつぶれてから元に戻るまでの時間。 */
const BOUNCE_TIME = 0.7;

/** 積み木や小道具の表示。 */
interface Item {
  readonly sprite: Sprite;
  /** 絵のもとの大きさ。 */
  readonly unit: number;
  /** 傷み具合。 */
  level: number;
  /** 最後にはずんでからの時間。 */
  sinceBounce: number;
}

/** 1 ステージの表示。 */
export class StageView {
  readonly root = new Container();
  readonly camera: Camera;
  /** 残ったもちうさのボーナスを 1 匹ぶん出したときに呼ぶ。 */
  onBonus: () => void = () => undefined;

  private readonly backdrop: Backdrop;
  private readonly world = new Container();
  private readonly solid = new Container();
  private readonly trailLayer = new Container();
  private readonly actors = new Container();
  private readonly ropes = new Graphics();
  private readonly sling: SlingView;
  private readonly particles: Particles;
  private readonly popups = new Popups();
  private readonly emotes: Emotes;
  private readonly effects: StageEffects;
  private readonly gimmicks: GimmickView;
  /** 狙いの点線の計算に使う、空の様子。 */
  private readonly air: Air;
  private readonly aimDots: Sprite[] = [];
  private readonly trail: Sprite[] = [];
  /** 前に放した所の印。同じ所まで引けば、同じように飛ぶ。 */
  private readonly lastAim: { readonly sprite: Sprite; at: Vec | null };
  private readonly blocks = new Map<Entity, Item>();
  private readonly tanukis = new Map<Tanuki, TanukiView>();
  private readonly mochis = new Map<Mochi, MochiView>();
  private readonly queue: Waiting[] = [];
  /** 空へ飛んでいく風船。 */
  private readonly drifters: { readonly sprite: Sprite; readonly x: number; y: number; age: number }[] = [];
  private viewport: Viewport;
  private time = 0;
  /** たぬきが見つかる前に、手を出したら紹介を切り上げる。 */
  private introSkipped = false;
  private trailTimer = 0;
  private sinceCleared: number | null = null;
  private bonusShown = 0;
  /** 今飛ばしたもちうさが、たぬきを倒したか。 */
  private hitSomeone = false;
  /** このもちうさに、もう驚いたたぬき。 */
  private readonly startled = new Set<Tanuki>();
  /** 最後に倒した所と、そこを大きく映す残り時間。 */
  private readonly finale = { at: { x: 0, y: 0 }, left: 0 };
  /** 狙いも引きもしていない時間。 */
  private idle = 0;
  private readonly calm = prefersCalm();

  constructor(
    private readonly store: TextureStore,
    private readonly session: Session,
    viewport: Viewport,
    private readonly wardrobe: Wardrobe = PLAIN,
  ) {
    const { stage } = session;
    this.viewport = viewport;
    this.camera = new Camera(closeUp(viewport, stage.layout));
    this.backdrop = new Backdrop(store, worldOf(stage.id));
    this.sling = new SlingView(store);
    this.particles = new Particles(store);
    this.gimmicks = new GimmickView(store, stage.layout, this.particles);
    this.air = airOf(stage.layout, stage.rule);
    this.emotes = new Emotes(store);
    this.effects = new StageEffects(this.particles, this.popups, (s) => { if (!this.calm) this.camera.shake(s); }, () => clamp(Math.min(this.viewport.width, this.viewport.height * 1.4) / 900, 0.62, 1.15));

    this.buildGround(stage);
    const isBending = this.air.gates.length + this.air.streams.length + this.air.planets.length > 0;
    for (let i = 0; i < (isBending ? LONG_AIM_DOTS : AIM_DOTS); i++) {
      const dot = store.sprite('particle/dot');
      dot.visible = false;
      this.aimDots.push(dot);
    }
    this.lastAim = { sprite: store.sprite('aim/last'), at: null };
    this.lastAim.sprite.visible = false;
    this.world.addChild(this.solid, this.gimmicks.back, this.sling.back, this.ropes, this.actors, this.gimmicks.front, this.sling.front, this.lastAim.sprite, this.buildDecor(stage), this.trailLayer, ...this.aimDots, this.particles.root, this.emotes.root);
    this.root.addChild(this.backdrop.back, this.world, this.backdrop.front, this.popups.root);

    for (const entity of session.world.entities) this.addEntity(entity);
    session.waiting.forEach((kind, i) => this.addWaiting(kind, i));
  }

  /** 画面の大きさが変わった。 */
  resize(viewport: Viewport): void {
    this.viewport = viewport;
    this.camera.jump(this.targetView());
  }

  /** 始まりの紹介を切り上げる。 */
  skipIntro(): void {
    this.introSkipped = true;
  }

  /** パチンコの、画面での位置。手引きの指を出すのに使う。 */
  get slingOnScreen(): Vec {
    return toScreen(this.camera.base, this.viewport, SLING);
  }

  /** 全体を映しているときの、1 メートルのピクセル数。引く長さの換算に使う。 */
  get overviewScale(): number {
    return overview(this.viewport, this.session.stage.layout).scale;
  }

  /** 起きたことを表示に反映する。 */
  handle(event: GameEvent): void {
    this.effects.handle(event);
    this.gimmicks.handle(event);
    switch (event.type) {
      case 'launch': {
        this.sling.release(event.power);
        this.queue.shift()?.view.destroy();
        this.clearTrail();
        this.hitSomeone = false;
        this.startled.clear();
        this.lastAim.at = { x: event.mochi.pose.x, y: event.mochi.pose.y };
        break;
      }
      case 'impact':
        if (event.mochi) this.bumpMochi(event.mochi, event.strength);
        this.bumpTanukis(event, event.strength);
        break;
      case 'hurt':
        this.tanukis.get(event.tanuki)?.show('hurt', 1.4);
        break;
      case 'ability':
        // ぷるんとつぶれてから、はね上がる
        if (event.ability === 'hop') this.mochis.get(event.mochi)?.bump(1, Math.PI / 2);
        break;
      case 'drum': {
        const item = this.blocks.get(event.drum);
        if (item) item.sinceBounce = 0;
        break;
      }
      case 'vanish':
        // 1 匹も倒せずに消えたら、残ったたぬきが笑う
        if (!this.hitSomeone) this.mock();
        break;
      case 'gone':
        this.hitSomeone = true;
        this.finale.at = { x: event.tanuki.pose.x, y: event.tanuki.pose.y };
        this.cheer(event.tanuki.pose);
        break;
      case 'drift':
        this.letGo(event.balloon);
        break;
      case 'victory':
        if (!this.calm) this.finale.left = FINALE_TIME;
        break;
      case 'next':
        this.queue.forEach((item, i) => this.hopTo(item, this.slot(item.kind, i)));
        break;
      case 'cleared':
        this.sinceCleared = 0;
        break;
      default:
        break;
    }
  }

  /**
   * 1 コマ描く準備をする。
   * @param dt 前のコマからの秒数
   * @param alpha 物理計算の 1 コマの、どこまで進んだか（0〜1）
   * @param realDt スローモーションの影響を受けない秒数。カメラは、これで動かす
   */
  update(dt: number, alpha: number, realDt = dt): void {
    this.time += dt;
    this.finale.left = Math.max(0, this.finale.left - realDt);
    this.syncEntities(dt, alpha);
    this.updateQueue(dt);
    this.updateAim();
    this.updateCelebration(dt);
    this.updateBoredom(dt);
    this.gimmicks.update(dt);
    this.particles.update(dt);

    const fast = this.session.phase === 'flying';
    this.camera.update(this.targetView(), realDt, this.time < INTRO_TIME ? 2 : this.finale.left > 0 ? 8 : fast ? 4.5 : 2.8);
    const { view } = this.camera;
    this.emotes.update(realDt, view.scale);
    const { width, height } = this.viewport;
    this.world.scale.set(view.scale);
    this.world.position.set(width / 2 - view.x * view.scale, height / 2 + view.y * view.scale);
    this.backdrop.update(view, overview(this.viewport, this.session.stage.layout), this.viewport, dt);
    this.popups.update(dt, width, (p) => toScreen(view, this.viewport, p));
  }

  /** 片づける。 */
  destroy(): void {
    this.backdrop.destroy();
    this.root.destroy({ children: true });
  }

  // ---- 組み立て ----

  private buildGround(stage: StageDef): void {
    const world = worldOf(stage.id);
    const [left, right] = [-40, 64];
    this.solid.addChild(new Graphics().rect(left, GROUND_DEPTH - 0.1, right - left, 40).fill(deepSoil(world)));
    for (let x = left; x < right; x += GROUND_TILE) {
      for (const [key, y] of [[`deep/${world}`, GROUND_DEPTH], [`ground/${world}`, 0]] as const) {
        const tile = this.store.sprite(key);
        tile.position.set(x, y);
        this.solid.addChild(tile);
      }
    }
    stage.layout.terrain.forEach(({ points }, i) => {
      const sprite = this.store.sprite(terrainKey(stage, i));
      const xs = points.map((p) => p.x);
      const ys = points.map((p) => p.y);
      sprite.position.set((Math.min(...xs) + Math.max(...xs)) / 2, -(Math.min(...ys) + Math.max(...ys)) / 2);
      this.solid.addChild(sprite);
    });
    for (const piece of stage.layout.pieces) {
      if (piece.type !== 'drum') continue;
      const key = poleKey(piece.look, piece.y);
      if (!key) continue;
      const pole = this.store.sprite(key);
      // きのこの柄は、根元が原点
      pole.position.set(piece.x, piece.look === 'kinoko' ? 0 : -piece.y / 2);
      this.solid.addChild(pole);
    }
  }

  /** 手前の草や花。積み木の足元を少し隠すと、地面に置いてあるように見える。 */
  private buildDecor(stage: StageDef): Container {
    const world = worldOf(stage.id);
    const [, number] = stage.id.split('-').map(Number);
    const random = createRandom((48 + world) * 13 + 48 + number!);
    const layer = new Container();
    let special = 0;
    for (let x = -9; x < stage.layout.right + 9; x += range(random, 0.9, 2.3)) {
      const blocked = Math.abs(x - SLING.x) < 0.7 || stage.layout.terrain.some((t) => t.look !== 'shelf' && x > Math.min(...t.points.map((p) => p.x)) - 0.4 && x < Math.max(...t.points.map((p) => p.x)) + 0.4);
      if (blocked) continue;
      let variant = Math.floor(random() ** 1.6 * 4);
      // 目を引く飾りは、たくさん並ぶとうるさいので 3 つまで
      if (variant === 3 && ++special > 3) variant = 0;
      const sprite = this.store.sprite(`decor/${world}/${variant}`);
      sprite.position.set(x, 0.05);
      sprite.scale.set(sprite.scale.x * range(random, 0.7, 1) * (random() < 0.5 ? -1 : 1), sprite.scale.y * range(random, 0.7, 1));
      layer.addChild(sprite);
    }
    return layer;
  }

  private addEntity(entity: Entity): void {
    if (entity.kind === 'tanuki') {
      const view = new TanukiView(this.store, entity.type);
      this.tanukis.set(entity, view);
      this.actors.addChild(view.root);
    } else if (entity.kind === 'mochi') {
      const view = new MochiView(this.store, entity.type, entity.radius, this.wardrobe(entity.type));
      this.mochis.set(entity, view);
      this.actors.addChild(view.root);
    } else if (entity.kind !== 'thread') {
      const sprite = this.store.sprite(this.keyOf(entity));
      this.blocks.set(entity, { sprite, unit: sprite.scale.x, level: 0, sinceBounce: BOUNCE_TIME });
      this.actors.addChild(sprite);
    }
  }

  /** 積み木や小道具の、絵の名前。 */
  private keyOf(entity: Exclude<Entity, Tanuki | Mochi | Thread>): string {
    switch (entity.kind) {
      case 'block':
        return blockKey(entity.material, entity.shape, 0);
      case 'balloon':
        return balloonKey(entity.hue);
      case 'drum':
        return `prop/${entity.look}`;
      default:
        return `prop/${entity.kind}`;
    }
  }

  /** このステージでの、もちうさの半径。 */
  private radiusOf(kind: MochiKind): number {
    return MOCHI[kind].radius * (this.session.stage.rule?.size ?? 1);
  }

  /** 順番待ちの i 番目の位置。0 番目はパチンコの上。 */
  private slot(kind: MochiKind, index: number): Vec {
    const gap = QUEUE_GAP * (this.session.stage.rule?.size ?? 1);
    return index === 0 ? { x: SLING.x, y: SLING.y } : { x: QUEUE_START - (index - 1) * gap, y: this.radiusOf(kind) * 0.92 };
  }

  private addWaiting(kind: MochiKind, index: number): void {
    const view = new MochiView(this.store, kind, this.radiusOf(kind), this.wardrobe(kind));
    const at = this.slot(kind, index);
    this.queue.push({ view, kind, from: at, to: at, hop: 1, idle: 0.6 + Math.random() * 3 });
    // 順番待ちは、パチンコより奥に描く
    this.sling.back.addChildAt(view.root, 0);
    if (index === 0) this.actors.addChild(view.root);
  }

  // ---- 毎コマの更新 ----

  private syncEntities(dt: number, alpha: number): void {
    const { entities } = this.session.world;
    for (const entity of entities) {
      const known = entity.kind === 'thread' || (entity.kind === 'tanuki' ? this.tanukis.has(entity) : entity.kind === 'mochi' ? this.mochis.has(entity) : this.blocks.has(entity));
      if (!known) this.addEntity(entity);
    }
    for (const [entity, item] of this.blocks) {
      if (!entity.alive) {
        item.sprite.destroy();
        this.blocks.delete(entity);
        continue;
      }
      if (entity.kind === 'block') this.updateDamage(entity, item);
      if (entity.kind === 'firework') item.sprite.tint = entity.fuse !== null && Math.floor(this.time * 30) % 2 ? 0xffb3b3 : 0xffffff;
      place(item.sprite, entity, alpha);
      // 風船は、その場でゆらゆらする
      if (entity.kind === 'balloon') item.sprite.rotation = Math.sin(this.time * 1.6 + entity.id) * 0.07;
      if (entity.kind === 'drum') this.updateBouncer(item, entity.look === 'kurage' ? Math.sin(this.time * 1.7 + entity.id) * 0.03 : 0, dt);
      if (entity.kind === 'thunder') item.sprite.position.y += Math.sin(this.time * 1.5 + entity.id) * 0.07;
    }
    this.updateDrifters(dt);
    for (const [tanuki, view] of this.tanukis) {
      if (!tanuki.alive) {
        view.destroy();
        this.tanukis.delete(tanuki);
        continue;
      }
      place(view.root, tanuki, alpha);
      const danger = this.isInDanger(tanuki);
      if (danger && !this.startled.has(tanuki)) {
        this.startled.add(tanuki);
        this.emotes.show('alert', tanuki, headOf(tanuki), 0.8);
      }
      view.update(dt, view.root.rotation, tanuki.hp / tanuki.maxHp, danger);
      view.root.rotation = 0;
      if (tanuki.floating) view.root.position.y += Math.sin(this.time * 1.8 + tanuki.id) * 0.09;
    }
    for (const [mochi, view] of this.mochis) {
      if (!mochi.alive) {
        view.destroy();
        this.mochis.delete(mochi);
        continue;
      }
      this.updateMochi(mochi, view, dt, alpha);
    }
    this.drawRopes(alpha);
  }

  /** はね返す物の、ぽよんとしたのび縮み。breath は、ふだんの息づかい。 */
  private updateBouncer(item: Item, breath: number, dt: number): void {
    item.sinceBounce = Math.min(BOUNCE_TIME, item.sinceBounce + dt);
    const t = item.sinceBounce / BOUNCE_TIME;
    const squash = Math.cos(t * 20) * (1 - t) ** 2 * 0.24 * (t < 1 ? 1 : 0) + breath;
    item.sprite.scale.set(item.unit * (1 + squash), item.unit * (1 - squash));
  }

  /** つるす物がなくなった風船を、空へ放す。 */
  private letGo(balloon: Balloon): void {
    const sprite = this.store.sprite(balloonKey(balloon.hue));
    const { x, y } = balloon.pose;
    sprite.position.set(x, -y);
    this.actors.addChild(sprite);
    this.drifters.push({ sprite, x, y, age: 0 });
  }

  private updateDrifters(dt: number): void {
    for (let i = this.drifters.length - 1; i >= 0; i--) {
      const d = this.drifters[i]!;
      d.age += dt;
      d.y += dt * (1.2 + d.age * 1.4);
      d.sprite.position.set(d.x + Math.sin(d.age * 2.2) * 0.3, -d.y);
      d.sprite.rotation = Math.sin(d.age * 2.2 + 1) * 0.14;
      d.sprite.alpha = clamp((4 - d.age) * 1.5, 0, 1);
      if (d.age < 4) continue;
      d.sprite.destroy();
      this.drifters.splice(i, 1);
    }
  }

  private updateDamage(block: Block, item: Item): void {
    const level = damageLevel(block.hp, block.maxHp);
    if (level === item.level) return;
    item.level = level;
    this.store.swap(item.sprite, blockKey(block.material, block.shape, level));
  }

  private updateMochi(mochi: Mochi, view: MochiView, dt: number, alpha: number): void {
    const v = mochi.body.getLinearVelocity();
    place(view.root, mochi, alpha);
    const flying = mochi.sinceHit === null;
    const sinceAbility = mochi.sinceAbility ?? 0;
    // 飛んでいる間は、進む向きへ少しだけ体を傾ける
    const tilt = flying ? clamp(Math.atan2(-v.y, Math.abs(v.x)) * 0.5, -0.7, 0.7) : view.root.rotation;
    const using = mochi.sinceAbility !== null && flying;
    view.root.rotation = 0;
    if (mochi.type === 'yaki' && mochi.sinceAbility !== null) view.swell = 1 + smoothstep(mochi.sinceAbility / ABILITY.puff.swellTime) * 0.95 + Math.sin(this.time * 60) * 0.03;
    if (mochi.type === 'kabo') view.swell = lerp(1, mochi.radius / this.radiusOf('kabo'), easeOutBack(sinceAbility / ABILITY.grow.time, 2.6));
    if (mochi.type === 'kashiwa') view.hold(using && sinceAbility < ABILITY.glide.time ? 'prop/glider' : null);
    const lasting = mochi.sinceAbility !== null && (mochi.type === 'yaki' || (mochi.type === 'mitarashi' && !mochi.stomped));
    view.update(dt, { velocity: { x: v.x, y: -v.y }, angle: mochi.type === 'kashiwa' && using ? tilt * 0.3 : tilt, face: using || lasting ? 'power' : flying ? 'fly' : 'idle' });
    this.effects.trail(mochi);
    if (flying) this.dropTrail(mochi, dt);
  }

  /** 通った跡に点を残す。次に狙うときの目安になる。 */
  private dropTrail(mochi: Mochi, dt: number): void {
    this.trailTimer -= dt;
    if (this.trailTimer > 0 || !mochi.released) return;
    this.trailTimer = 0.045;
    const dot = this.store.sprite('particle/dot');
    dot.scale.set(dot.scale.x * (this.trail.length % 2 ? 0.17 : 0.11));
    dot.alpha = 0.8;
    dot.position.set(mochi.pose.x, -mochi.pose.y);
    this.trail.push(dot);
    this.trailLayer.addChild(dot);
  }

  private clearTrail(): void {
    for (const dot of this.trail.splice(0)) dot.destroy();
  }

  private isInDanger(tanuki: Tanuki): boolean {
    for (const mochi of this.mochis.keys()) {
      const dx = tanuki.pose.x - mochi.pose.x;
      const dy = tanuki.pose.y - mochi.pose.y;
      if (Math.hypot(dx, dy) < 5.5 && mochi.body.getLinearVelocity().length() > 3) return true;
    }
    return false;
  }

  private drawRopes(alpha: number): void {
    this.ropes.clear();
    for (const entity of this.session.world.entities) {
      if (entity.kind !== 'thread') continue;
      const knot = anchorOf(entity, alpha);
      for (const [width, color] of [[0.1, '#5b3a2e'], [0.05, '#fff3dc']] as const) this.ropes.moveTo(entity.pose.x, -entity.pose.y).lineTo(knot.x, -knot.y).stroke({ width, color, cap: 'round' });
    }
    for (const [entity, item] of this.blocks) {
      if (entity.kind === 'balloon') {
        const [knot, end] = stringEnds(entity, alpha, item.sprite.rotation);
        for (const [width, color] of [[0.085, '#5b3a2e'], [0.04, '#fff3dc']] as const) this.ropes.moveTo(knot.x, -knot.y).lineTo(end.x, -end.y).stroke({ width, color, cap: 'round' });
        continue;
      }
      if (entity.kind !== 'bell' || !entity.beam.alive) continue;
      const [from, to] = ropeEnds(entity, alpha);
      for (const [width, color] of [[0.17, '#5b3a2e'], [0.09, '#e8c48a']] as const) this.ropes.moveTo(from.x, -from.y).lineTo(to.x, -to.y).stroke({ width, color, cap: 'round' });
    }
  }

  private updateQueue(dt: number): void {
    const { pull, canAim } = this.session;
    const pulling = pullPower(pull);
    this.queue.forEach((item, i) => {
      item.hop = Math.min(1, item.hop + dt / 0.42);
      const settled = item.hop >= 1;
      let position = hopPosition(item);
      let face: 'idle' | 'strain' | 'happy' = 'idle';
      if (i === 0 && canAim) {
        const ease = smoothstep(item.hop);
        // 引いていない間は、枝で顔が隠れないようにゴムの上へちょこんと乗せる
        const perch = 0.34 * (1 - clamp(pulling / 0.25, 0, 1));
        position = { x: position.x + pull.x * ease, y: position.y + (pull.y + perch) * ease };
        if (pulling > 0.12) face = 'strain';
      } else if (settled && this.sinceCleared === null) {
        item.idle -= dt;
        if (item.idle < 0) {
          item.idle = 1.6 + Math.random() * 4;
          item.hop = 0;
          item.from = item.to;
          item.view.bump(0.35, Math.PI / 2);
        }
      }
      if (this.sinceCleared !== null) face = 'happy';
      item.view.root.position.set(position.x, -position.y);
      const lean = i === 0 && pulling > 0.12 ? clamp(Math.atan2(pull.y, -pull.x) * -0.35, -0.5, 0.5) : 0;
      item.view.update(dt, { ...RESTING, face, angle: lean });
    });
    const first = this.queue[0];
    const held = first && canAim && first.hop > 0.7 ? { center: { x: first.view.root.position.x, y: -first.view.root.position.y }, radius: this.radiusOf(first.kind) } : null;
    this.sling.update(dt, held);
  }

  private hopTo(item: Waiting, to: Vec): void {
    item.from = hopPosition(item);
    item.to = to;
    item.hop = 0;
    if (item === this.queue[0]) this.actors.addChild(item.view.root);
  }

  private updateAim(): void {
    const { pull, canAim } = this.session;
    const show = canAim && canLaunch(pull);
    this.updateLastAim(show, { x: SLING.x + pull.x, y: SLING.y + pull.y });
    // 引き始めは短く、しっかり引くと遠くまで見える
    const { length } = this.aimDots;
    const isLong = length > AIM_DOTS;
    const path = show ? predictPath(pull, length * AIM_DOT_STEPS + 12, this.air) : [];
    const start = path.findIndex((p) => (p.x - SLING.x) * -pull.x + (p.y - SLING.y) * -pull.y > 0);
    this.aimDots.forEach((dot, i) => {
      const p = path[start + 2 + i * AIM_DOT_STEPS];
      dot.visible = show && p !== undefined;
      if (!p) return;
      const t = i / length;
      dot.position.set(p.x, -p.y);
      dot.scale.set(this.store.get('particle/dot').metersPerPixel * lerp(0.3, isLong ? 0.18 : 0.13, t));
      dot.alpha = 1 - t * (isLong ? 0.35 : 0.75);
    });
  }

  /** 前に放した所の印。ぴったり重なると、金色に光って知らせる。 */
  private updateLastAim(show: boolean, now: Vec): void {
    const { sprite, at } = this.lastAim;
    sprite.visible = show && at !== null;
    if (!at) return;
    const same = Math.hypot(at.x - now.x, at.y - now.y) < 0.045;
    sprite.position.set(at.x, -at.y);
    sprite.tint = same ? 0xffd84a : 0xffffff;
    sprite.alpha = same ? 1 : 0.6;
  }

  /** 順番待ちのもちうさたちが、跳ねてよろこぶ。 */
  private cheer(at: Vec): void {
    this.queue.forEach((item, i) => {
      item.view.show('happy', 1.1);
      item.idle = Math.min(item.idle, 0.04 + i * 0.09);
    });
    const first = this.queue[0];
    if (first) this.emotes.show('heart', first, aboveOf(first), 1, 0.1);
    // 近くにいたたぬきは、ひやひやする
    for (const tanuki of this.tanukis.keys()) {
      if (tanuki.alive && Math.hypot(tanuki.pose.x - at.x, tanuki.pose.y - at.y) < 5) this.emotes.show('sweat', tanuki, headOf(tanuki), 1.2, 0.15);
    }
  }

  /** 外れたので、たぬきたちが笑う。順番待ちのもちうさは、あせる。 */
  private mock(): void {
    let delay = 0;
    for (const [tanuki, view] of this.tanukis) {
      view.show('laugh', 1.6);
      if (delay < 0.4) this.emotes.show('note', tanuki, headOf(tanuki), 1.5, delay);
      delay += 0.18;
    }
    const first = this.queue[0];
    if (first) this.emotes.show('sweat', first, aboveOf(first), 1.3, 0.2);
  }

  /** 手を止めていると、たぬきが鼻歌を歌ったり、居眠りを始めたりする。 */
  private updateBoredom(dt: number): void {
    const waiting = this.session.canAim && pullPower(this.session.pull) === 0;
    this.idle = waiting ? this.idle + dt : 0;
    if (this.idle < RELAX_AFTER) return;
    this.idle = RELAX_AFTER - 2.6;
    const resting = [...this.tanukis].filter(([tanuki]) => !this.emotes.has(tanuki));
    const picked = resting[Math.floor(Math.random() * resting.length)];
    if (!picked) return;
    const [tanuki, view] = picked;
    const kind = (['sleep', 'note', 'question'] as const)[Math.floor(Math.random() * 3)]!;
    if (kind === 'sleep') view.show('blink', 2.6);
    this.emotes.show(kind, tanuki, headOf(tanuki), 2.4);
  }

  /** クリアしたら、残ったもちうさが順番に跳ねてボーナスを出す。 */
  private updateCelebration(dt: number): void {
    if (this.sinceCleared === null) return;
    if (this.sinceCleared === 0) this.effects.celebrate({ x: this.camera.base.x, y: 6 }, 16);
    this.sinceCleared += dt;
    while (this.bonusShown < this.queue.length && this.sinceCleared > 0.45 + this.bonusShown * 0.42) {
      const item = this.queue[this.bonusShown]!;
      item.from = item.to;
      item.hop = 0;
      // 隣と文字が重ならないように、段違いに出す
      this.effects.bonus({ x: item.to.x, y: item.to.y + (this.bonusShown % 3) * 0.75 }, SPARE_BONUS);
      this.bonusShown++;
      this.onBonus();
    }
  }

  /** 今の進み具合に合った映し方。 */
  private targetView(): View {
    const { layout } = this.session.stage;
    const { phase } = this.session;
    if (this.finale.left > 0) return punchIn(this.viewport, layout, this.finale.at);
    if (this.time < INTRO_TIME && !this.introSkipped && phase === 'ready') return this.time < INTRO_TIME * 0.62 ? closeUp(this.viewport, layout) : overview(this.viewport, layout);
    if (phase === 'flying') {
      const mochi = this.session.world.mochis[0];
      if (mochi && mochi.sinceHit === null) return follow(this.viewport, layout, mochi.pose);
      return closeUp(this.viewport, layout);
    }
    return phase === 'settling' ? closeUp(this.viewport, layout) : overview(this.viewport, layout);
  }

  private bumpMochi(mochi: Mochi, strength: number): void {
    const view = this.mochis.get(mochi);
    if (!view) return;
    view.bump(clamp(strength * 1.2, 0.15, 1), Math.atan2(mochi.prev.y - mochi.pose.y, mochi.pose.x - mochi.prev.x));
    if (strength > 0.22) view.show('ouch', 0.7);
  }

  private bumpTanukis(at: Vec, strength: number): void {
    for (const [tanuki, view] of this.tanukis) {
      if (Math.hypot(tanuki.pose.x - at.x, tanuki.pose.y - at.y) < tanuki.radius * 1.3) view.bump(strength, Math.PI / 2);
    }
  }
}

/** たぬきの頭の上。倒れたら、ふきだしも消える。 */
function headOf(tanuki: Tanuki): Anchor {
  return () => (tanuki.alive ? { x: tanuki.pose.x + tanuki.radius * 0.35, y: tanuki.pose.y + tanuki.radius * 1.45 } : null);
}

/** 順番待ちのもちうさの、頭の上。 */
function aboveOf({ view, kind }: Waiting): Anchor {
  return () => (view.root.destroyed ? null : { x: view.root.position.x + 0.2, y: -view.root.position.y + (view.root.scale.y * MOCHI[kind].radius) * 1.7 });
}

/** 跳んでいる途中の位置。 */
function hopPosition({ from, to, hop }: Waiting): Vec {
  const height = Math.max(0.35, Math.abs(to.y - from.y) * 0.5 + 0.35);
  return { x: lerp(from.x, to.x, hop), y: lerp(from.y, to.y, hop) + Math.sin(Math.PI * hop) * height };
}

/** 物理計算のコマとコマの間を補って、なめらかに置く。 */
function place(target: Container, { pose, prev }: { pose: Pose; prev: Pose }, alpha: number): void {
  target.position.set(lerp(prev.x, pose.x, alpha), -lerp(prev.y, pose.y, alpha));
  target.rotation = -lerp(prev.angle, pose.angle, alpha);
}

/** つるしている物の、ひもの結び目の位置。 */
function anchorOf({ load, knot }: Balloon | Thread, alpha: number): Vec {
  const angle = lerp(load.prev.angle, load.pose.angle, alpha);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return { x: lerp(load.prev.x, load.pose.x, alpha) + knot.x * c - knot.y * s, y: lerp(load.prev.y, load.pose.y, alpha) + knot.x * s + knot.y * c };
}

/** 風船のひもの両端。上は風船の口、下はつるしている物の結び目。 */
function stringEnds(balloon: Balloon, alpha: number, sway: number): [Vec, Vec] {
  const { pose } = balloon;
  const mouth = BALLOON_RADIUS + 0.04;
  return [{ x: pose.x - Math.sin(sway) * mouth, y: pose.y - Math.cos(sway) * mouth }, anchorOf(balloon, alpha)];
}

/** 鐘のひもの両端。 */
function ropeEnds(bell: Bell, alpha: number): [Vec, Vec] {
  const at = (pose: Pose, prev: Pose, local: Vec): Vec => {
    const angle = lerp(prev.angle, pose.angle, alpha);
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    return { x: lerp(prev.x, pose.x, alpha) + local.x * c - local.y * s, y: lerp(prev.y, pose.y, alpha) + local.x * s + local.y * c };
  };
  return [at(bell.beam.pose, bell.beam.prev, { x: 0, y: -0.1 }), at(bell.pose, bell.prev, { x: 0, y: BELL.h / 2 + 0.1 })];
}
