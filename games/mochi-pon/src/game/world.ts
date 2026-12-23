/** 物理の世界。物を動かし、ぶつかったときの傷や爆発を計算する。 */
import { Box, Circle, Edge, Polygon, RevoluteJoint, RopeJoint, Settings, World } from 'planck';
import type { Body, Contact, ContactImpulse, Shape } from 'planck';
import { clamp, rotate } from '../core/math';
import type { Vec } from '../core/math';
import { airOf, drift, passTorii } from './air';
import type { Air } from './air';
import { BALLOON_POINTS, GRAVITY, SLING, STEP, WORLD_BOUNDS } from './balance';
import { blastEffect, blockHp, damageLevel, FIREWORK, impactDamage, JET, THUNDER } from './damage';
import type { BlastSpec } from './damage';
import type { Balloon, Bell, Block, BlockShape, Drum, Entity, Firework, Geyser, Mochi, Pose, Tanuki, Thread, Thunder } from './entities';
import type { BlastCause, GameEvent, Surface } from './events';
import { MATERIALS } from './materials';
import { ABILITY, LATE_ABILITIES, MOCHI } from './mochi';
import type { MochiKind } from './mochi';
import { domePoints, insetConvex, roofPoints, sittingCircle } from './shapes';
import { hasPassedSling, launchVelocity, pullPower } from './sling';
import { BALLOON_RADIUS, BELL, DRUM, FIREWORK_RADIUS, GEYSER, PLANK_THICK, SITTING_FLAT, THICK, THUNDER_RADIUS } from './stages/builder';
import type { Piece, StageLayout, StageRule } from './stages/types';
import { TANUKI, TANUKI_DENSITY } from './tanuki';

/** 多角形をおおう見えない皮の厚さ。 */
const SKIN = Settings.polygonRadius;

/** これより弱い衝撃は、音も傷も出さない。 */
const QUIET_IMPULSE = 0.7;

/** 同じ物が続けて音を出すときの最短の間隔。 */
const IMPACT_INTERVAL = 0.09;

/** たぬきに当たって倒したあとに残る勢い。 */
const TANUKI_PASS_THROUGH = 0.7;

/** もちうさ以外の物が風船を割るのに必要な速さ。 */
const POP_SPEED = 2.5;

/** 風船でつるしている間の、揺れのおさまりやすさ。 */
const HANGING_DAMPING = { linear: 1, angular: 2 } as const;

/** 糸でつるしている間は、しばらくぶらぶらとゆれ続ける。 */
const SWINGING_DAMPING = { linear: 0.35, angular: 2 } as const;

/** シーソーの、支点の重さ。これより小さなつり合いのずれでは傾かない。 */
const SEESAW_FRICTION = 3;

/** シーソーの板の、ふつうの木の何倍丈夫か。 */
const SEESAW_TOUGHNESS = 2.5;

/** 飛んでいない物の、回転のおさまりやすさ。 */
const ANGULAR_DAMPING = 0.05;

/** 1 回のぶつかり。 */
interface Hit {
  readonly a: Entity | null;
  readonly b: Entity | null;
  readonly impulse: number;
  readonly x: number;
  readonly y: number;
}

/** 触れると働くけれど、止めずに通す物。 */
type Touchy = Balloon | Thunder;

/** 物理の世界。 */
export class GameWorld {
  /** 世界にいる物。 */
  readonly entities: Entity[] = [];
  /** 始まってからの時間。 */
  time = 0;

  private readonly physics: World;
  /** 地面。シーソーや糸の、動かない側をつなぐ。 */
  private readonly ground: Body;
  private readonly air: Air;
  private readonly hits: Hit[] = [];
  /** この 1 コマの間に、もちうさが何かを突き破って残す勢い。 */
  private readonly breakthroughs = new Map<Mochi, number>();
  /** 計算する直前の、もちうさの速さ。 */
  private readonly incoming = new Map<Mochi, Vec>();
  /** この 1 コマの間に、何かが触れた風船とかみなり雲。 */
  private readonly touched = new Set<Touchy>();
  /** 動かない足場の、上の面。雷は、ここで止まる。 */
  private readonly roofs: readonly { readonly left: number; readonly right: number; readonly top: number }[];
  private nextId = 1;

  /**
   * @param layout ステージの配置
   * @param emit 起きたことの届け先
   * @param rule いつもと違う決まり
   */
  constructor(
    layout: StageLayout,
    private readonly emit: (event: GameEvent) => void,
    private readonly rule: StageRule = {},
  ) {
    this.air = airOf(layout, rule);
    this.roofs = layout.terrain.map(({ points }) => ({ left: Math.min(...points.map((p) => p.x)), right: Math.max(...points.map((p) => p.x)), top: Math.max(...points.map((p) => p.y)) }));
    this.physics = new World({ gravity: { x: 0, y: -GRAVITY * this.air.gravity } });
    this.ground = this.physics.createBody();
    this.buildTerrain(layout);
    const byIndex = layout.pieces.map((piece) => (piece.type === 'bell' || piece.type === 'balloon' || piece.type === 'thread' ? null : this.addPiece(piece)));
    // 鐘と風船と糸は、結ぶ相手ができてから付ける
    for (const piece of layout.pieces) {
      if (piece.type === 'bell') {
        const beam = byIndex[piece.beam];
        if (beam?.kind !== 'block') throw new Error('鐘をぶら下げる積み木が見つかりません');
        this.addBell(piece, beam);
      } else if (piece.type === 'balloon') {
        const load = byIndex[piece.load];
        if (load?.kind !== 'block' && load?.kind !== 'tanuki') throw new Error('風船でつるす物が見つかりません');
        this.addBalloon(piece, load);
      } else if (piece.type === 'thread') {
        const load = byIndex[piece.load];
        if (load?.kind !== 'tanuki') throw new Error('糸でつるすたぬきが見つかりません');
        this.addThread(piece, load);
      }
    }
    this.fallAsleep();
    this.physics.on('begin-contact', (contact) => this.onBeginContact(contact));
    this.physics.on('post-solve', (contact, impulse) => this.onPostSolve(contact, impulse));
  }

