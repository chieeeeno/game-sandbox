/** 遊んでいる画面。かごと中のパン、つないだ印、消えるときの演出を描く。 */
import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { LOOKS } from '../art/looks';
import { clamp, damp, distance } from '../core/math';
import type { Vec } from '../core/math';
import { createRandom } from '../core/random';
import { Timeline } from '../core/timeline';
import { BOMB_CHAIN, FEVER } from '../game/balance';
import { outline, SHAPES } from '../game/board';
import type { Piece } from '../game/board';
import type { BreadKind } from '../game/breads';
import type { GameEvent, Popped } from '../game/events';
import { canLink, isNear } from '../game/links';
import type { Session } from '../game/session';
import type { ThemeId } from '../meta/themes';
import { FONT } from '../ui/font';
import { prefersCalm } from './calm';
import { Flights, FLIGHT_TIME } from './flights';
import { layoutOf, toBoard, toScreen } from './layout';
import type { Insets, Layout, Viewport } from './layout';
import { BASKET_TOP } from './library';
import { blend, BREAD_COLORS, CONFETTI } from './palette';
import { Particles } from './particles';
import { PieceView } from './pieceView';
import { Popups } from './popups';
import { Awning, Shop } from './shop';
import { SkillFx } from './skillFx';
import type { TextureStore } from './textures';
import { Weather } from './weather';

const INK = 0x5b3a2e;

/** つないだ数に合わせた、線の色と数字の色。 */
function chainColor(count: number): number {
  if (count >= 12) return 0xff8fd0;
  if (count >= BOMB_CHAIN) return 0xffc83d;
  return count >= 3 ? 0xfff0a0 : 0xffffff;
}

const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

/** 遊んでいる画面。 */
export class BoardView {
  readonly root = new Container();
  /** 今の割りつけ。画面の部品も、これに合わせて並べる。 */
  layout: Layout;
  private readonly shop: Shop;
  private readonly weather: Weather;
  private readonly glow = new Graphics();
  /** 盤面の単位で描く入れ物。原点はかごの底のまんなか。 */
  private readonly world = new Container();
  private readonly cloth = new Sprite();
  /** フィーバーなどのときに、布の上に重ねる色。 */
  private readonly veil = new Graphics();
  private readonly rays: Sprite;
  /** 光のすじやスキルの演出を、かごの内側だけに見せる型。 */
  private readonly stencils = [new Graphics(), new Graphics()] as const;
  private readonly rim = new Sprite();
  private readonly gauge = new Graphics();
  private readonly pieces = new Container({ sortableChildren: true });
  private readonly links = new Graphics();
  private readonly particles: Particles;
  private readonly fx: SkillFx;
  private readonly popups = new Popups();
  private readonly flights: Flights;
  private readonly timeline = new Timeline();
  private readonly awning: Awning;
  private readonly counter: Text;
  private readonly views = new Map<number, PieceView>();
  private readonly random = createRandom(77);
  private readonly calm = prefersCalm();
  private time = 0;
  private trauma = 0;
  private fever = 0;
  private freeze = 0;
  private mix = 0;
  private sprinkle = 0;
  private counterPop = 0;

  constructor(private readonly store: TextureStore, private readonly session: Session, private viewport: Viewport, insets: Insets, private readonly theme: ThemeId = 'asa') {
    this.layout = layoutOf(viewport, insets);
    this.shop = new Shop(store, theme);
    this.weather = new Weather(store, LOOKS[theme].weather);
    this.particles = new Particles(store);
    this.fx = new SkillFx(store, this.particles, (strength) => this.quake(strength));
    this.awning = new Awning(store, theme);
    this.flights = new Flights(store);
    this.rays = store.sprite('particle/rays');
    this.rays.alpha = 0;
    this.rays.mask = this.stencils[0];
    this.fx.root.mask = this.stencils[1];
    this.links.zIndex = 100;
    this.pieces.addChild(this.links);
    this.counter = new Text({ text: '', style: { fontFamily: FONT, fontSize: 46, fill: '#fff', stroke: { color: '#5b3a2e', width: 11, join: 'round' }, padding: 10 }, resolution: 2 });
    this.counter.anchor.set(0.5);
    this.counter.visible = false;
    this.world.addChild(this.cloth, this.veil, ...this.stencils, this.rays, this.pieces, this.fx.root, this.particles.root, this.rim, this.gauge);
    this.root.addChild(this.shop.root, this.weather.root, this.glow, this.world, this.awning.root, this.flights.root, this.counter, this.popups.root);
    this.arrange();
  }

