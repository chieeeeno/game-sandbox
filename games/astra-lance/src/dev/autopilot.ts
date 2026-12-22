/**
 * 開発用：ゲームを自動で遊ぶ。
 *
 * 最後まで遊べるかの確認や、画面の撮影に使う。本番ビルドには含まれない。
 */
import { Vector3 } from 'three';
import type { StageSession } from '../app/session';
import { clamp } from '../core/math';
import { createControlFrame } from '../core/input';
import type { ControlFrame } from '../core/input';
import type { Target } from '../game/target';

/** 計算用の一時領域。 */
const offset = new Vector3();

/** 自動操縦。 */
export class Autopilot {
  /** 使い回す操作内容。 */
  private readonly frame = createControlFrame();
  /** 経過時間（秒）。 */
  private time = 0;
  /** ミサイルのボタンを押し続けている時間（秒）。 */
  private holding = 0;
  /** ボス戦で、離脱を続ける残り時間（秒）。 */
  private retreat = 0;

  /**
   * 状況を見て、操作内容を決める。
   * @param dt 経過秒数
   * @param session ステージの進行
   * @returns 操作内容
   */
  decide(dt: number, session: StageSession): ControlFrame {
    this.time += dt;
    const { frame } = this;
    Object.assign(frame, createControlFrame());
    if (session.phase === 'rail') this.flyRail(session);
    else if (session.phase === 'boss') this.flyArena(dt, session);
    else if (session.phase === 'escape') this.flyRail(session);
    else return frame;

    const { world, player } = session;
    const targets = world.targets.filter((t) => t.lockable && t.position.distanceTo(player.position) < 380);
    frame.fire = targets.length > 0;
    // しばらく押して複数を捉え、離して撃つ
    if (targets.length > 0 && player.readyMissiles >= 3) this.holding += dt;
    else this.holding = 0;
    frame.missile = this.holding > 0 && this.holding < 0.8;
    if (this.holding > 0.85) this.holding = -0.6;
    const danger = world.shots.items.some(
      (shot) => shot.active && shot.side === 'enemy' && shot.position.distanceTo(player.position) < 20,
    );
    if (danger) frame.roll = Math.random() < 0.5 ? -1 : 1;
    return frame;
  }

  /**
   * 道中の操縦。敵の正面に回り込み、岩を避ける。
   * @param session ステージの進行
   */
  private flyRail(session: StageSession): void {
    const { world, railFlight } = session;
    const { right, up, forward, position } = railFlight.frame;
    let goalX = Math.sin(this.time * 0.6) * 7;
    let goalY = Math.sin(this.time * 0.9) * 4;
    let nearest = 340;
    for (const target of world.targets) {
      offset.copy(target.position).sub(position);
      const ahead = offset.dot(forward);
      if (ahead < 25 || ahead > nearest || !target.lockable) continue;
      nearest = ahead;
      goalX = clamp(offset.dot(right), -17, 17);
      goalY = clamp(offset.dot(up), -10, 10);
    }
    for (const obstacle of world.nearby) {
      if (!obstacle.enabled) continue;
      offset.copy(obstacle.center).sub(position);
      const ahead = offset.dot(forward);
      if (ahead < -5 || ahead > 120) continue;
      const dx = railFlight.x - offset.dot(right);
      const dy = railFlight.y - offset.dot(up);
      const gap = Math.hypot(dx, dy);
      const keep = obstacle.radius + 6;
      if (gap > keep) continue;
      goalX = clamp(railFlight.x + (dx / Math.max(gap, 0.1)) * 14, -18, 18);
      goalY = clamp(railFlight.y + (dy / Math.max(gap, 0.1)) * 14, -10, 10);
    }
    this.frame.steerX = clamp((goalX - railFlight.x) * 0.16, -1, 1);
    this.frame.steerY = clamp((goalY - railFlight.y) * 0.16, -1, 1);
  }

  /**
   * ボス戦の操縦。撃てる部品へ向かい、近づきすぎたら離れる。
   * @param dt 経過秒数
   * @param session ステージの進行
   */
  private flyArena(dt: number, session: StageSession): void {
    const { world, player, arenaFlight, boss } = session;
    let best: Target | null = null;
    let score = Number.POSITIVE_INFINITY;
    for (const target of world.targets) {
      if (!target.lockable) continue;
      const distance = target.position.distanceTo(player.position);
      const angle = offset.copy(target.position).sub(player.position).normalize().angleTo(player.forward);
      const value = distance * 0.004 + angle;
      if (value < score) {
        score = value;
        best = target;
      }
    }
    const goal = best?.position ?? boss?.focus;
    if (!goal || !boss) return;
    const distance = goal.distanceTo(player.position);
    // 行く手に船体や岩があれば、早めに離脱する
    const blocked = world.nearby.some((obstacle) => {
      offset.copy(obstacle.center).sub(player.position);
      const ahead = offset.dot(player.forward);
      return ahead > 0 && ahead < 95 + obstacle.radius * 0.6 && offset.addScaledVector(player.forward, -ahead).length() < obstacle.radius * 0.7 + 12;
    });
    this.retreat -= dt;
    if (this.retreat <= 0 && (distance < 85 || blocked)) this.retreat = 2.6;
    if (this.retreat > 0) {
      // ボスから離れる向きに、横と上へそれながら逃げる
      offset.copy(player.position).sub(boss.focus).normalize();
      offset.set(offset.x + offset.z * 0.9, offset.y + 0.35, offset.z - offset.x * 0.9).multiplyScalar(300).add(player.position);
      const away = arenaFlight.steerTowards(player.position, offset, 1);
      this.frame.steerX = away.x;
      this.frame.steerY = away.y;
      this.frame.boost = Math.abs(away.x) < 0.7;
      this.frame.brake = !this.frame.boost;
      return;
    }
    const steer = arenaFlight.steerTowards(player.position, goal, 1);
    this.frame.steerX = steer.x;
    this.frame.steerY = steer.y;
    this.frame.brake = Math.abs(steer.x) > 0.9;
  }
}
