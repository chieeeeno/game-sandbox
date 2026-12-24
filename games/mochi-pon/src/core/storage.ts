/**
 * 設定と進み具合の保存。
 *
 * ブラウザの設定によっては保存領域が使えないことがあるので、
 * 読み書きに失敗しても遊べるようにする。壊れたデータは既定値に戻す。
 */
import { MOCHI } from '../game/mochi';
import type { MochiKind } from '../game/mochi';
import type { StageResult } from '../game/scoring';
import { STAGES } from '../game/stages/index';
import type { StageId } from '../game/stages/types';
import { findOutfit, isOwned, OUTFITS } from '../rewards/outfits';
import type { OutfitId, Progress } from '../rewards/outfits';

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
  /** 全画面で遊んでいたか。次に遊ぶときも全画面にする。 */
  fullscreen: boolean;
  /** 始まりのお話を見たか。 */
  storySeen: boolean;
  /** クリアしていないステージも選べるようにするか。 */
  openAll: boolean;
  /** クリアしたステージの最高記録。 */
  best: Partial<Record<StageId, StageRecord>>;
  /** いちばん長く続いた「れんさ」。 */
  chain: number;
  /** 「きょうの おだい」をクリアした日。'2026-01-31' の形で、古い順に並べる。 */
  stamps: string[];
  /** もちうさごとの、今のおめかし。 */
  outfits: Partial<Record<MochiKind, OutfitId>>;
  /** もらったことを画面で見たおめかし。ここにないものには「あたらしい」の印を出す。 */
  outfitsSeen: OutfitId[];
}

/** 入り切りできる設定。 */
export type ToggleKey = 'music' | 'sound' | 'vibration' | 'openAll';

/** 保存先の名前。 */
export const STORAGE_KEY = 'mochi-pon/save-v1';

/** 読み書きに必要な最小限の保存領域。 */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

/** 0 以上の整数だけを受け入れる。 */
function count(raw: unknown): number {
  return typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
}

function isDate(raw: unknown): raw is string {
  return typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw);
}

/** 読み込んだ内容を検査し、おかしな部分を既定値に置き換える。 */
export function sanitizeSave(raw: unknown): SaveData {
  const save: SaveData = { music: true, sound: true, vibration: true, fullscreen: false, storySeen: false, openAll: false, best: {}, chain: 0, stamps: [], outfits: {}, outfitsSeen: [] };
  if (typeof raw !== 'object' || raw === null) return save;
  const source = raw as Partial<Record<keyof SaveData, unknown>>;
  save.music = source.music !== false;
  save.sound = source.sound !== false;
  save.vibration = source.vibration !== false;
  save.fullscreen = source.fullscreen === true;
  save.storySeen = source.storySeen === true;
  save.openAll = source.openAll === true;
  save.chain = count(source.chain);
  if (Array.isArray(source.outfitsSeen)) save.outfitsSeen = OUTFITS.map((outfit) => outfit.id).filter((id) => (source.outfitsSeen as unknown[]).includes(id));
  if (Array.isArray(source.stamps)) save.stamps = [...new Set(source.stamps.filter(isDate))].sort();
  if (typeof source.outfits === 'object' && source.outfits !== null) {
    for (const kind of Object.keys(MOCHI) as MochiKind[]) {
      const outfit = findOutfit((source.outfits as Record<string, unknown>)[kind]);
      if (outfit) save.outfits[kind] = outfit.id;
    }
  }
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
  /** 保存するたびに呼ぶ。 */
  onSave: (() => void) | null = null;

  /** @param storage 保存領域。使えないときは null */
  constructor(private readonly storage: StorageLike | null) {
    this.data = this.load();
  }

  /** 設定の入り切りを替え、新しい状態を返す。 */
  toggle(key: ToggleKey): boolean {
    this.data[key] = !this.data[key];
    this.save();
    return this.data[key];
  }

  /** 全画面で遊んでいるかを覚える。 */
  setFullscreen(on: boolean): void {
    if (this.data.fullscreen === on) return;
    this.data.fullscreen = on;
    this.save();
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

  /** 続いた「れんさ」の記録。これまでより長ければ残す。 */
  recordChain(chain: number): void {
    if (chain <= this.data.chain) return;
    this.data.chain = chain;
    this.save();
  }

  /**
   * 「きょうの おだい」のスタンプを押す。同じ日に何回クリアしても 1 つだけ。
   * @returns 新しく押したか
   */
  stamp(date: string): boolean {
    if (this.data.stamps.includes(date)) return false;
    this.data.stamps = [...this.data.stamps, date].sort();
    this.save();
    return true;
  }

  /** これまでの成果。 */
  get progress(): Progress {
    return { stars: this.totalStars, chain: this.data.chain, stamps: this.data.stamps.length };
  }

  /** 今のおめかし。何もしていなければ null。 */
  outfitOf(kind: MochiKind): OutfitId | null {
    const outfit = findOutfit(this.data.outfits[kind]);
    return outfit && isOwned(outfit, this.progress) ? outfit.id : null;
  }

  /** おめかしを替える。null で、もとの姿に戻す。まだもらっていないものは着られない。 */
  dress(kind: MochiKind, id: OutfitId | null): void {
    if (id === null) delete this.data.outfits[kind];
    else if (OUTFITS.some((outfit) => outfit.id === id && isOwned(outfit, this.progress))) this.data.outfits[kind] = id;
    this.save();
  }

  /** もらったけれど、まだ画面で見ていないおめかし。 */
  get newOutfits(): OutfitId[] {
    const { progress } = this;
    return OUTFITS.filter((outfit) => isOwned(outfit, progress) && !this.data.outfitsSeen.includes(outfit.id)).map((outfit) => outfit.id);
  }

  /** おめかしの画面を見た。 */
  markOutfitsSeen(): void {
    const fresh = this.newOutfits;
    if (fresh.length === 0) return;
    this.data.outfitsSeen = [...this.data.outfitsSeen, ...fresh];
    this.save();
  }

  /** 進み具合とおめかしを、最初の状態に戻す。音などの設定は残す。 */
  reset(): void {
    const { music, sound, vibration, fullscreen } = this.data;
    Object.assign(this.data, sanitizeSave(null), { music, sound, vibration, fullscreen });
    this.save();
  }

  /** 遊べるステージか。最初のステージか、1 つ前をクリアしていれば遊べる。 */
  isUnlocked(id: StageId): boolean {
    if (this.data.openAll) return true;
    return this.isReached(id);
  }

  /** 順番に進んで、もうたどり着いたステージか。図鑑は、これで登場人物を明かす。 */
  isReached(id: StageId): boolean {
    const index = STAGES.findIndex((s) => s.id === id);
    const previous = STAGES[index - 1];
    return index === 0 || (previous !== undefined && this.data.best[previous.id] !== undefined) || this.data.best[id] !== undefined;
  }

  /** もう会ったもちうさ。たどり着いたステージの顔ぶれで決まる。 */
  get metMochi(): Set<MochiKind> {
    return new Set(STAGES.filter((stage) => this.isReached(stage.id)).flatMap((stage) => stage.mochi));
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
      this.onSave?.();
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
