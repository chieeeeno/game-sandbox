/**
 * カメラ。どの部分をどの大きさで映すかを決める。
 *
 * 狙っている間は、パチンコからいちばん奥のたぬきまでを必ず全部映す。
 * 飛んでいる間は近づいて追いかけるので、縦に持ったスマホでもキャラクターがよく見える。
 */
import { clamp, damp, lerp } from '../core/math';
import type { Vec } from '../core/math';
import { STAGE_LEFT } from '../game/balance';
import type { StageLayout } from '../game/stages/types';

/** 画面の大きさ（CSS ピクセル）。 */
export interface Viewport {
  readonly width: number;
  readonly height: number;
}

/** 映し方。x と y は画面の中央に来る世界の位置、scale は 1 メートルのピクセル数。 */
export interface View {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

/** 上に並ぶボタンや得点に隠れないように空けておく高さ。 */
const HUD_HEIGHT = 58;

/** 地面の下に、少なくともこれだけは映す（メートル）。 */
const GROUND_DEPTH = 1.1;

/** 低いステージでも、これだけの高さは映す（メートル）。 */
const MIN_HEADROOM = 7;

/** 横に持ったスマホでの、その高さ。空を減らして、キャラクターを大きく映す。 */
const LOW_HEADROOM = 5.2;

/** 横長でこれより低ければ、横に持ったスマホとみなす。style.css の区切りとそろえる。 */
const LOW_SCREEN = 480;

/** 縦長の画面か。 */
export function isPortrait({ width, height }: Viewport): boolean {
  return height > width;
}

/** 横に持ったスマホか。 */
function isLow(viewport: Viewport): boolean {
  return !isPortrait(viewport) && viewport.height <= LOW_SCREEN;
}

/** 世界の位置を画面の位置に直す。 */
export function toScreen(view: View, viewport: Viewport, p: Vec): Vec {
  return { x: viewport.width / 2 + (p.x - view.x) * view.scale, y: viewport.height / 2 - (p.y - view.y) * view.scale };
}

/** 画面の位置を世界の位置に直す。 */
export function toWorld(view: View, viewport: Viewport, p: Vec): Vec {
  return { x: view.x + (p.x - viewport.width / 2) / view.scale, y: view.y - (p.y - viewport.height / 2) / view.scale };
}

/** ステージ全体を映す。 */
export function overview(viewport: Viewport, layout: StageLayout): View {
  const { width, height } = viewport;
  // 縦長の画面では横幅が貴重なので、順番待ちの列は端が切れてもよい
  const left = isPortrait(viewport) ? -2.7 : STAGE_LEFT;
  const top = Math.max(isLow(viewport) ? LOW_HEADROOM : MIN_HEADROOM, layout.top + 1.2);
  const scale = Math.min(width / (layout.right - left), (height - HUD_HEIGHT) / (top + GROUND_DEPTH));
  // 縦に余ったぶんは、ほとんどを空に回す。下には、親指で引っぱれるだけの余地を残す
  const spare = height - HUD_HEIGHT - (top + GROUND_DEPTH) * scale;
  const groundY = height - GROUND_DEPTH * scale - spare * 0.27;
  return { x: (left + layout.right) / 2, y: (groundY - height / 2) / scale, scale };
}

/** たぬきたちのいる所へ近づいて映す。始まりの紹介と、当たったあとに使う。 */
export function closeUp(viewport: Viewport, layout: StageLayout): View {
  const whole = overview(viewport, layout);
  const xs = layout.pieces.map((p) => p.x);
  const left = Math.min(...xs) - 2.6;
  const right = Math.max(...xs) + 2.6;
  const height = Math.max(5, layout.top + 1.5) + GROUND_DEPTH;
  const scale = clamp(Math.min(viewport.width / (right - left), (viewport.height - HUD_HEIGHT) / height), whole.scale, whole.scale * maxZoom(viewport));
  return onGround({ x: (left + right) / 2, y: 0, scale }, viewport, layout, whole);
}

/**
 * 飛んでいるもちうさを追いかける。
 *
 * 高く上がったら、見上げるよりも先に引いて映す。地面が見えていないと、
 * どこに落ちるのか、いつ技を出せばよいのかが分からなくなる。
 */
export function follow(viewport: Viewport, layout: StageLayout, target: Vec): View {
  const whole = overview(viewport, layout);
  const near = whole.scale * lerp(1, maxZoom(viewport), isPortrait(viewport) ? 0.85 : 0.6);
  const aboveGround = toScreen(whole, viewport, { x: 0, y: 0 }).y - HUD_HEIGHT;
  const far = whole.scale * (isLow(viewport) ? 0.4 : 0.5);
  const scale = clamp(aboveGround / (target.y + 1.5), far, near);
  const view = onGround({ x: target.x + (viewport.width / scale) * 0.12, y: 0, scale }, viewport, layout, whole);
  // それでも収まらないほど高いときだけ見上げる
  const ceiling = view.y + (viewport.height / 2 - HUD_HEIGHT) / scale - 1.4;
  return { ...view, y: view.y + Math.max(0, target.y - ceiling) };
}

/**
 * とどめの 1 発を大きく映す。
 *
 * ふだんの近づき方よりさらに寄るが、地面の高さはそろえたままにする。
 * 高い所で決まったときだけ、その場所が画面に入るように見上げる。
 */
export function punchIn(viewport: Viewport, layout: StageLayout, at: Vec): View {
  const whole = overview(viewport, layout);
  const scale = Math.max(closeUp(viewport, layout).scale, whole.scale * maxZoom(viewport)) * 1.3;
  const view = onGround({ x: at.x, y: 0, scale }, viewport, layout, whole);
  const ceiling = view.y + (viewport.height / 2 - HUD_HEIGHT) / scale - 2;
  return { ...view, y: view.y + Math.max(0, at.y - ceiling) };
}

/** 縦長の画面ほど全体が小さく映るので、近づく倍率を大きくする。 */
function maxZoom(viewport: Viewport): number {
  return isPortrait(viewport) ? 2 : 1.35;
}

/** 地面の高さを全体図とそろえ、左右の端から先を映さないようにする。 */
function onGround(view: View, viewport: Viewport, layout: StageLayout, whole: View): View {
  const half = viewport.width / 2 / view.scale;
  const left = whole.x - viewport.width / 2 / whole.scale;
  const right = Math.max(layout.right, whole.x + viewport.width / 2 / whole.scale);
  const x = right - left <= half * 2 ? (left + right) / 2 : clamp(view.x, left + half, right - half);
  const groundY = toScreen(whole, viewport, { x: 0, y: 0 }).y;
  return { x, y: (groundY - viewport.height / 2) / view.scale, scale: view.scale };
}

/** なめらかに動き、揺れるカメラ。 */
export class Camera {
  private current: View;
  private trauma = 0;
  private time = 0;

