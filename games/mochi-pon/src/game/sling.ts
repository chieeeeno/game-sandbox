/** パチンコ。引っぱった量から、飛び出す速さと通り道を計算する。 */
import { length, limitLength } from '../core/math';
import type { Vec } from '../core/math';
import { drift, passTorii, PLAIN_AIR } from './air';
import type { Air } from './air';
import { GRAVITY, MAX_PULL, MAX_SPEED, MIN_POWER, SLING, STEP } from './balance';

/**
 * 引ける範囲に収める。
 * 後ろ（画面の左）へ飛ばしても何もないので、右へは引けないようにする。
 */
export function constrainPull(raw: Vec): Vec {
  return limitLength({ x: Math.min(raw.x, 0), y: raw.y }, MAX_PULL);
}

/** 引きの強さ（0〜1）。 */
export function pullPower(pull: Vec): number {
  return Math.min(1, length(pull) / MAX_PULL);
}

/** 飛ばせるだけ引いているか。 */
export function canLaunch(pull: Vec): boolean {
  return pullPower(pull) >= MIN_POWER;
}

/** 引いた向きの反対へ、引いた長さに比例した速さで飛び出す。 */
export function launchVelocity(pull: Vec): Vec {
  const k = MAX_SPEED / MAX_PULL;
  return { x: -pull.x * k, y: -pull.y * k };
}

/**
 * 角度と強さから引きを作る。
 * @param angle 飛び出す角度（ラジアン）。0 で真横、正で上向き
 * @param power 強さ（0〜1）
 */
export function pullFrom(angle: number, power: number): Vec {
  return { x: -Math.cos(angle) * power * MAX_PULL, y: -Math.sin(angle) * power * MAX_PULL };
}

/**
 * 何にも当たらなかったときの通り道を予測する。
 *
 * 物理エンジンと同じ順番で足し合わせるので、実際の飛び方とぴったり重なる。
 * ゴムを抜けるまではまっすぐ進み、抜けたところから落ち始める。
 * @param pull 引き
 * @param steps 何コマ先まで計算するか
 * @param air 空の様子。風や鳥居があれば、その分も計算に入れる
 * @returns 1 コマごとの位置。先頭は引いた位置
 */
export function predictPath(pull: Vec, steps: number, air: Air = PLAIN_AIR): Vec[] {
  let velocity = launchVelocity(pull);
  let position = { x: SLING.x + pull.x, y: SLING.y + pull.y };
  const path: Vec[] = [{ ...position }];
  let released = hasPassedSling(position, velocity);
  for (let i = 0; i < steps; i++) {
    const before = position;
    if (released) {
      const push = drift(air, position, velocity);
      velocity = { x: velocity.x + push.x * STEP, y: velocity.y + (push.y - GRAVITY * air.gravity) * STEP };
    }
    position = { x: position.x + velocity.x * STEP, y: position.y + velocity.y * STEP };
    const passage = released ? passTorii(air, before, position, velocity) : null;
    if (passage) ({ position, velocity } = passage);
    released ||= hasPassedSling(position, velocity);
    path.push({ ...position });
  }
  return path;
}

/** ゴムの中心を通り過ぎたか。 */
export function hasPassedSling(position: Vec, velocity: Vec): boolean {
  return (position.x - SLING.x) * velocity.x + (position.y - SLING.y) * velocity.y >= 0;
}
