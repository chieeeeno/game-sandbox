/** スタンプカード。9 つの目標が 3×3 に並び、1 列そろうごとにコインがもらえる。全部そろうと、次のカードへ進む。 */
import type { BreadKind } from '../game/breads';
import { advance } from './orders';
import type { Goal, PlayResult } from './orders';

/** ます目に描く絵。 */
export type StampPicture = 'chain' | 'combo' | 'score' | 'skill' | 'fever' | 'bomb' | 'guest' | 'basket' | 'play' | 'coin' | BreadKind;

/** 目標 1 つ。 */
export interface Mission extends Goal {
  /** ます目に書く、短い言葉。 */
  readonly label: string;
  readonly picture: StampPicture;
}

/** カード 1 枚。目標は、左上から右下へ並ぶ。 */
export interface StampCard {
  readonly name: string;
  readonly missions: readonly Mission[];
  /** 1 列そろうごとにもらえるコイン。 */
  readonly line: number;
  /** 全部そろったときにもらえるコイン。 */
  readonly all: number;
}

/** 進み具合。 */
export interface StampState {
  /** 何枚目のカードか。0 から数える。 */
  readonly card: number;
  readonly progress: readonly number[];
}

/** 1 回遊んで、カードに起きたこと。 */
export interface StampNews {
  /** 新しく押されたます。 */
  readonly stamped: readonly number[];
  /** 新しくそろった列の数。 */
  readonly lines: number;
  /** 全部そろったか。 */
  readonly complete: boolean;
  /** もらえるコイン。 */
  readonly reward: number;
}

/** 縦・横・ななめの 8 列。 */
export const LINES: readonly (readonly [number, number, number])[] = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

/** 1 枚のますの数。 */
const CELLS = 9;

const total = ({ stats }: PlayResult): number => Object.values(stats.popped).reduce((a, b) => a + b, 0);
/** 40000 を「4まん」、120000 を「12まん」にする。 */
const man = (score: number): string => `${score / 10_000}まん`;

// 目標の作り方。once は 1 回でやりとげるもの、adds は何回かに分けて足していけるもの
const chain = (goal: number): Mission => ({ picture: 'chain', label: `${goal}つなぎ`, text: `いっぺんに ${goal}つ つなぐ`, goal, adds: false, read: ({ stats }) => stats.chain });
const combo = (goal: number): Mission => ({ picture: 'combo', label: `${goal}コンボ`, text: `コンボを ${goal}まで つづける`, goal, adds: false, read: ({ stats }) => stats.combo });
const score = (goal: number): Mission => ({ picture: 'score', label: `${man(goal)}てん`, text: `1かいで ${man(goal)}てん とる`, goal, adds: false, read: (result) => result.score });
const scoreWith = (kind: BreadKind, name: string, goal: number): Mission => ({ picture: kind, label: `${man(goal)}てん`, text: `${name}と いっしょに ${man(goal)}てん とる`, goal, adds: false, read: (result) => (result.lead === kind ? result.score : 0) });
const skill = (goal: number): Mission => ({ picture: 'skill', label: `${goal}かい`, text: `スキルを ${goal}かい つかう`, goal, adds: true, read: ({ stats }) => stats.skills });
const skillOnce = (goal: number): Mission => ({ ...skill(goal), label: `1かいで ${goal}`, text: `1かいで スキルを ${goal}かい つかう`, adds: false });
const fever = (goal: number): Mission => ({ picture: 'fever', label: `${goal}かい`, text: `フィーバーを ${goal}かい だす`, goal, adds: true, read: ({ stats }) => stats.fevers });
const feverOnce = (goal: number): Mission => ({ ...fever(goal), label: `1かいで ${goal}`, text: `1かいで フィーバーを ${goal}かい だす`, adds: false });
const bomb = (goal: number): Mission => ({ picture: 'bomb', label: `${goal}こ`, text: `ボムを ${goal}こ はじけさせる`, goal, adds: true, read: ({ stats }) => stats.bombs });
const bombOnce = (goal: number): Mission => ({ ...bomb(goal), label: `1かいで ${goal}`, text: `1かいで ボムを ${goal}こ はじけさせる`, adds: false });
const guest = (goal: number): Mission => ({ picture: 'guest', label: `${goal}にん`, text: `おきゃくさん ${goal}にんに よろこんで もらう`, goal, adds: true, read: ({ stats }) => stats.guests });
const guestOnce = (goal: number): Mission => ({ ...guest(goal), label: `1かいで ${goal}`, text: `1かいで おきゃくさん ${goal}にんに よろこんで もらう`, adds: false });
const pops = (goal: number): Mission => ({ picture: 'basket', label: `${goal}こ`, text: `パンを ぜんぶで ${goal}こ けす`, goal, adds: true, read: total });
const popsOf = (kind: BreadKind, name: string, goal: number): Mission => ({ picture: kind, label: `${goal}こ`, text: `${name}を ${goal}こ けす`, goal, adds: true, read: ({ stats }) => stats.popped[kind] ?? 0 });
const plays = (goal: number): Mission => ({ picture: 'play', label: `${goal}かい`, text: `${goal}かい あそぶ`, goal, adds: true, read: () => 1 });
const coins = (goal: number): Mission => ({ picture: 'coin', label: `${goal}まい`, text: `1かいで コインを ${goal}まい あつめる`, goal, adds: false, read: (result) => result.coins });

