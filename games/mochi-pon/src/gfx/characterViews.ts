/** キャラクターの表示。耳のゆれ、まばたき、伸び縮み、表情の切り替えを受け持つ。 */
import { Container } from 'pixi.js';
import type { Sprite } from 'pixi.js';
import type { MochiFace, TanukiFace } from '../art/characters';
import { BODY_RADIUS } from '../art/characters';
import { OUTFIT_SLOTS } from '../art/outfits';
import { clamp, damp, Spring } from '../core/math';
import type { Vec } from '../core/math';
import { MOCHI } from '../game/mochi';
import type { MochiKind } from '../game/mochi';
import { TANUKI } from '../game/tanuki';
import type { TanukiKind } from '../game/tanuki';
import type { OutfitId } from '../rewards/outfits';
import { outfitKey, rigOfMochi, rigOfTanuki } from './library';
import type { TextureStore } from './textures';

/** 動いている向きへ伸び、ぶつかるとつぶれる入れ物。 */
class Squishy {
  readonly root = new Container();
  /** 絵を入れる所。 */
  readonly inner = new Container();
  private readonly axis = new Container();
  private readonly stretch = new Spring(0, 260, 13);
  private direction = 0;

  constructor() {
    this.root.addChild(this.axis);
    this.axis.addChild(this.inner);
  }

  /** つぶす。strength は 0〜1、direction はつぶれる向き（画面上のラジアン）。 */
  squash(strength: number, direction: number): void {
    this.direction = direction;
    this.stretch.kick(-strength * 11);
  }

  /** target は伸ばしておきたい量。0 で元の形。 */
  update(dt: number, target: number, direction: number | null, tilt: number): void {
    if (direction !== null) this.direction = direction;
    const s = clamp(this.stretch.step(target, dt), -0.38, 0.4);
    this.axis.rotation = this.direction;
    // 面積が変わらないように、伸びた向きと直角の向きは縮める
    this.axis.scale.set(1 + s, 1 / (1 + s));
    this.inner.rotation = tilt - this.direction;
  }
}

/** まばたきの時計。 */
class Blinker {
  private wait: number;

  constructor(seed: number) {
    this.wait = 0.8 + (seed % 1) * 3;
  }

  /** 目を閉じている間だけ true。 */
  update(dt: number): boolean {
    this.wait -= dt;
    if (this.wait < -0.12) this.wait = 1.6 + Math.random() * 3;
    return this.wait < 0;
  }
}

/** もちうさの動き方。 */
export interface MochiMotion {
  /** 画面での速さ（メートル毎秒、下が正）。 */
  readonly velocity: Vec;
  /** 体の傾き（画面でのラジアン）。 */
  readonly angle: number;
  /** ふだんの表情。 */
  readonly face: MochiFace;
}

/** じっとしているとき。 */
export const RESTING: MochiMotion = { velocity: { x: 0, y: 0 }, angle: 0, face: 'idle' };

/** もちうさの表示。位置の単位はメートル。 */
export class MochiView {
  readonly root: Container;
  /** ふくらむ技などで、全体を大きくする倍率。 */
  swell = 1;

  private readonly body = new Squishy();
  /** 手に持っている物。 */
  private held: { readonly key: string; readonly sprite: Sprite } | null = null;
  private readonly face: Sprite;
  private readonly earLeft: Sprite;
  private readonly earRight: Sprite;
  private readonly earSwing = new Spring(0, 190, 9);
  private readonly blinker = new Blinker(Math.random());
  private shown: MochiFace = 'idle';
  private forced: { face: MochiFace; left: number } | null = null;

  /**
   * @param radius 体の半径。分かれたあとの小さなもちうさは小さくなる
   * @param outfit おめかし。していなければ null
   */
  constructor(
    private readonly store: TextureStore,
    readonly kind: MochiKind,
    private readonly radius: number = MOCHI[kind].radius,
    outfit: OutfitId | null = null,
  ) {
    const rig = rigOfMochi(kind);
    this.root = this.body.root;
    const unit = MOCHI[kind].radius / BODY_RADIUS;
    this.earLeft = store.sprite(`mochi/${kind}/earL`);
    this.earRight = store.sprite(`mochi/${kind}/earR`);
    this.earLeft.position.set(rig.earAt.left.x * unit, rig.earAt.left.y * unit);
    this.earRight.position.set(rig.earAt.right.x * unit, rig.earAt.right.y * unit);
    this.face = store.sprite(`mochi/${kind}/idle`);
    const slot = outfit ? OUTFIT_SLOTS[outfit] : null;
    this.body.inner.addChild(this.earLeft, this.earRight, store.sprite(`mochi/${kind}/${slot === 'hat' ? 'bare' : 'body'}`), this.face);
    // マフラーは前足の奥、帽子やめがねは顔の手前
    if (outfit) this.body.inner.addChildAt(store.sprite(outfitKey(outfit, kind)), slot === 'neck' ? 3 : 4);
    this.applyScale();
  }

  /** 手に物を持つ。体より奥に描く。null で手放す。 */
  hold(key: string | null): void {
    if (this.held?.key === (key ?? undefined)) return;
    this.held?.sprite.destroy();
    this.held = key === null ? null : { key, sprite: this.store.sprite(key) };
    if (this.held) this.body.inner.addChildAt(this.held.sprite, 0);
  }

