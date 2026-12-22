/** 画面表示に必要な値。ゲームの側が書き込み、表示の側が読み取る。 */
import type { StageEvent } from './director';
import type { RadioLine } from './radio';

/** 操作の説明の種類。 */
export type HintId = Extract<StageEvent, { type: 'hint' }>['hint'];

/** 画面中央に大きく出す知らせ。 */
export interface Banner {
  /** 種類。 */
  readonly kind: 'mission' | 'warning' | 'clear';
  /** 大きな文字。 */
  readonly title: string;
  /** 小さな文字。 */
  readonly sub: string;
}

/** 画面の端に短く出す知らせ。 */
export interface Toast {
  /** 番号。新しい知らせかどうかを見分ける。 */
  readonly id: number;
  /** 内容。 */
  readonly text: string;
  /** 色の種類。 */
  readonly tone: 'good' | 'alert';
}

/** 倒した敵の近くに浮かぶ得点。 */
export interface ScorePopup {
  /** 番号。新しい表示かどうかを見分ける。 */
  readonly id: number;
  /** 画面上の横位置（-1〜1）。 */
  readonly x: number;
  /** 画面上の縦位置（-1〜1、上が正）。 */
  readonly y: number;
  /** 入った点。 */
  readonly points: number;
}

/** 画面表示に必要な値。 */
export interface HudModel {
  /** 計器を表示するか。演出の間は隠す。 */
  visible: boolean;
  /** 耐久力の割合。 */
  hp: number;
  /** 加速の残量。 */
  energy: number;
  /** 加速の残量を使い切った状態か。 */
  overheated: boolean;
  /** 撃てるミサイルの数。 */
  missiles: number;
  /** 持てるミサイルの数。 */
  missileCapacity: number;
  /** 次の 1 発が補充される度合い（0〜1）。 */
  reload: number;
  /** 捉えている数。 */
  locks: number;
  /** 機銃の段階。 */
  gunLevel: number;
  /** 得点。 */
  score: number;
  /** 連続撃墜の数。 */
  chain: number;
  /** 連続撃墜の残り時間の割合。 */
  chainRatio: number;
  /** 連続撃墜による倍率。 */
  multiplier: number;
  /** 道中の進み具合（0〜1）。ボス戦では null。 */
  progress: number | null;
  /** ボスの名前と残りの耐久力。ボス戦でなければ null。 */
  boss: { readonly name: string; readonly title: string; ratio: number } | null;
  /** 表示中の無線。 */
  radio: { readonly line: RadioLine; age: number } | null;
  /** 表示中の操作の説明。 */
  hint: HintId | null;
  /** 表示中の大きな知らせ。 */
  banner: Banner | null;
  /** 直近の短い知らせ。 */
  toast: Toast | null;
  /** 直近に入った得点。 */
  popup: ScorePopup | null;
  /** 戦域の外へ出て、自動で戻っている最中か。 */
  returning: boolean;
  /** 脱出までの残り時間（秒）。脱出中でなければ null。 */
  countdown: number | null;
}

/**
 * 初期状態の値を作る。
 * @returns 値の一式
 */
export function createHudModel(): HudModel {
  return {
    visible: false,
    hp: 1,
    energy: 1,
    overheated: false,
    missiles: 0,
    missileCapacity: 0,
    reload: 0,
    locks: 0,
    gunLevel: 1,
    score: 0,
    chain: 0,
    chainRatio: 0,
    multiplier: 1,
    progress: 0,
    boss: null,
    radio: null,
    hint: null,
    banner: null,
    toast: null,
    popup: null,
    returning: false,
    countdown: null,
  };
}
