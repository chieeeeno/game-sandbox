/** 照準・ロックオン・敵の方向などの印を、画面のどこに出すか決める。 */
import { Vector3 } from 'three';
import type { PerspectiveCamera } from 'three';
import { clamp } from '../core/math';
import type { Target } from '../game/target';
import type { World } from '../game/world';
import { MarkerKind } from './markers';
import type { MarkerBatch, MarkerColor } from './markers';

/** 照準の色。 */
const AIM: MarkerColor = [0.72, 1, 0.93];
/** 狙える敵の囲みの色。 */
const HOSTILE: MarkerColor = [1, 0.78, 0.42];
/** ロックオンの色。 */
const LOCKED: MarkerColor = [1, 0.3, 0.24];
/** 弱点の色。 */
const WEAK: MarkerColor = [1, 0.62, 0.2];
/** 命中の色。 */
const HIT: MarkerColor = [1, 1, 1];

/** 画面上の位置。 */
export interface ScreenPoint {
  /** 横位置（-1〜1）。 */
  readonly x: number;
  /** 縦位置（-1〜1、上が正）。 */
  readonly y: number;
  /** カメラの前にあるか。 */
  readonly front: boolean;
  /** カメラからの距離。 */
  readonly distance: number;
}

/** 計算用の一時領域。 */
const vector = new Vector3();

/**
 * ワールド座標が画面のどこに映るかを求める。
 * @param position ワールド座標
 * @param camera カメラ
 * @returns 画面上の位置
 */
export function projectToScreen(position: Vector3, camera: PerspectiveCamera): ScreenPoint {
  vector.copy(position).applyMatrix4(camera.matrixWorldInverse);
  const front = vector.z < -0.5;
  const distance = vector.length();
  vector.applyMatrix4(camera.projectionMatrix);
  return { x: vector.x, y: vector.y, front, distance };
}

/**
 * 画面の外にある物の方向を、画面の縁の位置と矢印の角度に直す。
 * @param point 画面上の位置
 * @param aspect 画面の横と縦の比
 * @returns 縁の位置と、矢印の回転（ラジアン）。画面の中にあれば null
 */
export function edgeIndicator(point: ScreenPoint, aspect: number): { x: number; y: number; rotation: number } | null {
  if (point.front && Math.abs(point.x) < 0.94 && Math.abs(point.y) < 0.9) return null;
  // 後ろにある物は左右と上下が逆に映るので、向きを戻す
  const flip = point.front ? 1 : -1;
  let dx = point.x * flip * aspect;
  let dy = point.y * flip;
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) {
    dx = 0;
    dy = -1;
  } else {
    dx /= length;
    dy /= length;
  }
  // 画面の縁に沿った楕円の上に並べる
  return { x: (dx * 0.8 * Math.min(aspect, 1.5)) / aspect, y: dy * 0.74, rotation: Math.atan2(-dx, dy) };
}

/** 照準と印の表示。 */
export class ReticleView {
  /** 命中の印の残り時間（秒）。 */
  private hitTime = 0;
  /** 計算用の一時領域。 */
  private readonly point = new Vector3();

  /**
   * @param markers 図形をまとめて描く先
   */
  constructor(private readonly markers: MarkerBatch) {}

  /** 弾が当たったことを知らせる。 */
  registerHit(): void {
    this.hitTime = 0.12;
  }

  /**
   * 印を並べる。
   * @param dt 経過秒数
   * @param time 経過時間（秒）
   * @param world 戦場
   * @param locks 捉えている相手
   * @param camera カメラ
   * @param height 画面の高さ（ピクセル）
   * @param pointer マウスの位置。マウスでなければ null
   * @param bossTargets ボスの部品
   */
  update(
    dt: number,
    time: number,
    world: World,
    locks: readonly Target[],
    camera: PerspectiveCamera,
    height: number,
    pointer: { readonly x: number; readonly y: number } | null,
    bossTargets: readonly Target[],
  ): void {
    const { markers, point } = this;
    const { player } = world;
    if (!player.alive) return;
    this.hitTime = Math.max(0, this.hitTime - dt);
    // 画面の小さい端末でも見えるよう、画面の高さに合わせて大きさを決める
    const unit = clamp(height / 720, 0.62, 1.5);

    const near = projectToScreen(point.copy(player.aim).multiplyScalar(42).add(player.position), camera);
    let far = projectToScreen(point.copy(player.aim).multiplyScalar(135).add(player.position), camera);
    if (pointer) far = { x: pointer.x, y: pointer.y, front: true, distance: 1 };
    if (near.front) markers.add(MarkerKind.reticle, near.x, near.y, 32 * unit, AIM, 0.6);
    if (far.front) {
      markers.add(MarkerKind.farReticle, far.x, far.y, 23 * unit, AIM, 0.95);
      if (this.hitTime > 0) markers.add(MarkerKind.hit, far.x, far.y, 17 * unit, HIT, this.hitTime * 8);
    }

    const counts = new Map<Target, number>();
    for (const lock of locks) counts.set(lock, (counts.get(lock) ?? 0) + 1);
    for (const target of world.targets) {
      const screen = projectToScreen(target.position, camera);
      const boss = bossTargets.includes(target);
      const locked = counts.get(target) ?? 0;
      if (screen.front && Math.abs(screen.x) < 1.05 && Math.abs(screen.y) < 1.05) {
        const apparent = (target.radius / screen.distance / Math.tan((camera.fov * Math.PI) / 360)) * height * 0.5;
        const size = clamp(apparent * 1.25, 12 * unit, 60 * unit);
        if (target.lockable && screen.distance < 460) {
          markers.add(MarkerKind.bracket, screen.x, screen.y, size, boss ? WEAK : HOSTILE, boss ? 0.8 : 0.5);
        }
        if (locked > 0) {
          for (let i = 0; i < Math.min(locked, 3); i++) {
            markers.add(MarkerKind.lock, screen.x, screen.y, size * (1.28 + i * 0.26), LOCKED, 1 - i * 0.25, time * 2.6 * (i % 2 ? -1 : 1));
          }
        }
        if (target.ratio < 0.995 && target.lockable) {
          markers.add(MarkerKind.gauge, screen.x, screen.y + ((size + 9 * unit) / height) * 2, Math.max(16 * unit, size * 0.8), boss ? WEAK : HOSTILE, 0.95, 0, target.ratio);
        }
      } else if (boss || world.rail === null) {
        const edge = edgeIndicator(screen, camera.aspect);
        if (edge) markers.add(MarkerKind.arrow, edge.x, edge.y, (boss ? 15 : 10) * unit, boss ? WEAK : LOCKED, boss ? 0.95 : 0.6, edge.rotation);
      }
    }
  }
}
