/**
 * 設定と進み具合の保存。
 *
 * ブラウザの設定によっては保存領域が使えないことがあるので、
 * 読み書きに失敗しても遊べるようにする。壊れたデータは既定値に戻す。
 */
import { BREAD_KINDS, BREADS, STARTERS } from '../game/breads';
import type { BreadKind } from '../game/breads';
import { growthOf } from '../meta/levels';
import { advance, ordersOf } from '../meta/orders';
import type { Order, PlayResult } from '../meta/orders';
import { rankOf, rankReward } from '../meta/ranks';
import { CARDS, FIRST_STAMPS, stampCard, turnCard } from '../meta/stamps';
import type { StampNews, StampState } from '../meta/stamps';
import { canUse, THEMES, themeOn } from '../meta/themes';
import type { ThemeChoice, ThemeId } from '../meta/themes';
import type { DateKey } from './calendar';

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
  /** 遊び方を覚えたか。 */
  taught: boolean;
  coins: number;
  /** 自分のパン。 */
  lead: BreadKind;
  /** 持っているパンと、これまでに消した数。 */
  breads: Partial<Record<BreadKind, number>>;
  /** 最高記録。 */
  best: { score: number; chain: number; combo: number };
  /** 遊んだ回数。 */
  plays: number;
  /** これまでに喜んでもらった、お客さんの数。 */
  guests: number;
  /** きょうの注文の進み具合。 */
  orders: { date: DateKey; progress: number[] };
  /** スタンプカードの進み具合。 */
  stamps: StampState;
  /** おみせの模様の選び方。 */
  theme: ThemeChoice;
  /** 買った模様。 */
  themes: ThemeId[];
}

/** 入り切りできる設定。 */
export type ToggleKey = 'music' | 'sound' | 'vibration';

/** 保存先の名前。 */
export const STORAGE_KEY = 'tsuna-pan/save-v1';

/** 読み書きに必要な最小限の保存領域。 */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

/** レベルが上がったパン。 */
export interface LevelUp {
  readonly kind: BreadKind;
  readonly level: number;
}

/** 1 回遊んだあとに変わったこと。 */
export interface Summary {
  /** 最高得点を更新したか。 */
  readonly isBest: boolean;
  readonly levelUps: readonly LevelUp[];
  /** ランクが上がったときの、もらえるコイン。上がらなければ null。 */
  readonly rankUp: number | null;
  /** 今回こなした注文。 */
  readonly orders: readonly Order[];
  /** スタンプカードに起きたこと。 */
  readonly stamps: StampNews;
  /** 注文・ランクアップ・スタンプでもらった、コインの合計。 */
  readonly reward: number;
}

const count = (raw: unknown): number => (typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0);
const isKind = (raw: unknown): raw is BreadKind => typeof raw === 'string' && Object.hasOwn(BREADS, raw);
const isTheme = (raw: unknown): raw is ThemeId => typeof raw === 'string' && Object.hasOwn(THEMES, raw);
const record = (raw: unknown): Record<string, unknown> => (typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {});