/** すべてのカード。使うパンは、初めから持っている 5 種類だけにする。 */
export const CARDS: readonly StampCard[] = [
  { name: 'はじめての カード', line: 40, all: 300, missions: [chain(5), combo(10), score(40_000), skill(3), plays(5), fever(2), bomb(5), guest(5), pops(400)] },
  { name: 'なかよし カード', line: 50, all: 400, missions: [popsOf('tsuna', 'ツナ', 120), scoreWith('moka', 'モカ', 60_000), chain(7), popsOf('piyo', 'ピヨ', 120), guestOnce(3), scoreWith('kame', 'カメロン', 60_000), combo(20), popsOf('miru', 'ミル', 120), coins(100)] },
  { name: 'いちにんまえ カード', line: 60, all: 500, missions: [score(120_000), feverOnce(3), chain(8), skillOnce(4), guest(15), bombOnce(8), combo(30), pops(2000), scoreWith('miru', 'ミル', 100_000)] },
  { name: 'めいじん カード', line: 80, all: 700, missions: [score(200_000), chain(9), fever(20), guestOnce(5), combo(45), bomb(60), skill(40), scoreWith('piyo', 'ピヨ', 180_000), coins(200)] },
  { name: 'でんせつの カード', line: 100, all: 1000, missions: [score(350_000), chain(11), feverOnce(4), bombOnce(15), guest(60), combo(70), pops(8000), guestOnce(7), plays(40)] },
];

/** 最初の状態。 */
export const FIRST_STAMPS: StampState = { card: 0, progress: Array.from({ length: CELLS }, () => 0) };

/** 押されているますか。 */
export function isStamped(state: StampState, cell: number): boolean {
  return state.progress[cell]! >= CARDS[state.card]!.missions[cell]!.goal;
}

/** そろっている列。 */
export function doneLines(state: StampState): readonly (readonly [number, number, number])[] {
  return LINES.filter((line) => line.every((cell) => isStamped(state, cell)));
}

/** 全部押されているか。 */
export function isComplete(state: StampState): boolean {
  return state.progress.every((_, cell) => isStamped(state, cell));
}

/** 次のカードへ進む。まだ途中のときや、最後のカードなら、そのまま。 */
export function turnCard(state: StampState): StampState {
  return isComplete(state) && state.card + 1 < CARDS.length ? { card: state.card + 1, progress: FIRST_STAMPS.progress } : state;
}

/** 1 回遊んだ結果を、カードに記録する。前のカードが終わっていれば、次のカードに押していく。 */
export function stampCard(before: StampState, result: PlayResult): { readonly state: StampState; readonly news: StampNews } {
  const current = turnCard(before);
  const { missions, line, all } = CARDS[current.card]!;
  const state: StampState = { card: current.card, progress: missions.map((mission, i) => advance(mission, current.progress[i]!, result)) };
  const stamped = missions.map((_, i) => i).filter((i) => isStamped(state, i) && !isStamped(current, i));
  const lines = doneLines(state).length - doneLines(current).length;
  const complete = isComplete(state) && !isComplete(current);
  return { state, news: { stamped, lines, complete, reward: lines * line + (complete ? all : 0) } };
}
