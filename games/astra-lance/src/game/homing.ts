/** 狙いと誘導の計算。 */
import { Vector3 } from 'three';

/** 計算用の一時領域。 */
const axis = new Vector3();

/**
 * 向きを、目標の向きへ指定した角度まで回す。
 * @param direction 現在の向き（長さ 1）。この値を書き換える
 * @param desired 目標の向き（長さ 1）
 * @param maxAngle 今回回してよい最大の角度（ラジアン）
 * @returns 書き換えた向き
 */
export function rotateTowards(direction: Vector3, desired: Vector3, maxAngle: number): Vector3 {
  const angle = direction.angleTo(desired);
  if (angle <= maxAngle) return direction.copy(desired);
  axis.crossVectors(direction, desired);
  // 真後ろを向くときは回転の軸が決まらないので、現在の向きと直角な軸を選ぶ
  if (axis.lengthSq() < 1e-10) {
    if (Math.abs(direction.y) < 0.9) axis.set(-direction.z, 0, direction.x);
    else axis.set(0, direction.z, -direction.y);
  }
  return direction.applyAxisAngle(axis.normalize(), maxAngle).normalize();
}

/**
 * 動く相手に当てるための、少し先の位置を求める。
 * @param origin 撃つ位置
 * @param shooterVelocity 撃つ側の速度
 * @param target 相手の位置
 * @param targetVelocity 相手の速度
 * @param shotSpeed 撃つ側から見た弾の速さ
 * @param out 書き込み先
 * @returns 狙うべき位置
 */
export function leadPosition(
  origin: Vector3,
  shooterVelocity: Vector3,
  target: Vector3,
  targetVelocity: Vector3,
  shotSpeed: number,
  out: Vector3,
): Vector3 {
  // 到達までの時間が分かると位置が決まり、位置が分かると時間が決まるので、2 回だけ繰り返して近づける
  out.copy(target);
  for (let i = 0; i < 2; i++) {
    const time = out.distanceTo(origin) / shotSpeed;
    out.copy(target).addScaledVector(targetVelocity, time).addScaledVector(shooterVelocity, -time);
  }
  return out;
}

/** 狙いを補助するときの候補。 */
export interface AimCandidate {
  /** 位置。 */
  readonly position: Vector3;
  /** 速度。 */
  readonly velocity: Vector3;
  /** 半径。 */
  readonly radius: number;
}

/** 計算用の一時領域。 */
const predicted = new Vector3();
/** 計算用の一時領域。 */
const best = new Vector3();

/**
 * 照準の近くに敵がいるとき、弾の向きをその敵へ寄せる。
 * @param origin 撃つ位置
 * @param velocity 撃つ側の速度
 * @param aim 照準の向き（長さ 1）
 * @param candidates 敵の一覧
 * @param cone 補助が働く角度（ラジアン）
 * @param shotSpeed 弾の速さ
 * @param range 補助が働く距離
 * @param out 書き込み先
 * @returns 補助した後の向き（長さ 1）
 */
export function assistAim(
  origin: Vector3,
  velocity: Vector3,
  aim: Vector3,
  candidates: Iterable<AimCandidate>,
  cone: number,
  shotSpeed: number,
  range: number,
  out: Vector3,
): Vector3 {
  let bestScore = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    leadPosition(origin, velocity, candidate.position, candidate.velocity, shotSpeed, predicted);
    predicted.sub(origin);
    const distance = predicted.length();
    if (distance > range || distance < 1) continue;
    predicted.divideScalar(distance);
    // 大きな敵は端を狙っても当たるので、見かけの大きさの分だけ角度を割り引く
    const angle = Math.max(0, Math.acos(Math.min(1, predicted.dot(aim))) - Math.atan(candidate.radius / distance) * 0.8);
    if (angle > cone) continue;
    const score = angle + distance * 0.0002;
    if (score < bestScore) {
      bestScore = score;
      best.copy(predicted);
    }
  }
  if (bestScore === Number.POSITIVE_INFINITY) return out.copy(aim);
  return out.copy(best);
}
