/** 得点や「ぽんっ！」などの、浮かび上がる文字。 */
import { Container, Text } from 'pixi.js';
import { clamp, easeOutBack } from '../core/math';
import type { Vec } from '../core/math';
import { FONT } from '../ui/font';

interface Popup {
  readonly text: Text;
  /** 幅の半分と、文字の大きさ。 */
  readonly half: number;
  readonly size: number;
  readonly minor: boolean;
  readonly at: Vec;
  readonly life: number;
  readonly rise: number;
  readonly angle: number;
  age: number;
  /** ほかの文字と重ならないように、上へずらす量（ピクセル）。出たときに決める。 */
  lift: number;
}

/** 文字の見た目。 */
export interface PopupStyle {
  readonly size: number;
  readonly color: string;
  readonly outline: string;
  readonly life: number;
  /** 浮き上がる高さ（ピクセル）。 */
  readonly rise?: number;
  readonly angle?: number;
  /** 積み木の得点のような、なくても困らない文字。たくさん出ているときは省く。 */
  readonly minor?: boolean;
}

/** 上に並ぶ得点や合図に隠れないように、文字を出さない高さ（ピクセル）。 */
const TOP = 84;

/** 同時に出す、なくても困らない文字の数。 */
const MINOR_LIMIT = 3;

/** 浮かび上がる文字をまとめて動かす。座標は画面のピクセルで描くので、遠くてもよく読める。 */
export class Popups {
  readonly root = new Container();
  private readonly items: Popup[] = [];

  /** 世界の位置 at に文字を出す。 */
  add(content: string, at: Vec, { size, color, outline, life, rise = 34, angle = 0, minor = false }: PopupStyle): void {
    if (minor && this.items.filter((item) => item.minor).length >= MINOR_LIMIT) return;
    const text = new Text({
      text: content,
      style: { fontFamily: FONT, fontSize: size, fill: color, stroke: { color: outline, width: size * 0.28, join: 'round' }, padding: Math.ceil(size * 0.3) },
      resolution: 2,
    });
    text.anchor.set(0.5);
    this.root.addChild(text);
    this.items.push({ text, half: text.width / 2, size, minor, at: { ...at }, life, rise, angle, age: 0, lift: Number.NaN });
  }

  /** 1 コマ進める。 */
  update(dt: number, width: number, toScreen: (p: Vec) => Vec): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i]!;
      item.age += dt;
      const t = item.age / item.life;
      if (t >= 1) {
        item.text.destroy();
        this.items.splice(i, 1);
        continue;
      }
      const p = toScreen(item.at);
      // 画面の端で出ても、文字が切れないようにする
      const half = item.half + 6;
      const x = clamp(p.x, half, Math.max(half, width - half));
      const y = Math.max(TOP + item.size / 2, p.y - item.rise * (1 - (1 - t) ** 2));
      if (Number.isNaN(item.lift)) item.lift = this.liftFor(item, x, y);
      item.text.position.set(x, Math.max(TOP, y - item.lift));
      item.text.scale.set(easeOutBack(Math.min(1, item.age / 0.22), 2.4));
      item.text.rotation = item.angle;
      item.text.alpha = Math.min(1, (1 - t) * 3.5);
    }
  }

  /** すぐ近くに出たばかりの文字があれば、その上に積む。 */
  private liftFor(self: Popup, x: number, y: number): number {
    let lift = 0;
    // 積んだ先にも別の文字があるかもしれないので、空きが見つかるまで繰り返す
    for (let tries = 0; tries < 6; tries++) {
      const other = this.items.find((o) => o !== self && !Number.isNaN(o.lift) && o.age < o.life * 0.7
        && Math.abs(o.text.position.x - x) < (o.half + self.half) * 0.86
        && Math.abs(o.text.position.y - (y - lift)) < (o.size + self.size) * 0.56);
      if (!other) break;
      lift = y - other.text.position.y + (other.size + self.size) * 0.58;
    }
    return lift;
  }
}
