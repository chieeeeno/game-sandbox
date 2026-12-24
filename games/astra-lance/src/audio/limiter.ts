/** 同じ音が一度に重なりすぎるのを防ぐ。 */
import type { SoundId } from './soundIds';

/** 音ごとの、次に鳴らせるまでの間隔（秒）。書いていない音は制限しない。 */
const INTERVALS: Readonly<Partial<Record<SoundId, number>>> = {
  laser: 0.05,
  enemyShot: 0.05,
  hit: 0.045,
  armor: 0.09,
  deflect: 0.06,
  explosionSmall: 0.06,
  explosionMedium: 0.09,
  explosionLarge: 0.16,
  missile: 0.04,
  flyby: 0.3,
  alarm: 1.2,
};

/** 同時に鳴らせる音の数。 */
const MAX_VOICES = 26;

/** 音を鳴らしてよいかを判断する。 */
export class SoundLimiter {
  /** 音ごとの、最後に鳴らした時刻。 */
  private readonly last = new Map<SoundId, number>();
  /** 現在鳴っている音の終わる時刻。 */
  private endings: number[] = [];

  /**
   * 鳴らしてよければ記録する。
   * @param id 音の名前
   * @param now 現在の時刻（秒）
   * @param duration 音の長さ（秒）
   * @returns 鳴らしてよいか
   */
  allow(id: SoundId, now: number, duration: number): boolean {
    const interval = INTERVALS[id] ?? 0;
    if (now - (this.last.get(id) ?? Number.NEGATIVE_INFINITY) < interval) return false;
    this.endings = this.endings.filter((time) => time > now);
    if (this.endings.length >= MAX_VOICES) return false;
    this.last.set(id, now);
    this.endings.push(now + duration);
    return true;
  }
}
