/** パンのレベル。消した数だけ育ち、点が高くなって、スキルも強くなる。 */
import { MAX_LEVEL } from '../game/skills';

/** そのレベルから次へ上がるのに、消す数。 */
export function needAt(level: number): number {
  return 40 + (level - 1) * 30;
}

/** 育ち具合。 */
export interface Growth {
  readonly level: number;
  /** このレベルになってから消した数。 */
  readonly into: number;
  /** 次のレベルまでに要る数。いちばん上なら 0。 */
  readonly need: number;
}

/** これまでに消した数から、育ち具合を求める。 */
export function growthOf(exp: number): Growth {
  let level = 1;
  let into = exp;
  while (level < MAX_LEVEL && into >= needAt(level)) into -= needAt(level++);
  return level === MAX_LEVEL ? { level, into: 0, need: 0 } : { level, into, need: needAt(level) };
}