  /** もちうさの大きさの倍率。 */
  private get size(): number {
    return this.rule.size ?? 1;
  }

  /** 残っているたぬき。 */
  get tanukis(): Tanuki[] {
    return this.entities.filter((e): e is Tanuki => e.kind === 'tanuki');
  }

  /** 残っている積み木。 */
  get blocks(): Block[] {
    return this.entities.filter((e): e is Block => e.kind === 'block');
  }

  /** 飛んでいるもちうさ。 */
  get mochis(): Mochi[] {
    return this.entities.filter((e): e is Mochi => e.kind === 'mochi');
  }

  /** 残っている風船。 */
  get balloons(): Balloon[] {
    return this.entities.filter((e): e is Balloon => e.kind === 'balloon');
  }

  /** 1 コマ進める。 */
  step(): void {
    for (const entity of this.entities) copyPose(entity.prev, entity.pose);
    this.incoming.clear();
    for (const mochi of this.mochis) {
      const v = mochi.body.getLinearVelocity();
      this.incoming.set(mochi, { x: v.x, y: v.y });
    }
    this.blow();
    this.spout();
    for (const mochi of this.mochis) this.gather(mochi);

    this.physics.step(STEP, 8, 4);
    this.time += STEP;

    this.resolveHits();
    for (const item of this.touched) this.trigger(item);
    this.touched.clear();
    for (const mochi of this.mochis) this.updateMochi(mochi);
    this.updateFuses();
    const warped = this.warp();
    this.sweepOutside();
    for (const entity of this.entities) readPose(entity.pose, entity.body);
    // 出てきた所まで、間を飛んだようには見せない
    for (const mochi of warped) copyPose(mochi.prev, mochi.pose);
  }

  /** もちうさをパチンコから飛ばす。 */
  launch(kind: MochiKind, pull: Vec): Mochi {
    const mochi = this.addMochi(kind, MOCHI[kind].radius * this.size, { x: SLING.x + pull.x, y: SLING.y + pull.y }, launchVelocity(pull), true);
    mochi.released = hasPassedSling(mochi.pose, launchVelocity(pull));
    mochi.body.setGravityScale(mochi.released ? 1 : 0);
    for (const entity of this.entities) if (entity.kind === 'geyser') entity.spent = false;
    this.emit({ type: 'launch', mochi, power: pullPower(pull) });
    return mochi;
  }

  /**
   * 飛んでいるもちうさの技を使う。
   * @returns 技が出たか
   */
  useAbility(mochi: Mochi): boolean {
    const { ability } = MOCHI[mochi.type];
    if (ability === 'none' || !mochi.alive || !mochi.hasAbility || !mochi.released || mochi.sinceAbility !== null) return false;
    if (mochi.sinceHit !== null && !LATE_ABILITIES.includes(ability)) return false;

    mochi.sinceAbility = 0;
    this.emit({ type: 'ability', mochi, ability });
    const v = mochi.body.getLinearVelocity();
    const speed = Math.hypot(v.x, v.y) || 1;
    if (ability === 'split') {
      this.remove(mochi);
      const radius = ABILITY.split.radius * this.size;
      for (const side of [-1, 0, 1]) {
        const velocity = rotate(v, side * ABILITY.split.spread);
        const offset = rotate({ x: 0, y: side * radius }, Math.atan2(v.y, v.x));
        const at = { x: mochi.pose.x + offset.x, y: Math.max(radius, mochi.pose.y + offset.y) };
        this.addMochi(mochi.type, radius, at, velocity, false).released = true;
      }
    } else if (ability === 'dash') {
      const boost = ABILITY.dash.speed / speed;
      mochi.body.setLinearVelocity({ x: v.x * boost, y: v.y * boost });
      mochi.body.setGravityScale(ABILITY.dash.gravityScale);
    } else if (ability === 'stomp') {
      mochi.body.setLinearVelocity({ x: v.x * 0.1, y: -ABILITY.stomp.speed });
      mochi.body.setAngularVelocity(0);
    } else if (ability === 'turn') {
      // 今の向きから時計回りに、真後ろを向くまで回る
      mochi.turning = Math.atan2(v.y, v.x) + Math.PI;
      mochi.body.setGravityScale(0);
    } else if (ability === 'grow') {
      this.grow(mochi);
    } else if (ability === 'hop') {
      const side = v.x < -0.5 ? -1 : 1;
      mochi.body.setLinearVelocity({ x: side * Math.max(ABILITY.hop.forward, Math.abs(v.x) * ABILITY.hop.keep), y: ABILITY.hop.lift });
      mochi.body.setAwake(true);
      // もう一度飛び始めたのと同じ。止まっていても、まだ片づけない
      mochi.sinceHit = null;
      mochi.still = 0;
    } else if (ability === 'pull') {
      mochi.body.setLinearVelocity({ x: v.x * 0.12, y: v.y * 0.12 });
      mochi.body.setGravityScale(0);
    } else if (ability === 'glide') {
      const side = v.x < 0 ? -1 : 1;
      mochi.body.setLinearVelocity({ x: side * Math.max(ABILITY.glide.forward, Math.abs(v.x)), y: Math.max(ABILITY.glide.lift, v.y * 0.35) });
      mochi.body.setGravityScale(ABILITY.glide.gravityScale);
    }
    return true;
  }