  /** 画面の大きさが変わった。 */
  resize(viewport: Viewport, insets: Insets): void {
    this.viewport = viewport;
    this.layout = layoutOf(viewport, insets);
    this.arrange();
  }

  /** 画面の位置を、盤面の位置に直す。 */
  toBoard(p: Vec): Vec {
    return toBoard(this.layout, p);
  }

  /** 盤面の位置を、画面の位置に直す。 */
  toScreen(p: Vec): Vec {
    return toScreen(this.layout, p);
  }

  /**
   * 1 コマ描く。
   * @param dt 経過した秒数。止まっている間は 0
   * @param alpha 物理計算の 1 コマの、途中まで進んだ割合
   */
  update(dt: number, alpha: number): void {
    this.time += dt;
    this.timeline.update(dt);
    // 縦長の画面ではかごでほとんど隠れるので、横に余りのあるときだけ降らせる
    if (this.layout.shape === 'wide') this.weather.update(this.viewport, dt);
    this.updatePieces(dt, alpha);
    this.drawLinks();
    this.updateMood(dt);
    this.fx.update(dt);
    this.particles.update(dt);
    this.flights.update(dt);
    this.popups.update(dt, this.viewport.width, (p) => this.toScreen(p));
    this.updateCounter(dt);
    this.trauma = Math.max(0, this.trauma - dt * 2.2);
    const shake = this.calm ? 0 : this.trauma ** 2 * 11;
    this.world.position.set(this.layout.origin.x + Math.sin(this.time * 83) * shake, this.layout.origin.y + Math.sin(this.time * 97 + 1) * shake);
  }

  /**
   * 消えたパンを、お客さんのところへ飛ばす。
   * @param from 盤面の位置
   * @param to 画面の位置
   */
  deliver(kind: BreadKind, from: Vec, to: Vec): void {
    this.flights.send(kind, this.toScreen(from), to, this.layout.scale);
  }

  /** 最後のパンが届いたら、お客さんのまわりにハートを散らす。at は画面の位置。 */
  thank(at: Vec): void {
    this.timeline.add(FLIGHT_TIME, () => {
      const spot = this.toBoard(at);
      for (let i = 0; i < 9; i++) this.particles.emit({ kind: i % 3 === 0 ? 'star' : 'heart', x: spot.x + (this.random() - 0.5) * 1.6, y: spot.y, vx: (this.random() - 0.5) * 7, vy: 4 + this.random() * 5, gravity: 9, life: 0.9 + this.random() * 0.4, size: [0.55, 0.35], spin: (this.random() - 0.5) * 4 });
    });
  }

  /** 起きたことに合わせた演出をする。 */
  handle(event: GameEvent): void {
    switch (event.type) {
      case 'link':
        this.views.get(event.piece.id)?.bump(0.7);
        this.counterPop = 1;
        this.particles.emit({ kind: 'ring', ...this.spot(event.piece), life: 0.26, size: [0.7, 1.9], alpha: 0.8, tint: chainColor(event.count) });
        break;
      case 'unlink':
        this.counterPop = 0.5;
        break;
      case 'pop':
        this.burst(event.piece);
        break;
      case 'cleared':
        this.praise(event);
        break;
      case 'blast':
        this.popcorn(event, event.radius);
        break;
      case 'bomb':
        this.particles.emit({ kind: 'puff', x: event.x, y: event.y, life: 0.4, size: [0.9, 1.9], alpha: 0.9 });
        this.sparkle(event, 7, 0xffe066);
        for (const view of this.views.values()) if (distance(view.at, event) < 0.3) view.appear();
        break;
      case 'convert':
        this.views.get(event.piece.id)?.appear();
        this.particles.emit({ kind: 'puff', ...this.spot(event.piece), life: 0.34, size: [0.8, 1.6], alpha: 0.85 });
        break;
      case 'grow':
        this.quake(0.35);
        this.particles.emit({ kind: 'puff', ...this.spot(event.piece), life: 0.45, size: [1.4, 2.8], alpha: 0.9 });
        this.sparkle(this.spot(event.piece), 9, 0xffe066);
        break;
      case 'coins':
        for (let i = 0; i < 8; i++) this.particles.emit({ kind: 'coin', x: event.x, y: event.y, vx: (this.random() - 0.5) * 9, vy: 6 + this.random() * 7, gravity: 26, life: 0.9, size: [0.5, 0.42], spin: (this.random() - 0.5) * 8 });
        this.popups.add(`コイン +${event.count}`, event, { size: 24, color: '#ffe27a', outline: '#8a5313', life: 1, rise: 46 });
        break;
      case 'extra':
        this.popups.add(`+${event.seconds}びょう`, event, { size: 30, color: '#a8e8ff', outline: '#24618a', life: 1.2, rise: 50 });
        break;
      case 'fever':
        this.quake(0.45);
        for (let i = 0; i < 46; i++) this.confetti(true);
        break;
      case 'skill':
        this.fx.play(event.skill, event.lead, event.path, this.shape);
        break;
      case 'shake':
        this.quake(0.7);
        for (const view of this.views.values()) view.show('wow', 0.9);
        break;
      case 'hint':
        for (const piece of event.pieces) this.views.get(piece.id)?.wave(1.3);
        break;
      case 'guest':
        // ほしいと言われたパンが、手をあげるようにゆれる
        for (const view of this.views.values()) if (view.piece.kind === event.visit.kind) view.wave(1.1);
        break;
      case 'timeUp':
        for (const view of this.views.values()) view.show('happy', 6);
        break;
      default:
        break;
    }
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }

