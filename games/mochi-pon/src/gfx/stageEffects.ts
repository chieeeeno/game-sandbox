/** 起きたことを、煙・破片・火花・文字で演出する。 */
import type { ParticleKind } from '../art/effects';
import { rotate } from '../core/math';
import type { Vec } from '../core/math';
import type { Block, Mochi } from '../game/entities';
import type { GameEvent } from '../game/events';
import type { MaterialId } from '../game/materials';
import { BALLOON_COLORS } from '../art/props';
import { INK } from '../art/svg';
import type { Particles } from './particles';
import type { Popups } from './popups';

/** 壊れたときに飛び散る物。 */
const DEBRIS: Readonly<Record<MaterialId, { readonly kind: ParticleKind; readonly count: number; readonly size: number; readonly tint?: number }>> = {
  wood: { kind: 'splinter', count: 9, size: 0.42 },
  ice: { kind: 'shard', count: 11, size: 0.36 },
  stone: { kind: 'chip', count: 9, size: 0.38 },
  snow: { kind: 'flake', count: 22, size: 0.34 },
  sand: { kind: 'flake', count: 20, size: 0.2, tint: 0xf0c983 },
  melon: { kind: 'wedge', count: 13, size: 0.5 },
};

/** 花火の色。 */
const FIREWORK_COLORS = [0xff6f91, 0xffd166, 0x6fd6ff, 0xb6f09c, 0xd9a3ff];

const random = (min: number, max: number): number => min + Math.random() * (max - min);

/** 演出の係。 */
export class StageEffects {
  /**
   * @param shake カメラを揺らす。強さは 0〜1
   * @param textScale 画面の大きさに合わせた、文字の大きさの倍率
   */
  constructor(
    private readonly particles: Particles,
    private readonly popups: Popups,
    private readonly shake: (strength: number) => void,
    private readonly textScale: () => number,
  ) {}

  /** 出来事に合わせた演出を出す。 */
  handle(event: GameEvent): void {
    switch (event.type) {
      case 'launch':
        this.dust(event.mochi.pose, 6, 0.5);
        break;
      case 'ability':
        this.ability(event.mochi);
        break;
      case 'impact':
        if (event.strength > 0.16) this.dust(event, Math.round(2 + event.strength * 5), 0.25 + event.strength * 0.4);
        if (event.mochi && event.strength > 0.45) this.burst('star', event, 4, 0.34, 5);
        if (event.strength > 0.8) this.shake(0.28);
        break;
      case 'crack':
        this.debris(event.block, 3);
        break;
      case 'broken':
        this.debris(event.block, DEBRIS[event.block.material].count);
        this.dust(event.block.pose, event.block.material === 'sand' ? 9 : 4, 0.55, event.block.material === 'sand' ? 0xffe3a8 : undefined);
        if (event.block.material === 'melon') this.smash(event.block.pose);
        else this.points(event.block.pose, event.points, false);
        break;
      case 'pop':
        this.popBalloon(event.balloon.pose, event.balloon.hue);
        break;
      case 'hurt':
        this.burst('star', event.tanuki.pose, 3, 0.3, 4);
        break;
      case 'gone':
        this.vanishIntoLeaf(event.tanuki.pose, event.tanuki.radius);
        this.points({ x: event.tanuki.pose.x, y: event.tanuki.pose.y + 1.35 }, event.points, true);
        break;
      case 'chain':
        // 続くほど、にぎやかに
        this.burst('star', event, 3 + event.count * 2, 0.34 + event.count * 0.03, 5 + event.count);
        this.ring(event, 1.6 + event.count * 0.5, 0xffe066);
        break;
      case 'lit':
        this.burst('spark', event.firework.pose, 5, 0.4, 3, 0xffe08a);
        break;
      case 'blast':
        this.blast(event);
        break;
      case 'drum':
        this.ring(event.drum.pose, 2.6, 0xffe08a);
        this.word('どん！', { x: event.drum.pose.x, y: event.drum.pose.y + 1.1 }, 26, '#ffe066', 0.8);
        break;
      case 'vanish':
        this.puff(event.mochi.pose, 0.8, 5);
        break;
      default:
        break;
    }
  }

