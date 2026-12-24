/** 世界ごとの仕掛けの表示。鳥居の渦、風と泡の流れ、小さな星、噴き上がる温泉、落ちる雷。 */
import { Container, Graphics } from 'pixi.js';
import type { Sprite } from 'pixi.js';
import { TORII_COLORS } from '../art/props';
import { clamp, easeOutBack } from '../core/math';
import { createRandom, range } from '../core/random';
import type { Random } from '../core/random';
import { JET } from '../game/damage';
import type { Entity } from '../game/entities';
import type { GameEvent } from '../game/events';
import { GEYSER } from '../game/stages/builder';
import type { Piece, StageLayout } from '../game/stages/types';
import { orbitKey, planetKey, toriiKey } from './library';
import type { Particles } from './particles';
import type { TextureStore } from './textures';

/** 雷が光っている時間。 */
const BOLT_TIME = 0.34;

/** 流れの中を動く 1 粒。at は流れる向き、side はそれと直角の向きの位置（どちらも 0〜1）。 */
interface Mote {
  readonly sprite: Sprite;
  readonly unit: number;
  at: number;
  readonly side: number;
  readonly speed: number;
  readonly size: number;
}

/** 風や泡の流れ 1 つ。 */
interface Current {
  readonly piece: Extract<Piece, { type: 'stream' }>;
  readonly motes: readonly Mote[];
}

/** 噴き上がるお湯。 */
interface Spout {
  readonly geyser: Extract<Entity, { kind: 'geyser' }>;
  readonly sprite: Sprite;
  readonly unit: number;
}

/** 落ちた雷。 */
interface Bolt {
  readonly x: number;
  readonly top: number;
  readonly bottom: number;
  /** ぎざぎざの、横のずれ。 */
  readonly zigzag: readonly number[];
  age: number;
}

/** 仕掛けの表示。 */
export class GimmickView {
  /** 積み木やキャラクターの奥に描く物。 */
  readonly back = new Container();
  /** 手前に描く物。 */
  readonly front = new Container();

  private readonly swirls: { sprite: Sprite; unit: number; pair: number; hurry: number }[] = [];
  private readonly orbits: Sprite[] = [];
  private readonly currents: Current[] = [];
  private readonly spouts: Spout[] = [];
  private readonly bolts: Bolt[] = [];
  private readonly lightning = new Graphics();
  private time = 0;

  constructor(private readonly store: TextureStore, layout: StageLayout, private readonly particles: Particles) {
    const random = createRandom(layout.pieces.length * 71 + 5);
    let planets = 0;
    for (const piece of layout.pieces) {
      if (piece.type === 'stream') this.addCurrent(piece, random);
      else if (piece.type === 'torii') this.addTorii(piece);
      else if (piece.type === 'planet') this.addPlanet(piece, planets++);
    }
    this.front.addChild(this.lightning);
  }

  /** 起きたことを表示に反映する。 */
  handle(event: GameEvent): void {
    if (event.type === 'warp') for (const swirl of this.swirls) swirl.hurry = 1;
    if (event.type === 'zap') this.bolts.push({ x: event.x, top: event.top, bottom: event.bottom, zigzag: Array.from({ length: 9 }, () => Math.random() - 0.5), age: 0 });
    if (event.type === 'erupt') {
      const sprite = this.store.sprite('prop/spout');
      sprite.position.set(event.geyser.pose.x, -event.geyser.pose.y - GEYSER.h * 0.3);
      this.back.addChild(sprite);
      this.spouts.push({ geyser: event.geyser, sprite, unit: sprite.scale.x });
    }
  }

  /** 1 コマ進める。 */
  update(dt: number): void {
    this.time += dt;
    for (const swirl of this.swirls) {
      swirl.hurry = Math.max(0, swirl.hurry - dt * 1.6);
      swirl.sprite.rotation += dt * (1.7 + swirl.hurry * 15);
      swirl.sprite.scale.set(swirl.unit * (1 + Math.sin(this.time * 2.4 + swirl.pair) * 0.05 + swirl.hurry * 0.25));
    }
    for (const orbit of this.orbits) orbit.rotation += dt * 0.12;
    for (const current of this.currents) this.flow(current, dt);
    this.updateSpouts();
    this.updateBolts(dt);
  }

  private addTorii(piece: Extract<Piece, { type: 'torii' }>): void {
    const swirl = this.store.sprite('prop/swirl');
    swirl.tint = TORII_COLORS[piece.pair % TORII_COLORS.length]!.number;
    const gate = this.store.sprite(toriiKey(piece.pair));
    for (const sprite of [swirl, gate]) sprite.position.set(piece.x, -piece.y);
    gate.rotation = -piece.angle;
    this.back.addChild(swirl, gate);
    this.swirls.push({ sprite: swirl, unit: swirl.scale.x, pair: piece.pair, hurry: 0 });
  }

  private addPlanet({ x, y, r, reach }: Extract<Piece, { type: 'planet' }>, index: number): void {
    const orbit = this.store.sprite(orbitKey(reach));
    const planet = this.store.sprite(planetKey(r, index));
    for (const sprite of [orbit, planet]) sprite.position.set(x, -y);
    this.orbits.push(orbit);
    this.back.addChild(orbit, planet);
  }

