/**
 * 設定と進み具合の保存。
 *
 * ブラウザの設定によっては保存領域が使えないことがあるので、
 * 読み書きに失敗しても遊べるようにする。壊れたデータは既定値に戻す。
 */
import { clamp } from './math';
import type { QualityTier } from './quality';

/** 難易度。 */
export type Difficulty = 'easy' | 'normal' | 'hard';

/** ステージの番号。 */
export type StageId = 1 | 2 | 3;

/** 評価。 */
export type Rank = 'S' | 'A' | 'B' | 'C' | 'D';

/** 遊ぶ人が変えられる設定。 */
export interface Settings {
  /** 難易度。 */
  difficulty: Difficulty;
  /** 上下の操作を逆にするか。 */
  invertY: boolean;
  /** 画質。auto なら端末に合わせる。 */
  quality: 'auto' | QualityTier;
  /** 音楽の音量（0〜1）。 */
  music: number;
  /** 効果音の音量（0〜1）。 */
  effects: number;
  /** 機銃を自動で撃つか。auto ならスマホのときだけ自動にする。 */
  autoFire: 'auto' | 'on' | 'off';
  /** ボス戦で機首を敵の方へゆっくり向ける補助を使うか。auto ならスマホのときだけ使う。 */
  turnAssist: 'auto' | 'on' | 'off';
}

/** ステージごとの最高記録。 */
export interface StageRecord {
  /** 得点。 */
  score: number;
  /** 評価。 */
  rank: Rank;
}

/** 進み具合。 */
export interface Progress {
  /** 遊べる最も先のステージ。 */
  unlocked: StageId;
  /** ステージごとの最高記録。 */
  best: Partial<Record<StageId, StageRecord>>;
  /** 最後まで遊んだか。 */
  completed: boolean;
}

/** 保存するデータの全体。 */
export interface SaveData {
  /** 設定。 */
  settings: Settings;
  /** 進み具合。 */
  progress: Progress;
}

/** 保存先の名前。 */
export const STORAGE_KEY = 'astra-lance/save-v1';

/** 評価を良い順に並べたもの。 */
export const RANKS: readonly Rank[] = ['S', 'A', 'B', 'C', 'D'];

/**
 * 初期状態のデータを作る。
 * @returns 新しいデータ
 */
export function createDefaultSave(): SaveData {
  return {
    settings: {
      difficulty: 'normal',
      invertY: false,
      quality: 'auto',
      music: 0.7,
      effects: 0.8,
      autoFire: 'auto',
      turnAssist: 'auto',
    },
    progress: { unlocked: 1, best: {}, completed: false },
  };
}

/**
 * 値が候補のどれかならその値を、違えば既定値を返す。
 * @param value 調べる値
 * @param choices 候補
 * @param fallback 既定値
 * @returns 正しいことが分かった値
 */
function oneOf<T>(value: unknown, choices: readonly T[], fallback: T): T {
  return choices.includes(value as T) ? (value as T) : fallback;
}

/**
 * 0〜1 の数値ならその値を、違えば既定値を返す。
 * @param value 調べる値
 * @param fallback 既定値
 * @returns 0〜1 の値
 */
function ratio(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? clamp(value, 0, 1) : fallback;
}

/**
 * 読み込んだ内容を検査し、おかしな部分を既定値に置き換える。
 * @param raw 読み込んだ内容
 * @returns 安全に使えるデータ
 */
export function sanitizeSave(raw: unknown): SaveData {
  const save = createDefaultSave();
  if (typeof raw !== 'object' || raw === null) return save;
  const source = raw as { settings?: Record<string, unknown>; progress?: Record<string, unknown> };
  const s = source.settings;
  if (typeof s === 'object' && s !== null) {
    save.settings = {
      difficulty: oneOf(s.difficulty, ['easy', 'normal', 'hard'] as const, 'normal'),
      invertY: s.invertY === true,
      quality: oneOf(s.quality, ['auto', 'low', 'medium', 'high', 'ultra'] as const, 'auto'),
      music: ratio(s.music, save.settings.music),
      effects: ratio(s.effects, save.settings.effects),
      autoFire: oneOf(s.autoFire, ['auto', 'on', 'off'] as const, 'auto'),
      turnAssist: oneOf(s.turnAssist, ['auto', 'on', 'off'] as const, 'auto'),
    };
  }
  const p = source.progress;
  if (typeof p === 'object' && p !== null) {
    save.progress.unlocked = oneOf(p.unlocked, [1, 2, 3] as const, 1);
    save.progress.completed = p.completed === true;
    const best = p.best;
    if (typeof best === 'object' && best !== null) {
      for (const id of [1, 2, 3] as const) {
        const record = (best as Record<string, unknown>)[id];
        if (typeof record !== 'object' || record === null) continue;
        const { score, rank } = record as { score?: unknown; rank?: unknown };
        if (typeof score !== 'number' || !Number.isFinite(score) || score < 0) continue;
        save.progress.best[id] = { score: Math.floor(score), rank: oneOf(rank, RANKS, 'D') };
      }
    }
  }
  return save;
}

/** 読み書きに必要な最小限の保存領域。 */
export interface StorageLike {
  /** 値を読む。 */
  getItem(key: string): string | null;
  /** 値を書く。 */
  setItem(key: string, value: string): void;
}

/** 設定と進み具合を保持し、変更を保存する。 */
export class SaveStore {
  /** 現在のデータ。 */
  readonly data: SaveData;

  /**
   * @param storage 保存領域。使えないときは null
   */
  constructor(private readonly storage: StorageLike | null) {
    this.data = this.load();
  }

  /** 現在のデータを保存する。失敗しても何もしない。 */
  save(): void {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // 保存できない環境では、このページを開いている間だけ有効にする
    }
  }

  /**
   * ステージの結果を記録し、次のステージを遊べるようにする。
   * @param stage クリアしたステージ
   * @param score 得点
   * @param rank 評価
   * @returns 最高記録を更新したか
   */
  recordClear(stage: StageId, score: number, rank: Rank): boolean {
    const progress = this.data.progress;
    const previous = progress.best[stage];
    const improved = !previous || score > previous.score;
    const bestRank =
      previous && RANKS.indexOf(previous.rank) < RANKS.indexOf(rank) ? previous.rank : rank;
    progress.best[stage] = { score: improved ? score : previous.score, rank: bestRank };
    if (stage === 3) progress.completed = true;
    else progress.unlocked = Math.max(progress.unlocked, stage + 1) as StageId;
    this.save();
    return improved;
  }

  /**
   * 保存領域から読み込む。
   * @returns 読み込んだデータ。読めないときは初期状態
   */
  private load(): SaveData {
    try {
      const text = this.storage?.getItem(STORAGE_KEY);
      return sanitizeSave(text ? JSON.parse(text) : null);
    } catch {
      return createDefaultSave();
    }
  }
}

/**
 * ブラウザの保存領域を取り出す。
 * @returns 保存領域。使えないときは null
 */
export function browserStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
