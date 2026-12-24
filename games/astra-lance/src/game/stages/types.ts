/** ステージの内容を表すデータの形。 */
import type { StageId } from '../../core/storage';
import type { Triple } from '../../gfx/builder';
import type { StageEvent } from '../director';
import type { RadioLine } from '../radio';

/** ボスの名前。 */
export type BossId = 'python' | 'erebus' | 'nyx';

/** 音楽の名前。 */
export type TrackId = 'title' | 'stage1' | 'stage2' | 'stage3' | 'boss' | 'final' | 'escape' | 'ending';

/** ボスを倒した後の脱出の内容。 */
export interface EscapeData {
  /** 前進の速さ。 */
  readonly cruise: number;
  /** レールの通過点。 */
  readonly railPoints: readonly Triple[];
  /** 途中で起こる出来事。 */
  readonly events: readonly StageEvent[];
  /** 外へ出るまでの制限時間（秒）。 */
  readonly limit: number;
  /** ここまで来れば脱出成功とみなす距離。 */
  readonly finishAt: number;
  /** 音楽。 */
  readonly music: TrackId;
}

/** ステージの内容。 */
export interface StageData {
  /** 番号。 */
  readonly id: StageId;
  /** 表示名。 */
  readonly title: string;
  /** 作戦名。 */
  readonly codename: string;
  /** 出撃前に見せる説明。 */
  readonly briefing: string;
  /** 前進の速さ。 */
  readonly cruise: number;
  /** レールの通過点。 */
  readonly railPoints: readonly Triple[];
  /** 途中で起こる出来事。 */
  readonly events: readonly StageEvent[];
  /** ボス。 */
  readonly boss: BossId;
  /** ボスの表示名。 */
  readonly bossName: string;
  /** ボスの肩書き。 */
  readonly bossTitle: string;
  /** ボスが現れたときの無線。 */
  readonly bossRadio: readonly RadioLine[];
  /** 戦域の半径。 */
  readonly arenaRadius: number;
  /** 道中の音楽。 */
  readonly music: TrackId;
  /** ボス戦の音楽。 */
  readonly bossMusic: TrackId;
  /** ボスを倒した後の脱出。なければ、そのまま帰還する。 */
  readonly escape?: EscapeData;
  /** クリアしたときの無線。 */
  readonly clearRadio: readonly RadioLine[];
}
