/** 音の出口。音が使えない環境やテストでは、何もしない代わりを使う。 */
import type { TrackId } from '../game/stages/types';
import type { SoundId } from './soundIds';

/** 音の出口。 */
export interface AudioOutput {
  /**
   * 効果音を鳴らす。
   * @param id 音の名前
   * @param volume 音量（0〜1）
   * @param pan 左右の位置（-1〜1）
   * @param pitch 高さの倍率
   */
  play(id: SoundId, volume: number, pan: number, pitch: number): void;
  /**
   * 音楽を切り替える。
   * @param track 音楽の名前。null なら止める
   * @param fade 切り替えにかける時間（秒）
   */
  playMusic(track: TrackId | null, fade?: number): void;
  /**
   * 音楽を先に用意しておく。
   * @param tracks 用意する音楽
   */
  prepareMusic(tracks: readonly TrackId[]): Promise<void>;
  /**
   * 自機の噴射音を変える。
   * @param level 音量（0〜1）
   * @param pitch 高さの倍率
   */
  setEngine(level: number, pitch: number): void;
}

/** 何も鳴らさない出口。 */
export const SILENT_AUDIO: AudioOutput = {
  play: () => undefined,
  playMusic: () => undefined,
  prepareMusic: () => Promise.resolve(),
  setEngine: () => undefined,
};