  /** 飛んでいるもちうさの後ろに、種類ごとの物を残す。毎コマ呼ぶ。 */
  trail(mochi: Mochi): void {
    const v = mochi.body.getLinearVelocity();
    if (mochi.type === 'yomogi' && mochi.sinceAbility !== null && mochi.sinceHit === null) {
      this.particles.emit({ kind: 'streak', x: mochi.pose.x + random(-0.3, 0.1), y: mochi.pose.y + random(-0.4, 0.4), vx: v.x * 0.12, vy: v.y * 0.12, life: 0.26, size: [1.5, 0.4], angle: -Math.atan2(v.y, v.x), alpha: 0.75 });
      if (Math.random() < 0.5) this.particles.emit({ kind: 'sprig', x: mochi.pose.x, y: mochi.pose.y, vx: random(-2, 1), vy: random(-1, 2), gravity: 4, life: 0.8, size: [0.3, 0.2], angle: random(0, 6), spin: random(-6, 6) });
    } else if (mochi.type === 'anko' && mochi.sinceAbility !== null && !mochi.stomped) {
      this.particles.emit({ kind: 'streak', x: mochi.pose.x + random(-0.55, 0.55), y: mochi.pose.y + 0.8, life: 0.2, size: [1.7, 0.5], angle: Math.PI / 2, alpha: 0.7 });
    } else if (mochi.type === 'kurumi' && mochi.sinceAbility !== null && mochi.sinceHit === null) {
      // 戻ってくる間は、くるりと輪の跡を引く
      this.particles.emit({ kind: 'streak', x: mochi.pose.x, y: mochi.pose.y, life: 0.34, size: [1.3, 0.3], angle: -Math.atan2(v.y, v.x), alpha: 0.8, tint: 0xffe3b0 });
      if (Math.random() < 0.4) this.particles.emit({ kind: 'star', x: mochi.pose.x + random(-0.3, 0.3), y: mochi.pose.y + random(-0.3, 0.3), vy: random(-0.5, 0.8), gravity: 3, life: 0.6, size: [0.26, 0.1], angle: random(0, 6), spin: random(-6, 6) });
    } else if (mochi.sinceHit === null) {
      this.wake(mochi, v);
    }
  }

  /** ふつうに飛んでいるときの、控えめな尾。種類ごとに、材料が少しこぼれる。 */
  private wake(mochi: Mochi, v: Vec): void {
    const { x, y } = mochi.pose;
    const drift = { x: x + random(-0.2, 0.2), y: y + random(-0.25, 0.25), vx: v.x * 0.1, vy: v.y * 0.1 + random(-0.5, 0.5) };
    switch (mochi.type) {
      case 'shiro':
        // もちとり粉
        if (Math.random() < 0.4) this.particles.emit({ kind: 'smoke', ...drift, drag: 1.5, life: 0.55, size: [0.34, 0.62], alpha: 0.5 });
        if (Math.random() < 0.08) this.particles.emit({ kind: 'spark', ...drift, gravity: 1.5, life: 0.5, size: [0.3, 0.1], angle: random(0, 1.5), spin: 3 });
        break;
      case 'sakura':
        if (Math.random() < 0.3) this.particles.emit({ kind: 'petal', ...drift, gravity: 1.2, life: 0.9, size: [0.24, 0.14], angle: random(0, 6), spin: random(-4, 4) });
        break;
      case 'yomogi':
        if (Math.random() < 0.18) this.particles.emit({ kind: 'sprig', ...drift, gravity: 1.6, life: 0.8, size: [0.24, 0.16], angle: random(0, 6), spin: random(-5, 5) });
        break;
      case 'yaki':
        // 湯気
        if (Math.random() < 0.34) this.particles.emit({ kind: 'smoke', ...drift, vy: random(0.6, 1.4), drag: 0.8, life: 0.7, size: [0.26, 0.6], alpha: 0.45, tint: 0xffeed2 });
        break;
      case 'anko':
        // あずきの粒
        if (Math.random() < 0.16) this.particles.emit({ kind: 'flake', ...drift, gravity: 7, life: 0.6, size: [0.13, 0.1], tint: 0x8a5161 });
        break;
      case 'kurumi':
        // くるみのかけら
        if (Math.random() < 0.18) this.particles.emit({ kind: 'chip', ...drift, gravity: 6, life: 0.6, size: [0.17, 0.12], angle: random(0, 6), spin: random(-7, 7), tint: 0xf0c98c });
        break;
    }
  }

