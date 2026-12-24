/** 音や爆発などの演出の出口。ゲームの計算は、描画や音の仕組みを知らずにここへ頼むだけにする。 */
import type { Vector3 } from 'three';
import type { SoundId } from '../audio/soundIds';

/** 演出の出口。 */
export interface Effects {
  /**
   * 爆発させる。
   * @param position 位置
   * @param size 大きさ
   * @param velocity 爆発した物の速度
   */
  explosion(position: Vector3, size: number, velocity?: Vector3): void;
  /**
   * 弾が当たった火花を散らす。
   * @param position 位置
   * @param strength 強さ
   */
  impact(position: Vector3, strength: number): void;
  /**
   * 効果音を鳴らす。
   * @param id 音の名前
   * @param position 音の出る場所。省略すると画面全体に鳴る
   * @param volume 音量の倍率
   * @param pitch 高さの倍率
   */
  sound(id: SoundId, position?: Vector3 | null, volume?: number, pitch?: number): void;
  /**
   * 画面を揺らす。
   * @param amount 強さ（0〜1）
   * @param position 揺れの元の場所。遠いほど弱くなる
   */
  shake(amount: number, position?: Vector3): void;
}

/** 何もしない演出。テストや裏での計算に使う。 */
export const NO_EFFECTS: Effects = {
  explosion: () => undefined,
  impact: () => undefined,
  sound: () => undefined,
  shake: () => undefined,
};