  private get shape(): (typeof SHAPES)['tall'] {
    return SHAPES[this.layout.shape];
  }

  private spot(piece: Piece): Vec {
    return this.views.get(piece.id)?.at ?? { x: piece.prev.x, y: piece.prev.y };
  }

  private quake(strength: number): void {
    this.trauma = Math.min(1, this.trauma + strength);
  }

  private arrange(): void {
    const { layout, viewport } = this;
    const { shape, scale, origin, frame, roof } = layout;
    this.world.scale.set(scale);
    this.world.position.set(origin.x, origin.y);
    this.store.swap(this.cloth, `cloth/${this.theme}/${shape}`);
    this.store.swap(this.rim, `basket/${shape}/rim`);
    const inside = outline(this.shape, this.shape.height + BASKET_TOP).flatMap((p) => [p.x, -p.y]);
    for (const area of [this.veil, ...this.stencils]) area.clear().poly(inside).fill(0xffffff);
    this.popups.top = frame.top + 14;

    const floor = Math.min(viewport.height - 8, frame.top + frame.height * 0.8);
    this.shop.resize(viewport, floor, Math.max(34, scale * 0.9));
    this.shop.clear();
    const side = frame.left;
    // 横に余っているときは、棚を飾る。背の低い画面では、お客さんに重なるので出さない
    if (side > 170 && viewport.height > 480) {
      const unit = clamp(side / 7.2, 16, 60);
      for (const [i, x] of [side / 2, viewport.width - side / 2].entries()) this.shop.put(i === 0 ? 'shelf0' : 'shelf1', x, frame.top + frame.height * 0.52, unit, 0.9);
    }
    this.awning.resize(viewport, roof + 6);
  }

  private updatePieces(dt: number, alpha: number): void {
    const { board, chain } = this.session;
    const last = chain.at(-1);
    const mix = this.session.mixLeft > 0;
    const alive = new Set<number>();
    for (const piece of board.pieces) {
      alive.add(piece.id);
      let view = this.views.get(piece.id);
      if (!view) {
        // 上から落ちてきたのではなく、その場にできた物は、ぽんっと大きくなって出てくる
        view = new PieceView(this.store, piece, this.random, piece.landed);
        this.views.set(piece.id, view);
        this.pieces.addChild(view.root);
      }
      const linked = piece.state === 'linked';
      const friend = last !== undefined && piece.kind !== null && (mix || piece.kind === last.kind);
      view.update(dt, { linked, dim: last !== undefined && !linked && !friend, alpha });
    }
    for (const [id, view] of this.views) {
      if (alive.has(id)) continue;
      view.destroy();
      this.views.delete(id);
    }
  }