  /** もちうさを片づける。 */
  dismiss(mochi: Mochi): void {
    if (!mochi.alive) return;
    this.remove(mochi);
    this.emit({ type: 'vanish', mochi });
  }

  /** もちうさ以外の物が、ほとんど動いていないか。 */
  isCalm(): boolean {
    const hanging = new Set<Entity>(this.entities.flatMap((e) => (e.kind === 'balloon' || e.kind === 'thread' ? [e.load] : [])));
    return this.entities.every((entity) => {
      if (entity.kind === 'geyser') return entity.erupting === null;
      if (entity.kind === 'mochi' || !entity.body.isAwake() || hanging.has(entity)) return true;
      if (entity.kind === 'firework' && entity.fuse !== null) return false;
      const v = entity.body.getLinearVelocity();
      // ぶら下がった鐘は揺れ続けるので、待たない
      return entity.kind === 'bell' || (Math.hypot(v.x, v.y) < 0.18 && Math.abs(entity.body.getAngularVelocity()) < 0.35);
    });
  }

  /** 眠っている積み木をすべて起こす。置いただけで崩れないかを確かめるのに使う。 */
  wakeAll(): void {
    for (const entity of this.entities) entity.body.setAwake(true);
  }

  // ---- 組み立て ----

  private buildTerrain(layout: StageLayout): void {
    this.ground.createFixture({
      shape: new Edge({ x: WORLD_BOUNDS.left * 3, y: -SKIN }, { x: WORLD_BOUNDS.right * 2, y: -SKIN }),
      friction: 0.9,
      restitution: 0.1,
    });
    for (const { points } of layout.terrain) {
      this.physics.createBody().createFixture({ shape: new Polygon(insetConvex(points, SKIN)), friction: 0.85, restitution: 0.1 });
    }
  }

  /**
   * すべての物を眠らせる。誰かが触れるまで動かないので、狙っている間に崩れない。
   *
   * 物理エンジンは、触れ合う物の組を初めて見つけたときに両方を起こす。
   * 先に時間を進めずに 1 回計算して、組をすべて見つけさせてから眠らせる。
   */
  private fallAsleep(): void {
    this.physics.step(0);
    for (const { body } of this.entities) if (body.isDynamic()) body.setAwake(false);
  }

  /** @returns 置いた物。形のない風や鳥居なら null */
  private addPiece(piece: Exclude<Piece, { type: 'bell' | 'balloon' | 'thread' }>): Entity | null {
    switch (piece.type) {
      case 'box':
        return this.addBlock(piece, { form: 'box', w: piece.w, h: piece.h }, new Box(piece.w / 2 - SKIN, piece.h / 2 - SKIN));
      case 'roof':
        return this.addBlock(piece, { form: 'roof', w: piece.w, h: piece.h }, new Polygon(insetConvex(roofPoints(piece.w, piece.h), SKIN)));
      case 'ball':
        return this.addBlock(piece, { form: 'ball', r: piece.r }, new Circle(piece.r));
      case 'tanuki': {
        const spec = TANUKI[piece.kind];
        const body = this.addBody(piece, new Polygon(sittingCircle(spec.radius - SKIN, SITTING_FLAT)), TANUKI_DENSITY, 0.8, spec.bounce ?? 0.12);
        const floating = spec.floats ?? false;
        if (floating) body.setGravityScale(0);
        return this.register<Tanuki>({ kind: 'tanuki', type: piece.kind, radius: spec.radius, hp: spec.hp, maxHp: spec.hp, floating, ...this.base(body) });
      }
      case 'firework': {
        const body = this.addBody(piece, new Polygon(sittingCircle(FIREWORK_RADIUS - SKIN, SITTING_FLAT)), 0.8, 0.8, 0.05);
        return this.register<Firework>({ kind: 'firework', hp: FIREWORK.hp, fuse: null, ...this.base(body) });
      }
      case 'drum': {
        const body = this.physics.createBody({ position: { x: piece.x, y: piece.y }, angle: piece.angle });
        // きのこやくらげは、絵のとおりの丸い笠の形にする。正面から当たっても、上へはねる
        const shape = piece.look === 'drum' ? new Box(DRUM.w / 2 - SKIN, DRUM.h / 2 - SKIN) : new Polygon(insetConvex(domePoints(DRUM.w, DRUM.h), SKIN));
        body.createFixture({ shape, friction: 0.05, restitution: 1.02 });
        return this.register<Drum>({ kind: 'drum', look: piece.look, ...this.base(body) });
      }
      case 'seesaw':
        return this.addSeesaw(piece);
      case 'geyser': {
        const body = this.physics.createBody({ position: { x: piece.x, y: piece.y } });
        body.createFixture({ shape: new Box(GEYSER.w / 2 - SKIN, GEYSER.h / 2 - SKIN), friction: 0.8, restitution: 0.1 });
        return this.register<Geyser>({ kind: 'geyser', erupting: null, spent: false, ...this.base(body) });
      }
      case 'thunder': {
        const body = this.physics.createBody({ position: { x: piece.x, y: piece.y } });
        body.createFixture({ shape: new Circle(THUNDER_RADIUS), isSensor: true });
        return this.register<Thunder>({ kind: 'thunder', ...this.base(body) });
      }
      case 'planet':
        this.physics.createBody({ position: { x: piece.x, y: piece.y } }).createFixture({ shape: new Circle(piece.r), friction: 0.9, restitution: 0.3 });
        return null;
      case 'torii':
      case 'stream':
        return null;
    }
  }

