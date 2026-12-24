/**
 * 自機が進む「レール」。
 *
 * 制御点を通るなめらかな曲線を、始点からの距離で引けるようにする。
 * 敵や障害物の配置も「距離・横・縦」で書けるので、曲がりくねった道でも扱いやすい。
 */
import { CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from 'three';
import { clamp } from './math';

/** レール上のある 1 点での位置と向き。前方は -Z、右は +X、上は +Y に対応する。 */
export class RailFrame {
  /** ワールド座標での位置。 */
  readonly position = new Vector3();
  /** 進行方向。 */
  readonly forward = new Vector3(0, 0, -1);
  /** 右方向。 */
  readonly right = new Vector3(1, 0, 0);
  /** 上方向。 */
  readonly up = new Vector3(0, 1, 0);
  /** 上の 3 方向をまとめた回転。 */
  readonly quaternion = new Quaternion();
}

/** 世界の真上。レールの傾きの基準にする。 */
const WORLD_UP = new Vector3(0, 1, 0);

/** 距離で引けるレール。 */
export class Rail {
  /** レールの全長。 */
  readonly length: number;
  /** 等間隔に取った標本点。 */
  private readonly points: Vector3[] = [];
  /** 各標本点での進行方向。 */
  private readonly tangents: Vector3[] = [];
  /** 標本点どうしの間隔。 */
  private readonly step: number;
  /** 計算用の一時行列。 */
  private readonly matrix = new Matrix4();
  /** 計算用の一時ベクトル。 */
  private readonly back = new Vector3();
  /** 座標変換で使い回す枠。 */
  private readonly scratch = new RailFrame();

  /**
   * @param controlPoints 通過させたい点（2 点以上）
   * @param spacing 標本点のおおよその間隔
   */
  constructor(controlPoints: readonly Vector3[], spacing = 8) {
    if (controlPoints.length < 2) throw new Error('レールには 2 点以上の制御点が必要です');
    const curve = new CatmullRomCurve3([...controlPoints], false, 'centripetal');
    curve.arcLengthDivisions = Math.max(400, controlPoints.length * 80);
    this.length = curve.getLength();
    const count = Math.max(2, Math.ceil(this.length / spacing));
    this.step = this.length / count;
    for (let i = 0; i <= count; i++) {
      this.points.push(curve.getPointAt(i / count));
      this.tangents.push(curve.getTangentAt(i / count).normalize());
    }
  }

  /**
   * 指定した距離での位置と向きを求める。範囲の外は端の向きのまま直線で延長する。
   * @param distance 始点からの距離
   * @param out 書き込み先
   * @returns 書き込み先と同じもの
   */
  sample(distance: number, out: RailFrame): RailFrame {
    const last = this.points.length - 1;
    const inside = clamp(distance, 0, this.length);
    const f = inside / this.step;
    const index = Math.min(last - 1, Math.floor(f));
    const t = f - index;
    const p0 = this.points[index] as Vector3;
    const p1 = this.points[index + 1] as Vector3;
    out.position.lerpVectors(p0, p1, t);
    out.forward.lerpVectors(this.tangents[index] as Vector3, this.tangents[index + 1] as Vector3, t).normalize();
    if (distance !== inside) out.position.addScaledVector(out.forward, distance - inside);
    out.right.crossVectors(out.forward, WORLD_UP).normalize();
    out.up.crossVectors(out.right, out.forward).normalize();
    this.matrix.makeBasis(out.right, out.up, this.back.copy(out.forward).negate());
    out.quaternion.setFromRotationMatrix(this.matrix);
    return out;
  }

  /**
   * レール基準の座標をワールド座標に変換する。
   * @param distance 始点からの距離
   * @param x 右方向のずれ
   * @param y 上方向のずれ
   * @param out 書き込み先
   * @returns 書き込み先と同じもの
   */
  toWorld(distance: number, x: number, y: number, out: Vector3): Vector3 {
    const frame = this.sample(distance, this.scratch);
    return out.copy(frame.position).addScaledVector(frame.right, x).addScaledVector(frame.up, y);
  }

  /**
   * 曲がり具合を求める。カメラを傾けるために使う。
   * @param distance 始点からの距離
   * @param span 前後に見る長さ
   * @returns 右に曲がるとき正、左に曲がるとき負の値
   */
  turnRate(distance: number, span = 60): number {
    const ahead = this.sample(distance + span, this.scratch).forward;
    const ax = ahead.x;
    const az = ahead.z;
    const here = this.sample(distance, this.scratch);
    return ax * here.right.x + az * here.right.z;
  }
}