  private addCurrent(piece: Current['piece'], random: Random): void {
    const isWind = piece.look === 'wind';
    // どこからどこまで流れているのかが分かるように、うっすらと色をつける
    this.back.addChild(new Graphics().roundRect(piece.x - piece.w / 2, -piece.y - piece.h / 2, piece.w, piece.h, 0.5).fill({ color: 0xffffff, alpha: isWind ? 0.2 : 0.15 }));
    const count = Math.round(piece.w * piece.h * (isWind ? 1 : 1.1));
    const motes = Array.from({ length: count }, (): Mote => {
      const sprite = this.store.sprite(isWind ? 'particle/streak' : 'particle/bubble');
      this.back.addChild(sprite);
      return { sprite, unit: sprite.scale.x, at: random(), side: random(), speed: range(random, 0.7, 1.25), size: range(random, 0.16, 0.5) };
    });
    this.currents.push({ piece, motes });
  }

  /** 粒を流れに乗せて動かす。端まで行ったら、反対の端から出す。 */
  private flow({ piece, motes }: Current, dt: number): void {
    const { x, y, w, h, angle, look, speed } = piece;
    const direction = { x: Math.cos(angle), y: Math.sin(angle) };
    // 流れる向きと、それに直角の向きで測った、範囲の大きさ
    const along = Math.abs(direction.x) * w + Math.abs(direction.y) * h;
    const across = Math.abs(direction.y) * w + Math.abs(direction.x) * h;
    for (const mote of motes) {
      mote.at = (mote.at + (dt * mote.speed * speed * (look === 'wind' ? 0.42 : 0.2)) / along) % 1;
      const [a, s] = [(mote.at - 0.5) * along, (mote.side - 0.5) * across + (look === 'bubble' ? Math.sin(this.time * 3 + mote.side * 40) * 0.09 : 0)];
      const [px, py] = [x + direction.x * a - direction.y * s, y + direction.y * a + direction.x * s];
      const inside = Math.abs(px - x) < w / 2 && Math.abs(py - y) < h / 2;
      mote.sprite.visible = inside;
      mote.sprite.position.set(px, -py);
      const fade = clamp(Math.min(mote.at, 1 - mote.at) * 6, 0, 1);
      if (look === 'wind') {
        mote.sprite.rotation = -angle;
        mote.sprite.scale.set(mote.unit * (1.3 + mote.size * 2), mote.unit * 0.8);
        mote.sprite.alpha = 0.75 * fade;
      } else {
        mote.sprite.scale.set(mote.unit * mote.size);
        mote.sprite.alpha = 0.95 * fade;
      }
    }
  }

  private updateSpouts(): void {
    for (let i = this.spouts.length - 1; i >= 0; i--) {
      const { geyser, sprite, unit } = this.spouts[i]!;
      const elapsed = geyser.erupting ?? JET.time;
      const left = JET.time - elapsed;
      if (left <= 0) {
        sprite.destroy();
        this.spouts.splice(i, 1);
        continue;
      }
      // 勢いよくのびて、最後はすっとしぼむ
      const rise = easeOutBack(Math.min(1, elapsed / 0.22), 1.2) * clamp(left / 0.25, 0, 1);
      sprite.scale.set(unit * (1 + Math.sin(this.time * 34) * 0.045), unit * rise);
      sprite.alpha = clamp(left / 0.3, 0, 1) * 0.92;
      if (Math.random() < 0.75) {
        this.particles.emit({ kind: 'drop', x: geyser.pose.x + (Math.random() - 0.5) * 1.6, y: geyser.pose.y + JET.height * rise * (0.75 + Math.random() * 0.25), vx: (Math.random() - 0.5) * 7, vy: Math.random() * 3, gravity: 11, life: 0.7, size: [0.32, 0.16] });
        this.particles.emit({ kind: 'smoke', x: geyser.pose.x + (Math.random() - 0.5) * 1.4, y: geyser.pose.y + Math.random() * JET.height * rise, vx: (Math.random() - 0.5) * 2, vy: 1.5, drag: 1, life: 0.8, size: [0.6, 1.5], alpha: 0.4 });
      }
    }
  }

  private updateBolts(dt: number): void {
    this.lightning.clear();
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const bolt = this.bolts[i]!;
      bolt.age += dt;
      if (bolt.age >= BOLT_TIME) {
        this.bolts.splice(i, 1);
        continue;
      }
      const fade = 1 - bolt.age / BOLT_TIME;
      const points = bolt.zigzag.map((shift, k, { length }) => ({ x: bolt.x + (k === 0 || k === length - 1 ? 0 : shift * 1.1), y: bolt.top + ((bolt.bottom - bolt.top) * k) / (length - 1) }));
      for (const [width, color, alpha] of [[1.5, 0xfff3a0, 0.32], [0.52, 0xffd83d, 1], [0.24, 0xffffff, 1]] as const) {
        this.lightning.moveTo(points[0]!.x, -points[0]!.y);
        for (const p of points.slice(1)) this.lightning.lineTo(p.x, -p.y);
        this.lightning.stroke({ width: width * (0.5 + fade * 0.5), color, alpha: alpha * fade, cap: 'round', join: 'round' });
      }
    }
  }
}
