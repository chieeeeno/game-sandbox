/** 得点や「ぽんっ！」などの、浮かび上がる文字。 */
import { Container, Text } from 'pixi.js';
import { clamp, easeOutBack } from '../core/math';
import type { Vec } from '../core/math';
import { FONT } from '../ui/font';

interface Popup {
  readonly text: Text;
  readonly at: Vec;
  readonly life: number;
  readonly rise: number;
  readonly angle: number;
  age: number;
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
}

/** 浮かび上がる文字をまとめて動かす。座標は画面のピクセルで描くので、遠くてもよく読める。 */
export class Popups {
  readonly root = new Container();
  private readonly items: Popup[] = [];

  /** 世界の位置 at に文字を出す。 */
  add(content: string, at: Vec, { size, color, outline, life, rise = 34, angle = 0 }: PopupStyle): void {
    const text = new Text({
      text: content,
      style: { fontFamily: FONT, fontSize: size, fill: color, stroke: { color: outline, width: size * 0.28, join: 'round' }, padding: Math.ceil(size * 0.3) },
      resolution: 2,
    });
    text.anchor.set(0.5);
    this.root.addChild(text);
    this.items.push({ text, at: { ...at }, life, rise, angle, age: 0 });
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
      const half = item.text.width / 2 + 6;
      item.text.position.set(clamp(p.x, half, Math.max(half, width - half)), p.y - item.rise * (1 - (1 - t) ** 2));
      item.text.scale.set(easeOutBack(Math.min(1, item.age / 0.22), 2.4));
      item.text.rotation = item.angle;
      item.text.alpha = Math.min(1, (1 - t) * 3.5);
    }
  }
}
