/**
 * 設定と進み具合の保存。
 *
 * ブラウザの設定によっては保存領域が使えないことがあるので、
 * 読み書きに失敗しても遊べるようにする。壊れたデータは既定値に戻す。
 */
import type { StageResult } from '../game/scoring';
import { STAGES } from '../game/stages/index';
import type { StageId } from '../game/stages/types';

/** ステージの最高記録。 */
export interface StageRecord {
  readonly score: number;
  readonly stars: 1 | 2 | 3;
}

/** 保存するデータ。 */
export interface SaveData {
  /** 音楽を鳴らすか。 */
  music: boolean;
  /** 効果音を鳴らすか。 */
  sound: boolean;
  /** 振動させるか。 */
  vibration: boolean;
  /** 始まりのお話を見たか。 */
  storySeen: boolean;
  /** クリアしたステージの最高記録。 */
  best: Partial<Record<StageId, StageRecord>>;
}

/** 入り切りできる設定。 */
export type ToggleKey = 'music' | 'sound' | 'vibration';

/** 保存先の名前。 */
export const STORAGE_KEY = 'mochi-pon/save-v1';

/** 読み書きに必要な最小限の保存領域。 */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

/** 読み込んだ内容を検査し、おかしな部分を既定値に置き換える。 */
export function sanitizeSave(raw: unknown): SaveData {
  const save: SaveData = { music: true, sound: true, vibration: true, storySeen: false, best: {} };
  if (typeof raw !== 'object' || raw === null) return save;
  const source = raw as Partial<Record<keyof SaveData, unknown>>;
  save.music = source.music !== false;
  save.sound = source.sound !== false;
  save.vibration = source.vibration !== false;
  save.storySeen = source.storySeen === true;
  if (typeof source.best !== 'object' || source.best === null) return save;
  for (const { id } of STAGES) {
    const record = (source.best as Record<string, unknown>)[id] as { score?: unknown; stars?: unknown } | undefined;
    if (typeof record?.score !== 'number' || !Number.isFinite(record.score) || record.score < 0) continue;
    const stars = record.stars === 3 ? 3 : record.stars === 2 ? 2 : 1;
    save.best[id] = { score: Math.floor(record.score), stars };
  }
  return save;
}

/** 設定と進み具合を持ち、変わるたびに保存する。 */
export class SaveStore {
  readonly data: SaveData;

  /** @param storage 保存領域。使えないときは null */
  constructor(private readonly storage: StorageLike | null) {
    this.data = this.load();
  }

  /** 音楽・効果音・振動の入り切りを替え、新しい状態を返す。 */
  toggle(key: ToggleKey): boolean {
    this.data[key] = !this.data[key];
    this.save();
    return this.data[key];
  }

  /** 始まりのお話を見たことを記録する。 */
  markStorySeen(): void {
    this.data.storySeen = true;
    this.save();
  }

  /**
   * クリアした結果を記録する。
   * @returns 最高得点を更新したか
   */
  record(id: StageId, result: StageResult): boolean {
    if (!result.cleared || result.stars === 0) return false;
    const previous = this.data.best[id];
    const improved = !previous || result.score > previous.score;
    this.data.best[id] = {
      score: Math.max(result.score, previous?.score ?? 0),
      stars: Math.max(result.stars, previous?.stars ?? 1) as StageRecord['stars'],
    };
    this.save();
    return improved;
  }

  /** 遊べるステージか。最初のステージか、1 つ前をクリアしていれば遊べる。 */
  isUnlocked(id: StageId): boolean {
    const index = STAGES.findIndex((s) => s.id === id);
    const previous = STAGES[index - 1];
    return index === 0 || (previous !== undefined && this.data.best[previous.id] !== undefined) || this.data.best[id] !== undefined;
  }

  /** 次に遊ぶとよいステージ。まだクリアしていない最初のもの。全部クリアしていたら最初。 */
  get nextToPlay(): StageId {
    return (STAGES.find((s) => !this.data.best[s.id]) ?? STAGES[0]!).id;
  }

  /** 集めた星の数。 */
  get totalStars(): number {
    return Object.values(this.data.best).reduce((sum, record) => sum + record.stars, 0);
  }

  private save(): void {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // 保存できない環境では、このページを開いている間だけ有効にする
    }
  }

  private load(): SaveData {
    try {
      const text = this.storage?.getItem(STORAGE_KEY);
      return sanitizeSave(text ? JSON.parse(text) : null);
    } catch {
      return sanitizeSave(null);
    }
  }
}

/** ブラウザの保存領域。使えないときは null。 */
export function browserStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