  private addSeesaw(piece: Extract<Piece, { type: 'seesaw' }>): Block {
    const shape: BlockShape = { form: 'box', w: piece.w, h: PLANK_THICK };
    const board = this.addBlock({ type: 'box', material: 'wood', x: piece.x, y: piece.y, w: piece.w, h: PLANK_THICK }, shape, new Box(piece.w / 2 - SKIN, PLANK_THICK / 2 - SKIN), SEESAW_TOUGHNESS);
    this.physics.createJoint(new RevoluteJoint({ enableMotor: true, motorSpeed: 0, maxMotorTorque: SEESAW_FRICTION }, this.ground, board.body, { x: piece.x, y: piece.y }));
    return board;
  }

  private addBlock(piece: Extract<Piece, { material: unknown }>, shape: BlockShape, fixture: Shape, toughness = 1): Block {
    const { density, friction, restitution } = MATERIALS[piece.material];
    const body = this.addBody(piece, fixture, density, friction, restitution);
    if (shape.form === 'ball') body.setAngularDamping(0.3);
    const hp = blockHp(piece.material, shape) * toughness;
    return this.register<Block>({ kind: 'block', material: piece.material, shape, hp, maxHp: hp, ...this.base(body) });
  }

  private addBell(piece: Extract<Piece, { type: 'bell' }>, beam: Block): void {
    const { w, h } = BELL;
    // 上がすぼまった、つりがねの形
    const outline = [
      { x: -w / 2, y: -h / 2 },
      { x: w / 2, y: -h / 2 },
      { x: w * 0.4, y: h * 0.2 },
      { x: w * 0.22, y: h / 2 },
      { x: -w * 0.22, y: h / 2 },
      { x: -w * 0.4, y: h * 0.2 },
    ];
    const body = this.addBody(piece, new Polygon(insetConvex(outline, SKIN)), 2.4, 0.5, 0.05);
    body.setAngularDamping(0.8);
    this.physics.createJoint(
      new RopeJoint({
        bodyA: beam.body,
        bodyB: body,
        localAnchorA: { x: piece.x - beam.pose.x, y: -THICK / 2 },
        localAnchorB: { x: 0, y: h / 2 },
        maxLength: piece.rope,
        collideConnected: true,
      }),
    );
    this.register<Bell>({ kind: 'bell', beam, rope: piece.rope, ...this.base(body) });
  }

  /** 風船。その場に浮いていて、触れた物は止めずに通す。 */
  private addBalloon(piece: Extract<Piece, { type: 'balloon' }>, load: Block | Tanuki): void {
    const body = this.physics.createBody({ position: { x: piece.x, y: piece.y } });
    body.createFixture({ shape: new Circle(BALLOON_RADIUS), isSensor: true });
    this.physics.createJoint(
      new RopeJoint({
        bodyA: body,
        bodyB: load.body,
        localAnchorA: { x: 0, y: -BALLOON_RADIUS },
        localAnchorB: piece.knot,
        maxLength: piece.rope,
        collideConnected: true,
      }),
    );
    load.body.setLinearDamping(HANGING_DAMPING.linear);
    load.body.setAngularDamping(HANGING_DAMPING.angular);
    this.register<Balloon>({ kind: 'balloon', load, knot: piece.knot, hue: piece.hue, ...this.base(body) });
  }

  /** 枝からの糸。たぬきは、当たるとぶらぶらゆれる。 */
  private addThread(piece: Extract<Piece, { type: 'thread' }>, load: Tanuki): void {
    const body = this.physics.createBody({ position: { x: piece.x, y: piece.y } });
    this.physics.createJoint(
      new RopeJoint({ bodyA: body, bodyB: load.body, localAnchorA: { x: 0, y: 0 }, localAnchorB: piece.knot, maxLength: piece.rope, collideConnected: true }),
    );
    load.body.setLinearDamping(SWINGING_DAMPING.linear);
    load.body.setAngularDamping(SWINGING_DAMPING.angular);
    this.register<Thread>({ kind: 'thread', load, knot: piece.knot, ...this.base(body) });
  }

  private addMochi(type: MochiKind, radius: number, at: Vec, velocity: Vec, hasAbility: boolean): Mochi {
    const body = this.physics.createDynamicBody({
      position: at,
      linearVelocity: velocity,
      // 速いので、薄い板をすり抜けないように細かく判定する
      bullet: true,
      angularDamping: 0.6,
    });
    this.shapeMochi(body, type, radius);
    return this.register<Mochi>({
      kind: 'mochi', type, radius, hasAbility,
      age: 0, released: false, sinceHit: null, still: 0, sinceAbility: null, stomped: false, turning: 0,
      ...this.base(body),
    });
  }

  private shapeMochi(body: Body, type: MochiKind, radius: number): void {
    const { density, restitution } = MOCHI[type];
    // もちうさどうしは重なってもよい
    body.createFixture({ shape: new Circle(radius), density, friction: 0.7, restitution: this.rule.bounce ?? restitution, filterGroupIndex: -1 });
  }

  private addBody(at: Vec, shape: Shape, density: number, friction: number, restitution: number): Body {
    const body = this.physics.createDynamicBody({ position: { x: at.x, y: at.y }, angularDamping: ANGULAR_DAMPING });
    body.createFixture({ shape, density, friction, restitution });
    return body;
  }

  private base(body: Body): Pick<Entity, 'id' | 'body' | 'pose' | 'prev' | 'alive' | 'lastImpact'> {
    const pose = readPose({ x: 0, y: 0, angle: 0 }, body);
    return { id: this.nextId++, body, pose, prev: { ...pose }, alive: true, lastImpact: -1 };
  }

  private register<T extends Entity>(entity: T): T {
    entity.body.setUserData(entity);
    this.entities.push(entity);
    return entity;
  }

