/** 遊び心地を決める数値。長さはパンの大きさをもとにした単位、時間は秒、向きは上が正。 */

/** 物理計算の 1 コマの長さ。 */
export const STEP = 1 / 60;

/** 1 回の制限時間。 */
export const PLAY_TIME = 60;

/** ラストスパートに入る、残り時間。1 秒ごとの合図も、ここから始まる。 */
export const LAST_SPURT = 10;

/** パンが落ちてきて、「スタート！」になるまで。 */
export const READY_TIME = 1.7;

/** いつもかごに入っているパンの数。消えたぶんは、すぐ上から落ちてくる。 */
export const PIECES = 45;

/** 1 回に出てくるパンの種類。 */
export const KINDS = 5;

/** パンの半径。きれいに並びすぎないように、1 つずつ少しだけ変える。 */
export const RADIUS = { min: 0.575, max: 0.625, big: 1.02, bomb: 0.6 } as const;

/** 大きなパンは、何こぶんに数えるか。 */
export const BIG_WEIGHT = 3;

/** 落ちる速さの増え方。 */
export const GRAVITY = 40;

/**
 * 半径の和の何倍まで離れていても、つながるか。
 * 小さいと、つなげる所がなくて手が止まりやすい。`pnpm balance` で確かめて決めている。
 */
export const REACH = 1.55;

/** 消すのに必要な数。 */
export const MIN_CHAIN = 3;

/** ボムができる数。 */
export const BOMB_CHAIN = 6;

/** ボムで消える範囲。 */
export const BLAST_RADIUS = 1.95;

/** コンボが続く時間。 */
export const COMBO_TIME = 3.2;

/** フィーバー。 */
export const FEVER = {
  /** ゲージがたまるまでに消す数。 */
  need: 42,
  /** 続く時間。 */
  time: 8,
  /** 始まったときに増える時間。 */
  extra: 3,
  /** 得点が何倍になるか。 */
  rate: 3,
  /** 消さずにいると、ゲージが 1 秒に減る割合。 */
  leak: 0.018,
} as const;

/** スキルの絵が出て、時計が止まっている時間。 */
export const CUT_IN = 1.05;

/** つないだパンが、1 つずつ消える間隔。長くつないだときは、だんだん速くする。 */
export function popDelay(index: number): number {
  let delay = 0;
  for (let i = 0; i < index; i++) delay += 0.055 * Math.max(0.4, 1 - i * 0.05);
  return delay;
}

/** この時間だけ何もしなければ、つなげる所を教える。 */
export const HINT_AFTER = 4.5;

/** お客さん。 */
export const GUEST = {
  /** 始まってから、最初の人が来るまで。 */
  first: 4,
  /** 帰ってから、次の人が来るまで。お礼の場面が終わるくらい。 */
  rest: 2.6,
  /** 待ってくれる時間。 */
  patience: 18,
  /** 残り時間がこれより少なければ、新しい人は来ない。 */
  last: 8,
  /** 最初の人の注文の数。 */
  goal: 6,
  /** 注文の数の上限。 */
  most: 20,
} as const;

/** かごをゆする。渦を巻くように回して、よく混ぜる。 */
export const SHAKE = {
  /** 回している時間。 */
  time: 0.55,
  /** 回る速さ。 */
  speed: 17,
  /** 次にゆすれるまで。 */
  rest: 1.6,
} as const;
