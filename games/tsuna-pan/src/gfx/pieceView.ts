/** かごの中のパン 1 つの見た目。ぷるんとはずみ、表情が変わる。 */
import { Container } from 'pixi.js';
import type { Sprite } from 'pixi.js';
import type { BoardFace } from '../art/breads';
import { clamp, damp, easeOutBack, lerp, Spring } from '../core/math';
import type { Vec } from '../core/math';
import { at } from '../game/board';
import type { Piece } from '../game/board';
import { breadKey } from './library';
import { blend } from './palette';
import type { TextureStore } from './textures';

/** つなげないパンを暗くする色。 */
const SHADOW = 0x8f8a99;

/** 絵が描かれている半径。大きなパンやボムは、ここから拡大する。 */
const ART_RADIUS = 0.6;

/** 1 コマぶんの様子。 */
export interface Mood {
  /** つながれている。 */
  readonly linked: boolean;
  /** 今つないでいるパンには、つなげられない。 */
  readonly dim: boolean;
  /** 1 コマの途中まで進んだ割合。 */
  readonly alpha: number;
}

/** パン 1 つの見た目。 */
export class PieceView {
  readonly root = new Container();
  /** 今の位置。 */
  at: Vec;
  private readonly sprite: Sprite;
  private readonly tilt: Spring;
  private readonly squash = new Spring(0, 420, 15);
  private readonly rest: number;
  private key = '';
  private face: BoardFace = 'idle';
  private faceLeft = 0;
  private blinkIn: number;
  private lift = 0;
  private dim = 0;
  /** 出てきてからの時間。ぽんっと大きくなる。 */
  private age: number;
  private wiggle = 0;
  private wasLanded: boolean;

  constructor(private readonly store: TextureStore, readonly piece: Piece, random: () => number, fresh: boolean) {
    this.at = at(piece);
    // 少しずつ傾けて、ごろごろ転がった感じを出す
    this.rest = (random() - 0.5) * 0.42;
    this.tilt = new Spring(this.rest + (random() - 0.5) * 2, 70, 9);
    this.blinkIn = 1 + random() * 5;
    this.age = fresh ? 0 : 1;
    this.wasLanded = piece.landed;
    this.sprite = store.sprite(this.wantedKey());
    this.root.addChild(this.sprite);
  }

  /** しばらくの間、この表情にする。 */
  show(face: BoardFace, seconds: number): void {
    this.face = face;
    this.faceLeft = seconds;
  }

  /** ぷるんと震わせる。 */
  bump(strength: number): void {
    this.squash.kick(strength * 9);
  }

  /** 左右にゆれて、目立たせる。 */
  wave(seconds: number): void {
    this.wiggle = seconds;
  }

  /** ぽんっと出てきたように見せる。 */
  appear(): void {
    this.age = 0;
  }

  /** 1 コマ進める。 */
  update(dt: number, { linked, dim, alpha }: Mood): void {
    const { piece } = this;
    const now = at(piece);
    this.at = { x: lerp(piece.prev.x, now.x, alpha), y: lerp(piece.prev.y, now.y, alpha) };
    const v = piece.body.getLinearVelocity();
    if (piece.landed && !this.wasLanded) this.squash.kick(clamp(-v.y * 0.6 + 5, 4, 9));
    this.wasLanded = piece.landed;

    this.age += dt;
    this.wiggle = Math.max(0, this.wiggle - dt);
    this.lift = damp(this.lift, linked ? 1 : 0, 22, dt);
    this.dim = damp(this.dim, dim ? 1 : 0, 16, dt);
    this.think(dt, linked, Math.abs(v.y) > 9);

    const squash = this.squash.step(0, dt);
    const tilt = this.tilt.step(linked ? 0 : this.rest + clamp(v.x * 0.07, -0.5, 0.5), dt);
    const sway = this.wiggle > 0 ? Math.sin(this.wiggle * 26) * 0.22 * Math.min(1, this.wiggle * 3) : 0;
    const pulse = piece.bomb ? 1 + Math.sin(this.age * 7) * 0.035 : 1;
    const size = easeOutBack(Math.min(1, this.age / 0.24), 2.2) * (1 + this.lift * 0.13) * pulse;
    this.root.position.set(this.at.x, -this.at.y);
    this.root.rotation = tilt * (1 - this.lift * 0.7) + sway;
    this.root.scale.set(size * (1 + squash * 0.16), size * (1 - squash * 0.16));
    // 下にある物ほど手前に描くと、耳や頭の飾りが隠れない
    this.root.zIndex = -this.at.y + (linked ? 200 : 0);
    this.sprite.tint = blend(0xffffff, SHADOW, this.dim * 0.8);
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }

  private think(dt: number, linked: boolean, falling: boolean): void {
    this.faceLeft -= dt;
    this.blinkIn -= dt;
    if (linked) this.face = 'happy';
    else if (this.faceLeft <= 0) {
      this.face = falling && !this.piece.landed ? 'wow' : this.blinkIn < 0.13 ? 'blink' : 'idle';
      if (this.blinkIn <= 0) this.blinkIn = 2 + Math.random() * 5;
    }
    const key = this.wantedKey();
    if (key === this.key) return;
    this.key = key;
    this.store.swap(this.sprite, key);
    this.sprite.scale.set(this.sprite.scale.x * (this.piece.r / ART_RADIUS));
  }

  private wantedKey(): string {
    const { kind, bomb, big } = this.piece;
    return bomb || !kind ? `bomb/${bomb ?? 'corn'}` : breadKey(kind, this.face, big);
  }
}