  /** つないだパンを、シールのふちのような線で囲む。 */
  private drawLinks(): void {
    const { chain } = this.session;
    this.links.clear();
    if (chain.length === 0) return;
    const spots = chain.map((piece) => ({ ...this.spot(piece), r: piece.r }));
    const color = chainColor(this.session.linked);
    const draw = (grow: number, width: number, tint: number): void => {
      spots.forEach((p, i) => {
        this.links.circle(p.x, -p.y, p.r * 1.13 + grow).fill(tint);
        const next = spots[i + 1];
        if (next) this.links.moveTo(p.x, -p.y).lineTo(next.x, -next.y).stroke({ width, color: tint });
      });
    };
    draw(0.15, 0.5, INK);
    draw(0.085, 0.37, color);
    // 次につなげるパンを、輪で囲む。塗りつぶすと顔が隠れてしまう
    const last = chain.at(-1)!;
    for (const piece of this.session.board.pieces) {
      if (piece.state !== 'free' || !canLink(last, piece, this.session.mixLeft > 0) || !isNear(last, piece)) continue;
      const p = this.spot(piece);
      this.links.circle(p.x, -p.y, piece.r * 1.04 + 0.05 + Math.sin(this.time * 9) * 0.03).stroke({ width: 0.09, color: 0xffffff, alpha: 0.95 });
    }
  }

  private updateCounter(dt: number): void {
    const { chain, linked } = this.session;
    const last = chain.at(-1);
    this.counter.visible = last !== undefined && linked >= 2;
    if (!last || !this.counter.visible) return;
    this.counterPop = damp(this.counterPop, 0, 12, dt);
    const text = String(linked);
    if (this.counter.text !== text) {
      this.counter.text = text;
      this.counter.style.fill = css(chainColor(linked));
    }
    const p = this.toScreen(this.spot(last));
    const size = clamp(this.layout.scale / 50, 0.75, 1.7) * (0.8 + Math.min(linked, 14) * 0.035);
    this.counter.scale.set(size * (1 + this.counterPop * 0.35));
    this.counter.position.set(clamp(p.x, 34, this.viewport.width - 34), Math.max(this.layout.frame.top + 24, p.y - this.layout.scale * 1.25));
  }

  /** フィーバーなどに合わせて、かごの色やふちの光を変える。 */
  private updateMood(dt: number): void {
    const { session, shape } = this;
    this.fever = damp(this.fever, session.isFever ? 1 : 0, 6, dt);
    this.freeze = damp(this.freeze, session.freezeLeft > 0 ? 1 : 0, 7, dt);
    this.mix = damp(this.mix, session.mixLeft > 0 ? 1 : 0, 7, dt);
    // 水色の布に色を掛けると濁るので、上から重ねる
    const rainbow = blend(0xffb8dd, 0xb8f0c4, (Math.sin(this.time * 5) + 1) / 2);
    this.veil.tint = blend(blend(0xffc94f, 0xa99cff, this.freeze), rainbow, this.mix);
    this.veil.alpha = Math.max(this.fever * 0.82, this.freeze * 0.6, this.mix * 0.7);
    this.rays.alpha = this.fever * 0.7;
    this.rays.rotation += dt * 0.35;
    this.rays.position.set(0, -shape.height * 0.45);
    this.rays.scale.set((shape.width / 16) * 1.15 * this.store.get('particle/rays').metersPerPixel);
    this.rim.tint = blend(0xffffff, 0xfff0a8, this.fever * (0.6 + Math.sin(this.time * 12) * 0.4));
    this.glow.clear();
    if (this.fever > 0.02) this.glow.rect(0, 0, this.viewport.width, this.viewport.height).fill({ color: 0xff9a3c, alpha: this.fever * 0.42 });
    if (session.isFever && !this.calm) {
      this.sprinkle += dt * 14;
      while (this.sprinkle > 1) {
        this.sprinkle--;
        this.confetti(false);
      }
    }
    this.drawGauge();
  }

  /** フィーバーのたまり具合。かごのふちが、下から上へこんがり光っていく。 */
  private drawGauge(): void {
    const { session, shape } = this;
    const { gauge, left } = session.fever;
    const amount = clamp(session.isFever ? left / FEVER.time : gauge, 0, 1);
    const points = outline(shape, shape.height + BASKET_TOP).map((p) => ({ x: p.x + Math.sign(p.x) * 0.17, y: p.y - (p.y < 1.3 ? 0.17 : 0) }));
    const right = [{ x: 0, y: -0.17 }, ...points.filter((p) => p.x > 0)];
    this.gauge.clear();
    if (amount <= 0.01) return;
    const total = right.slice(1).reduce((sum, p, i) => sum + distance(p, right[i]!), 0) - BASKET_TOP;
    const color = session.isFever ? blend(0xfff7b0, 0xffffff, (Math.sin(this.time * 14) + 1) / 2) : blend(0xffe45c, 0xff6a3c, amount);
    for (const side of [1, -1]) {
      let remain = total * amount;
      const trace = (): void => {
        remain = total * amount;
        this.gauge.moveTo(0, 0.17);
        for (let i = 1; i < right.length && remain > 0; i++) {
          const [a, b] = [right[i - 1]!, right[i]!];
          const len = distance(a, b);
          const k = Math.min(1, remain / len);
          this.gauge.lineTo((a.x + (b.x - a.x) * k) * side, -(a.y + (b.y - a.y) * k));
          remain -= len;
        }
      };
      trace();
      this.gauge.stroke({ width: 0.24, color: 0x8a4a1c, alpha: 0.55, cap: 'round', join: 'round' });
      trace();
      this.gauge.stroke({ width: 0.15, color, cap: 'round', join: 'round' });
    }
  }