  private remove(entity: Entity): void {
    if (!entity.alive) return;
    entity.alive = false;
    this.physics.destroyBody(entity.body);
    this.entities.splice(this.entities.indexOf(entity), 1);
    for (const other of [...this.entities]) if (other.kind === 'thread' && other.load === entity) this.remove(other);
    // つるす物がなくなった風船は、空へ飛んでいく
    for (const balloon of this.balloons) {
      if (balloon.load !== entity) continue;
      this.remove(balloon);
      this.emit({ type: 'drift', balloon });
    }
  }

  /** 触れられた物が働く。 */
  private trigger(item: Touchy): void {
    if (item.kind === 'balloon') this.pop(item);
    else this.zap(item);
  }

  /** 風船を割る。支えがすべてなくなると、つるしていた物が落ちる。 */
  private pop(balloon: Balloon): void {
    if (!balloon.alive) return;
    const { load } = balloon;
    this.remove(balloon);
    if (!this.balloons.some((other) => other.load === load)) {
      load.body.setLinearDamping(0);
      load.body.setAngularDamping(ANGULAR_DAMPING);
    }
    load.body.setAwake(true);
    this.emit({ type: 'pop', balloon, points: BALLOON_POINTS });
  }

  // ---- ぶつかり ----

  private onBeginContact(contact: Contact): void {
    const a = entityOf(contact.getFixtureA().getBody());
    const b = entityOf(contact.getFixtureB().getBody());
    for (const [self, other] of [[a, b], [b, a]] as const) {
      // 太鼓ではね返っただけのときや、風船や雲に触れただけのときは、まだ飛んでいる途中として扱う
      if (self?.kind === 'mochi' && other?.kind !== 'drum' && other?.kind !== 'balloon' && other?.kind !== 'thunder') self.sinceHit ??= 0;
      if ((self?.kind === 'balloon' && other !== self.load) || self?.kind === 'thunder') {
        if (other && (other.kind === 'mochi' || other.body.getLinearVelocity().length() > POP_SPEED)) this.touched.add(self);
      }
    }
  }

  private onPostSolve(contact: Contact, impulse: ContactImpulse): void {
    const strength = Math.max(...impulse.normalImpulses);
    if (strength < QUIET_IMPULSE) return;
    const point = contact.getWorldManifold(null)?.points[0];
    const a = entityOf(contact.getFixtureA().getBody());
    const b = entityOf(contact.getFixtureB().getBody());
    const fallback = (a ?? b)?.body.getPosition();
    // 計算の途中で物を消すとエンジンが壊れるので、ためておいてあとで処理する
    this.hits.push({ a, b, impulse: strength, x: point?.x ?? fallback?.x ?? 0, y: point?.y ?? fallback?.y ?? 0 });
  }

  private resolveHits(): void {
    this.breakthroughs.clear();
    for (const hit of this.hits.splice(0)) {
      this.strike(hit.a, hit.b, hit);
      this.strike(hit.b, hit.a, hit);
      this.announceImpact(hit);
    }
    for (const [mochi, keep] of this.breakthroughs) {
      const before = this.incoming.get(mochi);
      if (!mochi.alive || !before) continue;
      const after = mochi.body.getLinearVelocity();
      mochi.body.setLinearVelocity({ x: after.x + (before.x - after.x) * keep, y: after.y + (before.y - after.y) * keep });
    }
  }

  /** 片方の物が受ける影響を計算する。 */
  private strike(target: Entity | null, source: Entity | null, hit: Hit): void {
    if (!target?.alive) return;
    const mochi = source?.kind === 'mochi' ? source : null;
    switch (target.kind) {
      case 'block': {
        const power = mochi ? (MOCHI[mochi.type].power[target.material] ?? 1) : 1;
        const broken = this.damageBlock(target, impactDamage(hit.impulse, MATERIALS[target.material].armor, power));
        if (broken && mochi) this.breakThrough(mochi, MATERIALS[target.material].passThrough);
        break;
      }
      case 'tanuki': {
        this.startle(target);
        const power = mochi ? (MOCHI[mochi.type].power.tanuki ?? 1) : 1;
        const gone = this.damageTanuki(target, impactDamage(hit.impulse, TANUKI[target.type].armor, power));
        if (gone && mochi) this.breakThrough(mochi, TANUKI_PASS_THROUGH);
        break;
      }
      case 'firework':
        target.hp -= impactDamage(hit.impulse, FIREWORK.armor);
        if (target.hp <= 0) this.ignite(target);
        break;
      case 'drum':
        if (hit.impulse > 1.5 && this.time - target.lastImpact > IMPACT_INTERVAL) {
          target.lastImpact = this.time;
          this.emit({ type: 'drum', drum: target, strength: Math.min(1, hit.impulse / 14) });
        }
        break;
      case 'mochi':
        if (target.type === 'anko' && target.sinceAbility !== null) this.stomp(target);
        break;
      case 'geyser':
        if (hit.impulse > JET.trigger) this.erupt(target);
        break;
      case 'bell':
      case 'balloon':
      case 'thread':
      case 'thunder':
        break;
    }
  }

  private breakThrough(mochi: Mochi, keep: number): void {
    this.breakthroughs.set(mochi, Math.min(keep, this.breakthroughs.get(mochi) ?? 1));
  }

  /** @returns 壊れたか */
  private damageBlock(block: Block, damage: number): boolean {
    if (damage <= 0 || !block.alive) return false;
    const before = damageLevel(block.hp, block.maxHp);
    block.hp -= damage;
    if (block.hp <= 0) {
      this.remove(block);
      this.emit({ type: 'broken', block, points: MATERIALS[block.material].points });
      return true;
    }
    if (damageLevel(block.hp, block.maxHp) !== before) this.emit({ type: 'crack', block });
    return false;
  }

