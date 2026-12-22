/** 当たり判定の計算。 */
import { Quaternion, Vector3 } from 'three';
import { clamp } from '../core/math';

/**
 * 線分と球が交わるかを調べる。速い弾がすり抜けないよう、移動した線分全体で判定する。
 * @param from 線分の始点
 * @param to 線分の終点
 * @param center 球の中心
 * @param radius 球の半径
 * @returns 交わるときは、線分上で最も近い位置の割合（0〜1）。交わらないときは -1
 */
export function segmentSphere(from: Vector3, to: Vector3, center: Vector3, radius: number): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const lengthSq = dx * dx + dy * dy + dz * dz;
  const t =
    lengthSq > 0
      ? clamp(((center.x - from.x) * dx + (center.y - from.y) * dy + (center.z - from.z) * dz) / lengthSq, 0, 1)
      : 0;
  const px = from.x + dx * t - center.x;
  const py = from.y + dy * t - center.y;
  const pz = from.z + dz * t - center.z;
  return px * px + py * py + pz * pz <= radius * radius ? t : -1;
}

/** 当たると危ない物。球または傾いた箱で表す。 */
export interface Obstacle {
  /** 中心。 */
  readonly center: Vector3;
  /** 球の半径。箱のときは、箱を包む球の半径。 */
  radius: number;
  /** 箱の半分の大きさ。球のときは null。 */
  readonly half: Vector3 | null;
  /** 箱の回転。球のときは使わない。 */
  readonly quaternion: Quaternion;
  /** 当たったときのダメージ。 */
  damage: number;
  /** 判定するか。開いた扉などは false にする。 */
  enabled: boolean;
}

/**
 * 球の形の障害物を作る。
 * @param center 中心
 * @param radius 半径
 * @param damage ダメージ
 * @returns 障害物
 */
export function sphereObstacle(center: Vector3, radius: number, damage = 18): Obstacle {
  return { center: center.clone(), radius, half: null, quaternion: new Quaternion(), damage, enabled: true };
}

/**
 * 箱の形の障害物を作る。
 * @param center 中心
 * @param half 半分の大きさ
 * @param quaternion 回転
 * @param damage ダメージ
 * @returns 障害物
 */
export function boxObstacle(center: Vector3, half: Vector3, quaternion: Quaternion, damage = 18): Obstacle {
  return {
    center: center.clone(),
    radius: half.length(),
    half: half.clone(),
    quaternion: quaternion.clone(),
    damage,
    enabled: true,
  };
}

/** 計算用の一時領域。 */
const local = new Vector3();
/** 計算用の一時領域。 */
const nearest = new Vector3();
/** 計算用の一時領域。 */
const inverse = new Quaternion();

/**
 * 球が障害物に触れているかを調べ、触れていれば押し戻す向きと深さを求める。
 * @param position 球の中心
 * @param radius 球の半径
 * @param obstacle 障害物
 * @param push 押し戻す向き（長さ 1）の書き込み先
 * @returns 食い込んだ深さ。触れていないときは 0
 */
export function penetrate(position: Vector3, radius: number, obstacle: Obstacle, push: Vector3): number {
  push.copy(position).sub(obstacle.center);
  const reach = radius + obstacle.radius;
  const distanceSq = push.lengthSq();
  if (distanceSq > reach * reach) return 0;
  if (!obstacle.half) {
    const distance = Math.sqrt(distanceSq);
    if (distance < 1e-6) push.set(0, 1, 0);
    else push.divideScalar(distance);
    return reach - distance;
  }
  // 箱を基準にした座標に直して、箱の表面で最も近い点を探す
  inverse.copy(obstacle.quaternion).invert();
  local.copy(push).applyQuaternion(inverse);
  const h = obstacle.half;
  nearest.set(clamp(local.x, -h.x, h.x), clamp(local.y, -h.y, h.y), clamp(local.z, -h.z, h.z));
  push.copy(local).sub(nearest);
  const distance = push.length();
  if (distance > radius) return 0;
  if (distance > 1e-6) {
    push.divideScalar(distance).applyQuaternion(obstacle.quaternion);
    return radius - distance;
  }
  // 中心が箱の中に入っているときは、最も近い面から外へ出す
  const gaps = [h.x - Math.abs(local.x), h.y - Math.abs(local.y), h.z - Math.abs(local.z)];
  const axis = gaps.indexOf(Math.min(...gaps));
  push.set(0, 0, 0).setComponent(axis, local.getComponent(axis) < 0 ? -1 : 1);
  push.applyQuaternion(obstacle.quaternion);
  return (gaps[axis] as number) + radius;
}

/**
 * 線分が障害物に当たるかを調べる。弾が岩や壁で止まるようにするために使う。
 * @param from 線分の始点
 * @param to 線分の終点
 * @param obstacle 障害物
 * @returns 当たる位置の割合（0〜1）。当たらないときは -1
 */
export function segmentObstacle(from: Vector3, to: Vector3, obstacle: Obstacle): number {
  if (!obstacle.half) return segmentSphere(from, to, obstacle.center, obstacle.radius);
  if (segmentSphere(from, to, obstacle.center, obstacle.radius) < 0) return -1;
  inverse.copy(obstacle.quaternion).invert();
  const a = local.copy(from).sub(obstacle.center).applyQuaternion(inverse);
  const b = nearest.copy(to).sub(obstacle.center).applyQuaternion(inverse);
  let enter = 0;
  let exit = 1;
  for (let axis = 0; axis < 3; axis++) {
    const start = a.getComponent(axis);
    const delta = b.getComponent(axis) - start;
    const size = obstacle.half.getComponent(axis);
    if (Math.abs(delta) < 1e-9) {
      if (Math.abs(start) > size) return -1;
      continue;
    }
    const t1 = (-size - start) / delta;
    const t2 = (size - start) / delta;
    enter = Math.max(enter, Math.min(t1, t2));
    exit = Math.min(exit, Math.max(t1, t2));
    if (enter > exit) return -1;
  }
  return enter;
}
