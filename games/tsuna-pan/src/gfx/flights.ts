/** 消えたパンが、弧を描いてお客さんのところへ飛んでいく。座標は画面のピクセル。 */
import { Container } from 'pixi.js';
import type { Sprite } from 'pixi.js';
import { lerp } from '../core/math';
import type { Vec } from '../core/math';
import type { BreadKind } from '../game/breads';
import { breadKey } from './library';
import type { TextureStore } from './textures';

/** 飛び始めてから届くまでの時間。お客さんの側も、これに合わせて数を減らす。 */
export const FLIGHT_TIME = 0.44;

interface Flight {
  readonly sprite: Sprite;
  readonly from: Vec;
  readonly to: Vec;
  /** 弧のふくらみ（ピクセル）。 */
  readonly bend: number;
  /** 始まりの拡大率。届くころには半分になる。 */
  readonly size: number;
  age: number;
}

/** 飛んでいるパンをまとめて動かす。 */
export class Flights {
  readonly root = new Container();
  private readonly items: Flight[] = [];

  constructor(private readonly store: TextureStore) {}

  /**
   * 1 つ飛ばす。
   * @param scale 盤面の 1 単位が、何ピクセルか
   */
  send(kind: BreadKind, from: Vec, to: Vec, scale: number): void {
    const sprite = this.store.sprite(breadKey(kind, 'happy'));
    this.root.addChild(sprite);
    // 重なって 1 つに見えないように、少しずつ違う道を通す
    const bend = (this.items.length % 3 - 1) * scale * 1.1;
    this.items.push({ sprite, from, to, bend, size: sprite.scale.x * scale, age: 0 });
    this.place(this.items.at(-1)!);
  }

  /** 1 コマ進める。 */
  update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const flight = this.items[i]!;
      flight.age += dt;
      if (flight.age < FLIGHT_TIME) this.place(flight);
      else {
        flight.sprite.destroy();
        this.items.splice(i, 1);
      }
    }
  }

  private place({ sprite, from, to, bend, size, age }: Flight): void {
    const t = age / FLIGHT_TIME;
    // 初めはゆっくり、だんだん吸い込まれるように速くする
    const k = t * t * (1.6 - 0.6 * t);
    const lift = Math.sin(Math.PI * k);
    sprite.position.set(lerp(from.x, to.x, k) + bend * lift, lerp(from.y, to.y, k) - Math.abs(bend) * 0.4 * lift);
    sprite.scale.set(size * lerp(1.1, 0.5, k));
    sprite.rotation = bend * 0.01 * t;
  }
}