  /** 浮いていたたぬきが、びっくりして落ちる。 */
  private startle(tanuki: Tanuki): void {
    if (!tanuki.floating) return;
    tanuki.floating = false;
    tanuki.body.setGravityScale(1);
    tanuki.body.setAwake(true);
  }

  /** @returns 葉っぱに戻ったか */
  private damageTanuki(tanuki: Tanuki, damage: number): boolean {
    if (damage <= 0 || !tanuki.alive) return false;
    tanuki.hp -= damage;
    if (tanuki.hp <= 0) {
      this.remove(tanuki);
      this.emit({ type: 'gone', tanuki, points: TANUKI[tanuki.type].points });
      return true;
    }
    this.emit({ type: 'hurt', tanuki });
    return false;
  }

  private announceImpact({ a, b, impulse, x, y }: Hit): void {
    const strength = Math.min(1, impulse / 12);
    const noisy = [a, b].filter((e): e is Entity => e !== null);
    if (noisy.some((e) => this.time - e.lastImpact < IMPACT_INTERVAL)) return;
    for (const entity of noisy) entity.lastImpact = this.time;
    const mochi = a?.kind === 'mochi' ? a : b?.kind === 'mochi' ? b : null;
    this.emit({ type: 'impact', x, y, strength, surface: surfaceOf(a, b), mochi });
  }

  // ---- 技と爆発 ----

  private updateMochi(mochi: Mochi): void {
    const { body } = mochi;
    mochi.age += STEP;
    if (!mochi.released && hasPassedSling(body.getPosition(), body.getLinearVelocity())) {
      mochi.released = true;
      body.setGravityScale(1);
    }
    if (mochi.sinceHit !== null) mochi.sinceHit += STEP;
    if (mochi.sinceAbility !== null) mochi.sinceAbility += STEP;
    const v = body.getLinearVelocity();
    mochi.still = Math.hypot(v.x, v.y) < 0.35 ? mochi.still + STEP : 0;

    const { ability } = MOCHI[mochi.type];
    if (ability === 'dash' && mochi.sinceAbility !== null && (mochi.sinceHit !== null || mochi.sinceAbility > ABILITY.dash.straightTime)) {
      body.setGravityScale(1);
    }
    if (ability === 'turn' && mochi.sinceAbility !== null) this.updateTurn(mochi, mochi.sinceAbility);
    if (ability === 'glide' && mochi.sinceAbility !== null) this.updateGlide(mochi, mochi.sinceAbility);
    if (ability === 'pull' && mochi.sinceAbility !== null && !mochi.stomped && mochi.sinceAbility >= ABILITY.pull.time) {
      // ひと息に固まって、集めた物を締めつける
      mochi.stomped = true;
      mochi.sinceHit ??= 0;
      body.setGravityScale(1);
      const { x, y } = body.getPosition();
      this.blast({ x, y }, ABILITY.pull.squeeze, 'squeeze', 0, mochi);
    }
    if (ability === 'puff') {
      if (mochi.sinceAbility === null && mochi.sinceHit !== null && mochi.sinceHit >= ABILITY.puff.fuse) this.useAbility(mochi);
      if (mochi.sinceAbility !== null && mochi.sinceAbility >= ABILITY.puff.swellTime) {
        const { x, y } = body.getPosition();
        this.remove(mochi);
        this.blast({ x, y }, ABILITY.puff, 'puff', 0);
        this.emit({ type: 'vanish', mochi });
      }
    }
  }

  /** 輪を描いて下へ回りこみ、来た方を向いたら、まっすぐ戻っていく。 */
  private updateTurn(mochi: Mochi, elapsed: number): void {
    const { body } = mochi;
    const { speed, radius, straightTime, gravityScale } = ABILITY.turn;
    if (mochi.sinceHit !== null || (mochi.turning <= 0 && elapsed > straightTime)) {
      mochi.turning = 0;
      body.setGravityScale(1);
      return;
    }
    if (mochi.turning <= 0) return;
    const angle = Math.min(mochi.turning, (speed / radius) * STEP);
    const v = body.getLinearVelocity();
    const k = speed / (v.length() || 1);
    body.setLinearVelocity(rotate({ x: v.x * k, y: v.y * k }, -angle));
    mochi.turning -= angle;
    if (mochi.turning > 0) return;
    mochi.turning = 0;
    mochi.sinceAbility = 0;
    body.setGravityScale(gravityScale);
  }

  /** その場で大きくなる。勢いはそのままなので、重くなった分だけ強く当たる。 */
  private grow(mochi: Mochi): void {
    const { body } = mochi;
    const radius = mochi.radius * ABILITY.grow.scale;
    body.destroyFixture(body.getFixtureList()!);
    this.shapeMochi(body, mochi.type, radius);
    mochi.radius = radius;
    const { x, y } = body.getPosition();
    // 地面にめりこんだまま大きくならないように、少し持ち上げる
    if (y < radius) body.setTransform({ x, y: radius }, body.getAngle());
  }

  /** 葉っぱを広げて、ゆっくり落ちながら進む。何かに当たるか、時間がたつと葉っぱを閉じる。 */
  private updateGlide(mochi: Mochi, elapsed: number): void {
    const { body } = mochi;
    if (mochi.sinceHit !== null || elapsed > ABILITY.glide.time) {
      body.setGravityScale(1);
      return;
    }
    const v = body.getLinearVelocity();
    if (v.y < -ABILITY.glide.sink) body.setLinearVelocity({ x: v.x, y: -ABILITY.glide.sink });
  }