  /** パンが消えた。パンくずと湯気がとぶ。 */
  private burst({ x, y, kind, r }: Popped): void {
    const [main, sub] = BREAD_COLORS[kind];
    const size = r / 0.6;
    this.particles.emit({ kind: 'puff', x, y, life: 0.32, size: [0.7 * size, 1.5 * size], alpha: 0.8 });
    this.particles.emit({ kind: 'ring', x, y, life: 0.28, size: [0.7 * size, 2.1 * size], alpha: 0.9, tint: main });
    for (let i = 0; i < 5; i++) {
      const a = this.random() * Math.PI * 2;
      const speed = 3 + this.random() * 5;
      this.particles.emit({ kind: 'crumb', x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed + 3, gravity: 24, life: 0.55 + this.random() * 0.3, size: [0.3 * size, 0.14], spin: (this.random() - 0.5) * 12, tint: i % 2 === 0 ? main : sub });
    }
    this.particles.emit({ kind: 'star', x, y, vx: (this.random() - 0.5) * 5, vy: 4 + this.random() * 3, gravity: 13, life: 0.6, size: [0.36, 0.2], spin: 6 });
  }

  /** ポップコーンがはじける。 */
  private popcorn({ x, y }: Vec, radius: number): void {
    this.quake(0.55);
    this.particles.emit({ kind: 'glow', x, y, life: 0.3, size: [radius * 1.2, radius * 2.9], alpha: 0.95, tint: 0xfff0b0, glow: true });
    this.particles.emit({ kind: 'ring', x, y, life: 0.36, size: [0.8, radius * 2.4], tint: 0xffffff });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + this.random() * 0.4;
      const speed = 6 + this.random() * 9;
      this.particles.emit({ kind: 'corn', x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed + 4, gravity: 26, drag: 0.6, life: 0.8 + this.random() * 0.4, size: [0.5, 0.4], angle: this.random() * 6, spin: (this.random() - 0.5) * 14 });
    }
  }

  private sparkle({ x, y }: Vec, count: number, tint: number): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      this.particles.emit({ kind: 'spark', x, y, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, drag: 3, life: 0.5, size: [0.4, 0.05], tint, glow: true });
    }
  }

  private confetti(burst: boolean): void {
    const { width, height } = this.shape;
    this.particles.emit({
      kind: 'confetti', x: (this.random() - 0.5) * width * 1.05, y: burst ? height * (0.4 + this.random() * 0.6) : height + 0.6,
      vx: (this.random() - 0.5) * 4, vy: burst ? 3 + this.random() * 6 : -1.5, gravity: burst ? 9 : 2.5, drag: 0.5, life: burst ? 1.6 : 2.6,
      size: [0.3, 0.26], angle: this.random() * 6, spin: (this.random() - 0.5) * 9, sway: 0.25, tint: CONFETTI[Math.floor(this.random() * CONFETTI.length)]!,
    });
  }

  /** 消した数と点を、大きく見せる。 */
  private praise({ count, points, x, y, source, fever }: Extract<GameEvent, { type: 'cleared' }>): void {
    const unit = clamp(this.layout.scale / 50, 0.85, 1.5);
    const spot = { x, y: y + 0.2 };
    if (source === 'chain' && count >= 5) this.popups.add(`${count} つなぎ！`, spot, { size: (22 + Math.min(count, 14) * 1.3) * unit, color: css(chainColor(count)), outline: '#5b3a2e', life: 1.05, rise: 64, angle: -0.06 });
    this.popups.add(`+${points.toLocaleString('en-US')}`, spot, { size: (20 + Math.min(12, points / 1500)) * unit, color: fever ? '#ffe27a' : '#ffffff', outline: fever ? '#b3431c' : '#5b3a2e', life: 0.95, rise: 44 });
  }
}