  /** しばらくの間だけ、決まった表情にする。 */
  show(face: MochiFace, seconds: number): void {
    this.forced = { face, left: seconds };
  }

  /** ぶつかってつぶれる。direction はぶつかった向き（画面上のラジアン）。 */
  bump(strength: number, direction: number): void {
    this.body.squash(strength, direction);
    this.earSwing.kick((Math.random() < 0.5 ? -1 : 1) * strength * 9);
  }

  /** 1 コマ進める。 */
  update(dt: number, { velocity, angle, face }: MochiMotion): void {
    const speed = Math.hypot(velocity.x, velocity.y);
    const moving = speed > 1.5;
    this.body.update(dt, moving ? Math.min(0.16, speed * 0.009) : 0, moving ? Math.atan2(velocity.y, velocity.x) : null, angle);

    // 耳は風を受けて、進む向きと反対になびく
    const localX = velocity.x * Math.cos(angle) + velocity.y * Math.sin(angle);
    const swing = this.earSwing.step(clamp(-localX * 0.075, -1.05, 1.05), dt);
    this.earLeft.rotation = swing - 0.04;
    this.earRight.rotation = swing + 0.04;

    const blinking = this.blinker.update(dt);
    if (this.forced && (this.forced.left -= dt) <= 0) this.forced = null;
    const next = this.forced?.face ?? (face === 'idle' && blinking ? 'blink' : face);
    if (next !== this.shown) {
      this.shown = next;
      this.store.swap(this.face, `mochi/${this.kind}/${next}`);
    }
    this.applyScale();
  }

  /** 片づける。 */
  destroy(): void {
    this.root.destroy({ children: true });
  }

  private applyScale(): void {
    this.root.scale.set((this.radius / MOCHI[this.kind].radius) * this.swell);
  }
}

/** まめだぬきの表示。位置の単位はメートル。 */
export class TanukiView {
  readonly root: Container;

  private readonly body = new Squishy();
  private readonly face: Sprite;
  private readonly tail: Sprite;
  private readonly hat: Sprite;
  private readonly blinker = new Blinker(Math.random());
  private readonly phase = Math.random() * 10;
  private readonly hatLift = new Spring(0, 160, 10);
  private readonly unit: number;
  private shown: TanukiFace = 'idle';
  private forced: { face: TanukiFace; left: number } | null = null;
  private time = 0;
  private fear = 0;

  constructor(private readonly store: TextureStore, readonly kind: TanukiKind) {
    const rig = rigOfTanuki(kind);
    this.root = this.body.root;
    this.unit = TANUKI[kind].radius / BODY_RADIUS;
    this.tail = store.sprite(`tanuki/${kind}/tail`);
    this.tail.position.set(rig.tailAt.x * this.unit, rig.tailAt.y * this.unit);
    this.face = store.sprite(`tanuki/${kind}/idle`);
    this.hat = store.sprite(`tanuki/${kind}/hat`);
    this.body.inner.addChild(this.tail, store.sprite(`tanuki/${kind}/body`), this.face, this.hat);
  }

  /** しばらくの間だけ、決まった表情にする。 */
  show(face: TanukiFace, seconds: number): void {
    this.forced = { face, left: seconds };
  }

  /** ぶつかってつぶれる。 */
  bump(strength: number, direction: number): void {
    this.body.squash(strength, direction);
    this.hatLift.kick(strength * 4);
  }

  /**
   * 1 コマ進める。
   * @param angle 体の傾き（画面でのラジアン）
   * @param health 残りの耐久力（0〜1）
   * @param danger もちうさが迫っているか
   */
  update(dt: number, angle: number, health: number, danger: boolean): void {
    this.time += dt;
    this.fear = damp(this.fear, danger ? 1 : 0, 9, dt);
    const laughing = this.forced?.face === 'laugh';
    // 息づかい。笑っているときは体を大きくゆする
    const breath = Math.sin(this.time * (laughing ? 17 : 2.6) + this.phase) * (laughing ? 0.05 : 0.014);
    this.body.update(dt, breath, -Math.PI / 2, angle + Math.sin(this.time * 46) * 0.035 * this.fear);
    this.tail.rotation = Math.sin(this.time * (danger ? 15 : 3.1) + this.phase) * (danger ? 0.2 : 0.13);
    this.hat.position.y = -Math.max(0, this.hatLift.step(this.fear * 0.12, dt)) * this.unit * BODY_RADIUS;

    const blinking = this.blinker.update(dt);
    if (this.forced && (this.forced.left -= dt) <= 0) this.forced = null;
    const calm: TanukiFace = health < 0.62 ? 'hurt' : blinking ? 'blink' : 'idle';
    const next = this.forced?.face ?? (danger ? 'scared' : calm);
    if (next !== this.shown) {
      this.shown = next;
      this.store.swap(this.face, `tanuki/${this.kind}/${next}`);
    }
  }

  /** 片づける。 */
  destroy(): void {
    this.root.destroy({ children: true });
  }
}
