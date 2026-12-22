/** 頭の上に出る、気持ちのふきだし。 */
import { Container } from 'pixi.js';
import type { Sprite } from 'pixi.js';
import type { EmoteKind } from '../art/emotes';
import { clamp, easeOutBack } from '../core/math';
import type { Vec } from '../core/math';
import type { TextureStore } from './textures';

/** ついて行く相手の頭の位置。もういなければ null。 */
export type Anchor = () => Vec | null;

interface Emote {
  readonly sprite: Sprite;
  readonly unit: number;
  readonly owner: object;
  readonly anchor: Anchor;
  readonly life: number;
  age: number;
}

/** ふつうに映しているときの大きさ（メートル）と、遠くから映しても読める最小の大きさ（ピクセル）。 */
const SIZE = 0.8;
const MIN_PIXELS = 26;

/** ふきだしをまとめて動かす。1 人につき 1 つだけ出す。 */
export class Emotes {
  readonly root = new Container();
  private readonly items: Emote[] = [];

  constructor(private readonly store: TextureStore) {}

  /**
   * ふきだしを出す。同じ相手にもう出ていたら入れ替える。
   * @param owner だれのふきだしか
   * @param delay 出るまでの秒数
   */
  show(kind: EmoteKind, owner: object, anchor: Anchor, life = 1.1, delay = 0): void {
    const old = this.items.findIndex((item) => item.owner === owner);
    if (old >= 0) this.items.splice(old, 1)[0]!.sprite.destroy();
    const sprite = this.store.sprite(`emote/${kind}`);
    sprite.visible = false;
    this.root.addChild(sprite);
    this.items.push({ sprite, unit: sprite.scale.x, owner, anchor, life, age: -delay });
  }

  /** その相手のふきだしが出ているか。 */
  has(owner: object): boolean {
    return this.items.some((item) => item.owner === owner);
  }

  /**
   * 1 コマ進める。
   * @param pixelsPerMeter 今の映し方で、1 メートルが何ピクセルか
   */
  update(dt: number, pixelsPerMeter: number): void {
    const size = Math.max(SIZE, MIN_PIXELS / pixelsPerMeter);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i]!;
      item.age += dt;
      const at = item.anchor();
      if (!at || item.age >= item.life) {
        item.sprite.destroy();
        this.items.splice(i, 1);
        continue;
      }
      item.sprite.visible = item.age > 0;
      if (item.age <= 0) continue;
      const leaving = clamp((item.life - item.age) / 0.14, 0, 1);
      item.sprite.position.set(at.x, -at.y);
      item.sprite.scale.set(item.unit * size * easeOutBack(Math.min(1, item.age / 0.2), 2.2) * (0.6 + leaving * 0.4));
      item.sprite.rotation = Math.sin(item.age * 7) * 0.09;
      item.sprite.alpha = leaving;
    }
  }
}
