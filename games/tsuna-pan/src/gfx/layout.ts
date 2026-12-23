/** 画面の割りつけ。かごをどこに、どの大きさで置くかを決める。 */
import { clamp } from '../core/math';
import type { Vec } from '../core/math';
import { RIM } from '../art/scene';
import { SHAPES } from '../game/board';
import type { ShapeId } from '../game/board';

/** 画面の大きさ（CSS ピクセル）。 */
export interface Viewport {
  readonly width: number;
  readonly height: number;
}

/** 切り欠きなどを避けるための余白。 */
export interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

/** 余白なし。 */
export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/** かごの置き方。 */
export interface Layout {
  readonly shape: ShapeId;
  /** 盤面の 1 単位が、何ピクセルか。 */
  readonly scale: number;
  /** かごの底の、まんなかの位置。 */
  readonly origin: Vec;
  /** 上の屋根の高さ。新しいパンは、この下から出てくる。 */
  readonly roof: number;
  /** かごの外枠。 */
  readonly frame: { readonly left: number; readonly top: number; readonly width: number; readonly height: number };
}

/** パンの山の上に、空けておく高さ。少なくとも min、縦に余っていれば max まで広げる。 */
const HEADROOM = { min: 0.35, max: 1.5 } as const;

/** 縦に積む置き方。上に得点、下にスキルのボタンを置く。 */
function stacked({ width, height }: Viewport, insets: Insets): Layout {
  const small = height < 620;
  const roof = insets.top + (small ? 92 : 112);
  const foot = insets.bottom + (small ? 84 : 104);
  const shape = SHAPES.tall;
  const room = height - roof - foot;
  const scale = Math.min((width - insets.left - insets.right - 6) / (shape.width + RIM * 2), room / (shape.height + RIM + HEADROOM.min));
  // まだ余っていたら、上の屋根をそのぶん下げる
  const tall = Math.min(room, (shape.height + RIM + HEADROOM.max) * scale);
  const top = roof + (room - tall) * 0.5;
  return place('tall', scale, { x: insets.left + (width - insets.left - insets.right) / 2, y: top + tall - RIM * scale }, top, width);
}

/** 横に並べる置き方。左右に得点とボタンを置く。 */
function sideBySide({ width, height }: Viewport, insets: Insets): Layout {
  const low = height <= 480;
  const side = clamp(width * 0.15, 104, 230) + Math.max(insets.left, insets.right);
  const roof = insets.top + (low ? 44 : clamp(height * 0.11, 64, 96));
  const foot = Math.max(insets.bottom, low ? 5 : height * 0.03);
  const shape = SHAPES.wide;
  const room = height - roof - foot;
  const scale = Math.min((width - side * 2) / (shape.width + RIM * 2), room / (shape.height + RIM + HEADROOM.min));
  const tall = Math.min(room, (shape.height + RIM + HEADROOM.max) * scale);
  // 余りが大きい画面では、かごを上下のまんなかに置く
  return place('wide', scale, { x: width / 2, y: roof + tall + (room - tall) * 0.45 - RIM * scale }, roof, width);
}

function place(shape: ShapeId, scale: number, origin: Vec, roof: number, width: number): Layout {
  const w = (SHAPES[shape].width + RIM * 2) * scale;
  return { shape, scale, origin, roof: Math.max(0, roof), frame: { left: Math.max(0, origin.x - w / 2), top: roof, width: Math.min(width, w), height: origin.y + RIM * scale - roof } };
}

/** 画面に合う置き方。パンが大きく映る方を選ぶ。 */
export function layoutOf(viewport: Viewport, insets: Insets = NO_INSETS): Layout {
  const [tall, wide] = [stacked(viewport, insets), sideBySide(viewport, insets)];
  return tall.scale >= wide.scale ? tall : wide;
}

/** 盤面の位置を、画面の位置に直す。 */
export function toScreen({ origin, scale }: Layout, p: Vec): Vec {
  return { x: origin.x + p.x * scale, y: origin.y - p.y * scale };
}

/** 画面の位置を、盤面の位置に直す。 */
export function toBoard({ origin, scale }: Layout, p: Vec): Vec {
  return { x: (p.x - origin.x) / scale, y: (origin.y - p.y) / scale };
}
