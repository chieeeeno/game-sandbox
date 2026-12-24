/** 煙や破片などの粒。 */
import { Container } from 'pixi.js';
import type { Sprite } from 'pixi.js';
import type { ParticleKind } from '../art/effects';
import { clamp } from '../core/math';
import type { TextureStore } from './textures';

/** 1 粒の動き方。長さはメートル、上が正。 */
export interface ParticleSpec {
  readonly kind: ParticleKind;
  readonly x: number;
  readonly y: number;
  readonly vx?: number;
  readonly vy?: number;
  /** 落ちる速さの増え方。負なら上がっていく。 */
  readonly gravity?: number;
  /** 空気の抵抗。大きいほどすぐ止まる。 */
  readonly drag?: number;
  /** 消えるまでの時間。 */
  readonly life: number;
  /** 最初と最後の大きさ。 */
  readonly size: readonly [number, number];
  /** 濃さ。最後は必ず消える。 */
  readonly alpha?: number;
  readonly angle?: number;
  readonly spin?: number;
  readonly tint?: number;
  /** 光を重ねるように明るくする。 */
  readonly glow?: boolean;
  /** 左右にゆれながら落ちる幅。 */
  readonly sway?: number;
}

interface Particle {
  readonly spec: ParticleSpec;
  readonly sprite: Sprite;
  readonly unit: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
}

/** 同時に出せる粒の数。古いものから消す。 */
const LIMIT = 360;

/** 粒をまとめて動かす。 */
export class Particles {
  readonly root = new Container();
  private readonly alive: Particle[] = [];
  private readonly spare: Sprite[] = [];

  constructor(private readonly store: TextureStore) {}

  /** 1 粒出す。 */
  emit(spec: ParticleSpec): void {
    if (this.alive.length >= LIMIT) this.retire(this.alive.shift()!);
    const sprite = this.spare.pop() ?? this.store.sprite(`particle/${spec.kind}`);
    this.store.swap(sprite, `particle/${spec.kind}`);
    sprite.tint = spec.tint ?? 0xffffff;
    sprite.blendMode = spec.glow ? 'add' : 'normal';
    sprite.rotation = spec.angle ?? 0;
    this.root.addChild(sprite);
    const particle = { spec, sprite, unit: sprite.scale.x, x: spec.x, y: spec.y, vx: spec.vx ?? 0, vy: spec.vy ?? 0, age: 0 };
    this.alive.push(particle);
    this.place(particle);
  }

  /** 1 コマ進める。 */
  update(dt: number): void {
    for (let i = this.alive.length - 1; i >= 0; i--) {
      const p = this.alive[i]!;
      p.age += dt;
      if (p.age >= p.spec.life) {
        this.alive.splice(i, 1);
        this.retire(p);
        continue;
      }
      const keep = Math.exp(-(p.spec.drag ?? 0) * dt);
      p.vx *= keep;
      p.vy = p.vy * keep - (p.spec.gravity ?? 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.sprite.rotation += (p.spec.spin ?? 0) * dt;
      this.place(p);
    }
  }

  private place({ spec, sprite, unit, x, y, age }: Particle): void {
    const t = age / spec.life;
    const sway = spec.sway ? Math.sin(age * 4 + spec.x * 9) * spec.sway : 0;
    sprite.position.set(x + sway, -y);
    sprite.scale.set(unit * (spec.size[0] + (spec.size[1] - spec.size[0]) * t));
    sprite.alpha = (spec.alpha ?? 1) * clamp((1 - t) * 3, 0, 1);
  }

  private retire({ sprite }: Particle): void {
    sprite.removeFromParent();
    this.spare.push(sprite);
  }
}
