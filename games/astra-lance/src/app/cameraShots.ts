/** 演出用のカメラ。決められた時間ずつ、順番に画面を切り替える。 */
import type { PerspectiveCamera } from 'three';

/** 1 つの画面。 */
export interface CameraShot {
  /** 続く時間（秒）。 */
  readonly duration: number;
  /**
   * カメラを置く。
   * @param t この画面の中での進み具合（0〜1）
   * @param camera カメラ
   */
  readonly place: (t: number, camera: PerspectiveCamera) => void;
}

/** 画面の切り替えを進める。 */
export class ShotSequence {
  /** 現在の画面の番号。 */
  private index = 0;
  /** 現在の画面が始まってからの時間（秒）。 */
  private elapsed = 0;

  /**
   * @param shots 画面の一覧（順番に再生する）
   */
  constructor(private readonly shots: readonly CameraShot[]) {}

  /** すべて終わったか。 */
  get finished(): boolean {
    return this.index >= this.shots.length;
  }

  /**
   * 時間を進めて、カメラを置く。
   * @param dt 経過秒数
   * @param camera カメラ
   * @returns まだ続いているか
   */
  update(dt: number, camera: PerspectiveCamera): boolean {
    this.elapsed += dt;
    let shot = this.shots[this.index];
    while (shot && this.elapsed >= shot.duration) {
      this.elapsed -= shot.duration;
      this.index++;
      shot = this.shots[this.index];
    }
    if (!shot) return false;
    shot.place(this.elapsed / shot.duration, camera);
    camera.updateMatrixWorld();
    return true;
  }

  /** 残りを飛ばして終わらせる。 */
  skip(): void {
    this.index = this.shots.length;
  }
}