  constructor(view: View) {
    this.current = view;
  }

  /** 揺れを含まない今の映し方。 */
  get base(): View {
    return this.current;
  }

  /** 描画に使う今の映し方。 */
  get view(): View {
    if (this.trauma <= 0) return this.current;
    // 強さの 2 乗で揺らすと、大きな爆発だけがはっきり揺れる
    const amount = (this.trauma * this.trauma * 16) / this.current.scale;
    return {
      ...this.current,
      x: this.current.x + Math.sin(this.time * 71) * amount,
      y: this.current.y + Math.sin(this.time * 83 + 1.7) * amount,
    };
  }

  /** すぐに切り替える。 */
  jump(view: View): void {
    this.current = view;
  }

  /** 揺らす。strength は 0〜1。 */
  shake(strength: number): void {
    this.trauma = Math.min(1, this.trauma + strength);
  }

  /** 目標へなめらかに近づける。 */
  update(target: View, dt: number, speed: number): void {
    this.time += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.8);
    // 大きさは比で動かすと、近づくときも離れるときも同じ速さに見える
    const scale = Math.exp(damp(Math.log(this.current.scale), Math.log(target.scale), speed, dt));
    this.current = { x: damp(this.current.x, target.x, speed, dt), y: damp(this.current.y, target.y, speed, dt), scale };
  }
}