  /** まわりの物を引きよせる。飛んでいる間に 1 コマずつ呼ぶ。 */
  private gather(mochi: Mochi): void {
    if (MOCHI[mochi.type].ability !== 'pull' || mochi.sinceAbility === null || mochi.sinceAbility >= ABILITY.pull.time) return;
    const center = mochi.body.getPosition();
    const { radius, force } = ABILITY.pull;
    for (const { target, body, dx, dy, distance } of this.movable(center, radius)) {
      if (target === mochi) continue;
      if (target.kind === 'tanuki') this.startle(target);
      // 近すぎる物は、行き過ぎないように弱める
      const falloff = (1 - distance / radius) * clamp(distance / 0.8, 0, 1);
      const speed = (force * falloff * STEP) / (0.55 + body.getMass() * 0.3);
      const v = body.getLinearVelocity();
      body.setAwake(true);
      body.setLinearVelocity({ x: v.x + (dx / distance) * speed, y: v.y + (dy / distance) * speed });
    }
  }

  /** 中心のまわりにある、動かせる物。dx と dy は、物から中心への向き。 */
  private movable(center: Vec, radius: number): { target: Entity; body: Body; dx: number; dy: number; distance: number }[] {
    return this.entities.flatMap((target) => {
      const { body } = target;
      if (!body.isDynamic()) return [];
      const at = body.getWorldCenter();
      const [dx, dy] = [center.x - at.x, center.y - at.y];
      const distance = Math.hypot(dx, dy) || 0.01;
      return distance < radius ? [{ target, body, dx, dy, distance }] : [];
    });
  }

  // ---- 空の仕掛け ----

  /** 風や泡や小さな星が、飛んでいるもちうさを動かす。狙いの点線と、同じ計算を使う。 */
  private blow(): void {
    for (const mochi of this.mochis) {
      if (!mochi.released) continue;
      const { body } = mochi;
      const gliding = MOCHI[mochi.type].ability === 'glide' && mochi.sinceAbility !== null && mochi.sinceHit === null;
      const push = drift(this.air, body.getPosition(), body.getLinearVelocity(), gliding ? ABILITY.glide.sail : 1);
      if (push.x !== 0 || push.y !== 0) body.applyForceToCenter({ x: push.x * body.getMass(), y: push.y * body.getMass() }, true);
    }
  }

  /** 鳥居をくぐったもちうさを、もう片方の鳥居から出す。 */
  private warp(): Mochi[] {
    return this.mochis.filter((mochi) => {
      if (!mochi.released) return false;
      const { body, pose } = mochi;
      const passage = passTorii(this.air, pose, body.getPosition(), body.getLinearVelocity());
      if (!passage) return false;
      body.setTransform(passage.position, body.getAngle());
      body.setLinearVelocity(passage.velocity);
      this.emit({ type: 'warp', mochi, from: { x: passage.from.x, y: passage.from.y }, to: { x: passage.to.x, y: passage.to.y } });
      return true;
    });
  }

  /** 温泉が噴き出し始める。 */
  private erupt(geyser: Geyser): void {
    if (geyser.erupting !== null || geyser.spent) return;
    geyser.erupting = 0;
    geyser.spent = true;
    this.emit({ type: 'erupt', geyser });
  }

  /** 噴き出しているお湯が、真上の物を押し上げる。 */
  private spout(): void {
    for (const geyser of this.entities) {
      if (geyser.kind !== 'geyser' || geyser.erupting === null) continue;
      const base = geyser.pose.y + GEYSER.h / 2;
      for (const target of this.entities) {
        const { body } = target;
        const height = body.getPosition().y - base;
        if (!body.isDynamic() || height < -0.2 || height > JET.height || Math.abs(body.getPosition().x - geyser.pose.x) > GEYSER.w / 2 + sizeOf(target) * 0.3) continue;
        if (target.kind === 'tanuki') this.startle(target);
        const v = body.getLinearVelocity();
        const speed = JET.speed * (1 - height / JET.height);
        if (v.y >= speed) continue;
        // 重い物ほど、ゆっくり持ち上がる
        const grip = (JET.grip * STEP) / (0.7 + body.getMass() * 0.25);
        body.setAwake(true);
        body.setLinearVelocity({ x: v.x, y: v.y + (speed - v.y) * Math.min(1, grip) });
      }
      geyser.erupting += STEP;
      if (geyser.erupting >= JET.time) geyser.erupting = null;
    }
  }

  /** かみなり雲が、真下へ雷を落とす。動かない足場で止まるまで、下の物を次々に貫く。 */
  private zap(cloud: Thunder): void {
    if (!cloud.alive) return;
    const { x, y: top } = cloud.pose;
    this.remove(cloud);
    const bottom = this.roofUnder(x, top);
    this.emit({ type: 'zap', x, top, bottom, points: THUNDER.points });
    const struck = this.entities
      .filter((e) => e.kind !== 'mochi' && e.kind !== 'drum' && e.kind !== 'thread' && e.pose.y < top && e.pose.y > bottom - 0.3 && Math.abs(e.pose.x - x) < THUNDER.reach + halfWidth(e))
      .sort((a, b) => b.pose.y - a.pose.y);
    let power: number = THUNDER.power;
    for (const target of struck) {
      if (!target.alive) continue;
      if (target.kind === 'balloon' || target.kind === 'thunder') {
        this.trigger(target);
        continue;
      }
      if (target.body.isDynamic()) {
        const v = target.body.getLinearVelocity();
        target.body.setAwake(true);
        target.body.setLinearVelocity({ x: v.x, y: v.y - THUNDER.push });
      }
      this.shock(target, power);
      power *= THUNDER.keep;
    }
  }

  /** その高さより下にある、いちばん高い足場。なければ地面。 */
  private roofUnder(x: number, y: number): number {
    return this.roofs.reduce((best, { left, right, top }) => (x > left && x < right && top < y && top > best ? top : best), 0);
  }