/** 読み込んだ内容を検査し、おかしな部分を既定値に置き換える。 */
export function sanitizeSave(raw: unknown): SaveData {
  const source = record(raw);
  const breads: SaveData['breads'] = Object.fromEntries(STARTERS.map((kind) => [kind, 0]));
  for (const [kind, exp] of Object.entries(record(source.breads))) if (isKind(kind)) breads[kind] = count(exp);
  const best = record(source.best);
  const orders = record(source.orders);
  const stamps = record(source.stamps);
  return {
    music: source.music !== false,
    sound: source.sound !== false,
    vibration: source.vibration !== false,
    fullscreen: source.fullscreen === true,
    taught: source.taught === true,
    coins: count(source.coins),
    lead: isKind(source.lead) && breads[source.lead] !== undefined ? source.lead : 'tsuna',
    breads,
    best: { score: count(best.score), chain: count(best.chain), combo: count(best.combo) },
    plays: count(source.plays),
    guests: count(source.guests),
    orders: {
      date: typeof orders.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(orders.date) ? orders.date : '',
      progress: [0, 1, 2].map((i) => count(Array.isArray(orders.progress) ? orders.progress[i] : 0)),
    },
    stamps: {
      card: Math.min(CARDS.length - 1, count(stamps.card)),
      progress: FIRST_STAMPS.progress.map((_, i) => count(Array.isArray(stamps.progress) ? stamps.progress[i] : 0)),
    },
    theme: isTheme(source.theme) ? source.theme : 'auto',
    themes: Array.isArray(source.themes) ? [...new Set(source.themes.filter(isTheme))] : [],
  };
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

  /** 遊び方を覚えた。 */
  markTaught(): void {
    if (this.data.taught) return;
    this.data.taught = true;
    this.save();
  }

  /** 持っているパン。図鑑の順に並べる。 */
  get owned(): readonly BreadKind[] {
    return BREAD_KINDS.filter((kind) => this.data.breads[kind] !== undefined);
  }

  owns(kind: BreadKind): boolean {
    return this.data.breads[kind] !== undefined;
  }

  /** パンのレベル。持っていないパンは 1。 */
  levelOf(kind: BreadKind): number {
    return growthOf(this.data.breads[kind] ?? 0).level;
  }

  /** コインで買えるパンがあるか。 */
  get canBuy(): boolean {
    return BREAD_KINDS.some((kind) => !this.owns(kind) && BREADS[kind].price <= this.data.coins);
  }

  /** レシピを買う。 */
  buy(kind: BreadKind): boolean {
    if (this.owns(kind) || !this.spend(BREADS[kind].price)) return false;
    this.data.breads[kind] = 0;
    this.data.lead = kind;
    this.save();
    return true;
  }

  /** 自分のパンを選ぶ。 */
  choose(kind: BreadKind): void {
    if (!this.owns(kind) || this.data.lead === kind) return;
    this.data.lead = kind;
    this.save();
  }

  /** 今日のお店の模様。 */
  themeOn(date: DateKey): ThemeId {
    return themeOn(this.data.theme, this.data.themes, date);
  }

  /** 今日、その模様を使えるか。 */
  canUseTheme(id: ThemeId, date: DateKey): boolean {
    return canUse(id, this.data.themes, date);
  }

  /** 模様を選ぶ。使えないものは選べない。 */
  decorate(choice: ThemeChoice, date: DateKey): boolean {
    if (choice !== 'auto' && !this.canUseTheme(choice, date)) return false;
    this.data.theme = choice;
    this.save();
    return true;
  }

  /** 模様を買う。買ったら、すぐにその模様にする。 */
  buyTheme(id: ThemeId): boolean {
    if (THEMES[id].price === 0 || this.data.themes.includes(id) || !this.spend(THEMES[id].price)) return false;
    this.data.themes.push(id);
    this.data.theme = id;
    this.save();
    return true;
  }

  /** コインを使う。足りなければ何もしない。 */
  spend(coins: number): boolean {
    if (coins > this.data.coins) return false;
    this.data.coins -= coins;
    this.save();
    return true;
  }

  /** 今日の注文と、その進み具合。 */
  ordersOn(date: DateKey): readonly { readonly order: Order; readonly progress: number }[] {
    const progress = this.data.orders.date === date ? this.data.orders.progress : [0, 0, 0];
    return ordersOf(date, STARTERS).map((order, i) => ({ order, progress: Math.min(order.goal, progress[i] ?? 0) }));
  }

  /** 全部そろったスタンプカードを、次の 1 枚に替える。 */
  turnCard(): void {
    const next = turnCard(this.data.stamps);
    if (next === this.data.stamps) return;
    this.data.stamps = next;
    this.save();
  }

  /** 1 回遊んだ結果を記録する。 */
  finish(result: PlayResult, date: DateKey): Summary {
    const { data } = this;
    const { score, stats, coins } = result;
    const isBest = score > data.best.score;
    const rankUp = rankOf(Math.max(score, data.best.score)) > rankOf(data.best.score) ? rankReward(data.best.score, score) : null;
    data.best = { score: Math.max(data.best.score, score), chain: Math.max(data.best.chain, stats.chain), combo: Math.max(data.best.combo, stats.combo) };
    data.plays++;
    data.guests += stats.guests;

    const levelUps: LevelUp[] = [];
    for (const kind of this.owned) {
      const before = this.levelOf(kind);
      data.breads[kind] = data.breads[kind]! + (stats.popped[kind] ?? 0);
      const level = this.levelOf(kind);
      if (level > before) levelUps.push({ kind, level });
    }

    const today = this.ordersOn(date);
    const progress = today.map(({ order, progress: before }) => advance(order, before, result));
    const orders = today.filter(({ order, progress: before }, i) => before < order.goal && progress[i]! >= order.goal).map(({ order }) => order);
    const { state, news: stamps } = stampCard(data.stamps, result);
    data.stamps = state;
    const reward = (rankUp ?? 0) + stamps.reward + orders.reduce((sum, order) => sum + order.reward, 0);
    data.orders = { date, progress };
    data.coins += coins + reward;
    this.save();
    return { isBest, levelUps, rankUp, orders, stamps, reward };
  }

  /** 進み具合を、最初の状態に戻す。音などの設定は残す。 */
  reset(): void {
    const { music, sound, vibration, fullscreen } = this.data;
    Object.assign(this.data, sanitizeSave(null), { music, sound, vibration, fullscreen });
    this.save();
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
