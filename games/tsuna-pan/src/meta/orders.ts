/** きょうの ちゅうもん。毎日 3 つずつ変わり、こなすとコインがもらえる。 */
import { dayNumber } from '../core/calendar';
import type { DateKey } from '../core/calendar';
import { createRandom, pick } from '../core/random';
import type { Random } from '../core/random';
import { BREADS } from '../game/breads';
import type { BreadKind } from '../game/breads';
import type { Stats } from '../game/session';

/** 1 回遊んだ結果。 */
export interface PlayResult {
  /** 自分のパン。 */
  readonly lead: BreadKind;
  readonly score: number;
  /** 遊んでいる間に集めたコイン。 */
  readonly coins: number;
  readonly stats: Stats;
}

/** 目標 1 つ。 */
export interface Goal {
  readonly text: string;
  readonly goal: number;
  /** true なら、何回かに分けて足していける。false なら、1 回でやりとげる。 */
  readonly adds: boolean;
  /** 1 回の結果から、どれだけ進んだかを読む。 */
  readonly read: (result: PlayResult) => number;
}

/** 注文 1 つ。 */
export interface Order extends Goal {
  /** もらえるコイン。 */
  readonly reward: number;
}

const total = (stats: Stats): number => Object.values(stats.popped).reduce((a, b) => a + b, 0);

/** 注文の種類。level は 0〜2 で、大きいほどむずかしい。 */
const TEMPLATES: readonly ((level: number, random: Random, owned: readonly BreadKind[]) => Order)[] = [
  (level) => {
    const goal = [6, 7, 8][level]!;
    return { text: `いっぺんに ${goal}つ つなぐ`, goal, reward: 0, adds: false, read: ({ stats }) => stats.chain };
  },
  (level) => {
    const goal = [15, 22, 30][level]!;
    return { text: `コンボを ${goal}まで つづける`, goal, reward: 0, adds: false, read: ({ stats }) => stats.combo };
  },
  (level) => {
    const goal = [60000, 100000, 150000][level]!;
    return { text: `1かいで ${goal.toLocaleString('en-US')}てん とる`, goal, reward: 0, adds: false, read: ({ score }) => score };
  },
  (level) => {
    const goal = [3, 5, 7][level]!;
    return { text: `スキルを ${goal}かい つかう`, goal, reward: 0, adds: true, read: ({ stats }) => stats.skills };
  },
  (level) => {
    const goal = [3, 5, 7][level]!;
    return { text: `フィーバーを ${goal}かい だす`, goal, reward: 0, adds: true, read: ({ stats }) => stats.fevers };
  },
  (level) => {
    const goal = [2, 4, 7][level]!;
    return { text: `ボムを ${goal}こ はじけさせる`, goal, reward: 0, adds: true, read: ({ stats }) => stats.bombs };
  },
  (level, random, owned) => {
    const goal = [50, 80, 120][level]!;
    const kind = pick(random, owned);
    return { text: `${BREADS[kind].name}を ${goal}こ けす`, goal, reward: 0, adds: true, read: ({ stats }) => stats.popped[kind] ?? 0 };
  },
  (level) => {
    const goal = [300, 450, 650][level]!;
    return { text: `パンを ぜんぶで ${goal}こ けす`, goal, reward: 0, adds: true, read: ({ stats }) => total(stats) };
  },
  (level) => {
    const goal = [2, 3, 4][level]!;
    return { text: `${goal}かい あそぶ`, goal, reward: 0, adds: true, read: () => 1 };
  },
];

/** むずかしさごとの、もらえるコイン。 */
const REWARDS = [60, 90, 130] as const;

/**
 * その日の注文。同じ日なら、いつ見ても同じになる。
 * @param owned 初めから持っているパン。持っていないパンの注文は出さない
 */
export function ordersOf(date: DateKey, owned: readonly BreadKind[]): readonly Order[] {
  const random = createRandom(dayNumber(date) * 2654435 + 97);
  const left = [...TEMPLATES];
  return REWARDS.map((reward, level) => {
    const template = left.splice(Math.floor(random() * left.length), 1)[0]!;
    return { ...template(level, random, owned), reward };
  });
}

/** 1 回遊んだあとの、目標の進み具合。 */
export function advance({ goal, adds, read }: Goal, before: number, result: PlayResult): number {
  const step = read(result);
  return Math.min(goal, adds ? before + step : Math.max(before, step));
}