  /** 離れた所からの威力（爆発や雷）が、物に働く。 */
  private shock(target: Entity, power: number): void {
    if (target.kind === 'block') this.damageBlock(target, impactDamage(power, MATERIALS[target.material].armor));
    else if (target.kind === 'tanuki') {
      this.startle(target);
      this.damageTanuki(target, impactDamage(power, TANUKI[target.type].armor));
    } else if (target.kind === 'firework') this.ignite(target);
    else if (target.kind === 'geyser') this.erupt(target);
  }

  /** 落ちた所に衝撃を広げる。1 匹につき 1 回だけ。 */
  private stomp(mochi: Mochi): void {
    if (mochi.stomped) return;
    mochi.stomped = true;
    const { x, y } = mochi.body.getPosition();
    this.blast({ x, y: y - mochi.radius }, ABILITY.stomp, 'stomp', 0, mochi);
  }

  private ignite(firework: Firework): void {
    if (firework.fuse !== null) return;
    firework.fuse = FIREWORK.fuse;
    this.emit({ type: 'lit', firework });
  }

  private updateFuses(): void {
    for (const entity of [...this.entities]) {
      if (entity.kind !== 'firework' || entity.fuse === null) continue;
      entity.fuse -= STEP;
      if (entity.fuse > 0) continue;
      const { x, y } = entity.body.getPosition();
      this.remove(entity);
      this.blast({ x, y }, FIREWORK.blast, 'firework', FIREWORK.points);
    }
  }

  private blast(center: Vec, spec: BlastSpec, cause: BlastCause, points: number, self: Entity | null = null): void {
    this.emit({ type: 'blast', x: center.x, y: center.y, radius: spec.radius, cause, points });
    for (const target of [...this.entities]) {
      // 前の対象が壊れたはずみで、もう世界にいないことがある
      if (target === self || target.kind === 'drum' || target.kind === 'thread' || !target.alive) continue;
      if (target.kind === 'balloon' || target.kind === 'thunder') {
        if (Math.hypot(target.pose.x - center.x, target.pose.y - center.y) < spec.radius + sizeOf(target)) this.trigger(target);
        continue;
      }
      const { body } = target;
      const effect = blastEffect(center, body.getWorldCenter(), sizeOf(target), body.getMass(), spec);
      if (!effect) continue;
      const v = body.getLinearVelocity();
      if (body.isDynamic()) {
        body.setAwake(true);
        body.setLinearVelocity({ x: v.x + effect.velocity.x, y: v.y + effect.velocity.y });
        body.setAngularVelocity(body.getAngularVelocity() - effect.velocity.x * 0.15);
      }
      this.shock(target, spec.damage * effect.falloff);
    }
  }

  /** 画面のはるか外へ出た物を片づける。 */
  private sweepOutside(): void {
    for (const entity of [...this.entities]) {
      const { x, y } = entity.body.getPosition();
      if (x > WORLD_BOUNDS.left && x < WORLD_BOUNDS.right && y > WORLD_BOUNDS.bottom) continue;
      this.remove(entity);
      if (entity.kind === 'tanuki') this.emit({ type: 'gone', tanuki: entity, points: TANUKI[entity.type].points });
      if (entity.kind === 'mochi') this.emit({ type: 'vanish', mochi: entity });
    }
  }
}

function entityOf(body: Body): Entity | null {
  return (body.getUserData() as Entity | undefined) ?? null;
}

function readPose(pose: Pose, body: Body): Pose {
  const { x, y } = body.getPosition();
  pose.x = x;
  pose.y = y;
  pose.angle = body.getAngle();
  return pose;
}

function copyPose(to: Pose, from: Pose): void {
  to.x = from.x;
  to.y = from.y;
  to.angle = from.angle;
}

/** 中心から表面までのおよその距離。 */
function sizeOf(entity: Entity): number {
  switch (entity.kind) {
    case 'block':
      return entity.shape.form === 'ball' ? entity.shape.r : Math.min(entity.shape.w, entity.shape.h) / 2;
    case 'tanuki':
    case 'mochi':
      return entity.radius;
    case 'firework':
      return FIREWORK_RADIUS;
    case 'bell':
      return BELL.w / 2;
    case 'drum':
      return DRUM.h / 2;
    case 'balloon':
      return BALLOON_RADIUS;
    case 'thread':
      return 0;
    case 'geyser':
      return GEYSER.w / 2;
    case 'thunder':
      return THUNDER_RADIUS;
  }
}

/** 今の傾きでの、中心から左右の端までの長さ。 */
function halfWidth(entity: Entity): number {
  if (entity.kind !== 'block' || entity.shape.form === 'ball') return sizeOf(entity);
  const { w, h } = entity.shape;
  const { angle } = entity.pose;
  return (Math.abs(Math.cos(angle)) * w + Math.abs(Math.sin(angle)) * h) / 2;
}

/** ぶつかった 2 つのうち、音の決め手になる方を選ぶ。 */
function surfaceOf(a: Entity | null, b: Entity | null): Surface {
  const kinds = [a, b].map((e): Surface => {
    if (e === null || e.kind === 'balloon' || e.kind === 'thread' || e.kind === 'thunder') return 'ground';
    return e.kind === 'block' ? e.material : e.kind === 'geyser' ? 'stone' : e.kind;
  });
  const order: readonly Surface[] = ['tanuki', 'bell', 'drum', 'firework', 'melon', 'pumpkin', 'egg', 'crystal', 'ice', 'coral', 'bamboo', 'wood', 'stone', 'paper', 'straw', 'cloud', 'snow', 'sand', 'mochi', 'ground'];
  return order.find((s) => kinds.includes(s)) ?? 'ground';
}