  /** クリアしたときの紙吹雪。 */
  celebrate(at: Vec, width: number): void {
    for (let i = 0; i < 46; i++) {
      this.particles.emit({
        kind: i % 5 === 0 ? 'star' : 'confetti', x: at.x + random(-width / 2, width / 2), y: at.y + random(-0.5, 2.5), vx: random(-1.5, 1.5), vy: random(1, 7),
        gravity: 5, drag: 1.1, life: random(1.8, 3.2), size: [random(0.2, 0.36), 0.2], angle: random(0, 6), spin: random(-8, 8), sway: 0.12,
        ...(i % 5 === 0 ? {} : { tint: FIREWORK_COLORS[i % FIREWORK_COLORS.length]! }),
      });
    }
  }

  /** 風船が、ぱんっと割れる。 */
  private popBalloon(at: Vec, hue: number): void {
    const tint = BALLOON_COLORS[hue % BALLOON_COLORS.length]!.number;
    this.ring(at, 1.9, tint);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + random(-0.2, 0.2);
      this.particles.emit({ kind: 'confetti', x: at.x + Math.cos(a) * 0.35, y: at.y + Math.sin(a) * 0.35, vx: Math.cos(a) * random(4, 7), vy: Math.sin(a) * random(4, 7), gravity: 9, drag: 2.6, life: random(0.5, 0.9), size: [random(0.18, 0.3), 0.12], angle: a, spin: random(-9, 9), tint });
    }
    this.word('ぱんっ！', at, 24, '#ffffff', 0.7);
  }

  /** スイカが割れて、赤い実が飛び散る。 */
  private smash(at: Vec): void {
    this.ring(at, 2.4, 0xff8d8d);
    this.burst('flake', at, 14, 0.2, 6.5, 0xff6f6f);
    this.word('スイカわり！', { x: at.x, y: at.y + 0.9 }, 25, '#ff9c9c', 1.1);
  }

  /** 残ったもちうさのボーナス。 */
  bonus(at: Vec, points: number): void {
    this.burst('star', at, 7, 0.36, 6);
    this.word(`+${points.toLocaleString('en-US')}`, { x: at.x, y: at.y + 0.8 }, 27, '#ffe066', 1.3);
  }

  private ability(mochi: Mochi): void {
    const at = mochi.pose;
    switch (mochi.type) {
      case 'sakura':
        this.puff(at, 0.7, 5);
        this.burst('petal', at, 12, 0.32, 5);
        break;
      case 'yomogi':
        this.ring(at, 1.8, 0xd9ffc2);
        this.burst('sprig', at, 7, 0.32, 5);
        break;
      case 'yaki':
        this.burst('smoke', at, 6, 0.7, 2.4, 0xffd7a8);
        break;
      case 'anko':
        this.ring(at, 1.5, 0xe9c4d0);
        break;
      case 'kurumi':
        this.ring(at, 1.7, 0xffe0a8);
        this.word('くるっ！', { x: at.x, y: at.y + 0.9 }, 24, '#ffe0a8', 0.8);
        break;
      case 'shiro':
        break;
    }
  }

  private blast({ x, y, radius, cause }: Extract<GameEvent, { type: 'blast' }>): void {
    const at = { x, y };
    if (cause === 'stomp') {
      this.shake(0.55);
      this.ring(at, radius * 1.6, 0xfff1dc);
      this.dust(at, 14, 0.8);
      this.word('どすん！', { x, y: y + 1.6 }, 28, '#ffffff', 0.9);
      return;
    }
    this.shake(cause === 'firework' ? 0.75 : 0.5);
    this.particles.emit({ kind: 'glow', x, y, life: 0.28, size: [radius * 0.9, radius * 2.4], tint: cause === 'firework' ? 0xfff0c0 : 0xffe0b8, glow: true });
    this.ring(at, radius * 1.9, cause === 'firework' ? 0xffd166 : 0xfff1dc);
    if (cause === 'puff') {
      this.puff(at, 1.5, 12);
      this.word('ぽんっ！', { x, y: y + 1.3 }, 34, '#ffb35c', 1);
      return;
    }
    // 二重の輪に広がる、丸い花火
    for (const [count, speed] of [[26, 11], [16, 6.5]] as const) {
      const tint = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)]!;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        this.particles.emit({ kind: 'spark', x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, gravity: 3, drag: 2.4, life: random(0.7, 1.15), size: [0.62, 0.18], angle: random(0, 1.5), spin: 3, tint, glow: true });
      }
    }
    for (let i = 0; i < 7; i++) this.particles.emit({ kind: 'smoke', x: x + random(-0.8, 0.8), y: y + random(-0.6, 0.8), vx: random(-1, 1), vy: random(0.3, 1.5), drag: 1, life: random(0.8, 1.4), size: [1, 2.1], alpha: 0.5 });
  }

  /** たぬきが煙につつまれ、葉っぱに戻る。 */
  private vanishIntoLeaf(at: Vec, radius: number): void {
    this.puff(at, radius * 1.9, 8);
    this.burst('star', at, 5, 0.34, 5);
    this.word('ぽんっ！', { x: at.x, y: at.y + 0.1 }, 25, '#ffffff', 0.85);
    this.particles.emit({ kind: 'leaf', x: at.x, y: at.y, vx: 0.2, vy: 4.2, gravity: 3.4, drag: 1.5, life: 2.4, size: [0.62, 0.55], spin: 1.6, sway: 0.42 });
  }

  /** もくもくした煙。 */
  private puff(at: Vec, size: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + random(-0.3, 0.3);
      const speed = random(1, 2.2) * size;
      this.particles.emit({ kind: 'puff', x: at.x + Math.cos(a) * size * 0.25, y: at.y + Math.sin(a) * size * 0.25, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, drag: 3, gravity: -0.8, life: random(0.45, 0.75), size: [size * random(0.6, 0.9), size * 0.35], angle: random(0, 6), spin: random(-1.5, 1.5) });
    }
  }

  private dust(at: Vec, count: number, size: number, tint = 0xfff6e8): void {
    for (let i = 0; i < count; i++) {
      this.particles.emit({ kind: 'smoke', x: at.x + random(-0.2, 0.2), y: at.y + random(-0.1, 0.2), vx: random(-1.8, 1.8), vy: random(0.1, 1.5), drag: 2.4, life: random(0.35, 0.7), size: [size, size * 1.7], alpha: 0.55, tint });
    }
  }

  private burst(kind: ParticleKind, at: Vec, count: number, size: number, speed: number, tint?: number): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + random(0, 0.8);
      const s = speed * random(0.6, 1.15);
      this.particles.emit({ kind, x: at.x, y: at.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1, gravity: 7, drag: 1.4, life: random(0.45, 0.85), size: [size, size * 0.45], angle: random(0, 6), spin: random(-7, 7), ...(tint === undefined ? {} : { tint }) });
    }
  }

  private ring(at: Vec, size: number, tint: number): void {
    this.particles.emit({ kind: 'ring', x: at.x, y: at.y, life: 0.42, size: [size * 0.25, size], tint, alpha: 0.95 });
  }

  /** 積み木の形の範囲から、破片を散らす。 */
  private debris(block: Block, count: number): void {
    const { kind, size, tint } = DEBRIS[block.material];
    const [w, h] = block.shape.form === 'ball' ? [block.shape.r * 1.6, block.shape.r * 1.6] : [block.shape.w, block.shape.h];
    for (let i = 0; i < count; i++) {
      const offset = rotate({ x: random(-w / 2, w / 2), y: random(-h / 2, h / 2) }, block.pose.angle);
      this.particles.emit({ kind, x: block.pose.x + offset.x, y: block.pose.y + offset.y, vx: random(-2.6, 3.4), vy: random(0.5, 5.4), gravity: 11, drag: 0.4, life: random(0.6, 1.1), size: [size * random(0.7, 1.15), size * 0.5], angle: random(0, 6), spin: random(-9, 9), ...(tint === undefined ? {} : { tint }) });
    }
  }

  private points(at: Vec, points: number, big: boolean): void {
    this.word(points.toLocaleString('en-US'), at, big ? 27 : 17, big ? '#ffe066' : '#ffffff', big ? 1.25 : 0.8, !big);
  }

  private word(content: string, at: Vec, size: number, color: string, life: number, minor = false): void {
    this.popups.add(content, at, { size: size * this.textScale(), color, outline: INK, life, angle: random(-0.09, 0.09), minor });
  }
}
