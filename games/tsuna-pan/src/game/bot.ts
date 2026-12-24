/** 自動で遊ぶ人。遊び心地の調整と、最後まで遊べるかのテストに使う。 */
import { createRandom } from '../core/random';
import type { Random } from '../core/random';
import { STEP } from './balance';
import { at } from './board';
import type { Piece } from './board';
import { clusters, longestPath, weigh } from './links';
import { Session } from './session';
import type { SessionOptions } from './session';

/** 遊び方のくせ。 */
export interface BotStyle {
  /** 次につなぐ所を見つけるまでの秒数。 */
  readonly think: number;
  /** 1 つなぞるのにかかる秒数。 */
  readonly trace: number;
  /** 見つけられる長さの上限。小さな子は、長い道を見落とす。 */
  readonly sight: number;
  /** 大きなかたまりを選べる確率。 */
  readonly focus: number;
  /** お客さんのほしいパンを選ぶ確率。 */
  readonly kindness: number;
}

/** 初めての人と、慣れた人。 */
export const BOTS = {
  beginner: { think: 1.8, trace: 0.17, sight: 6, focus: 0.35, kindness: 0.4 },
  skilled: { think: 0.55, trace: 0.075, sight: 14, focus: 0.85, kindness: 0.65 },
} as const satisfies Record<string, BotStyle>;

/** 1 回遊び通す。 */
export function playThrough(options: SessionOptions, style: BotStyle, watch: (session: Session) => void = () => undefined): Session {
  const session = new Session(options);
  const random = createRandom((options.seed ?? 1) * 7919 + 13);
  let wait = 0;
  let path: Piece[] = [];
  let step = 0;
  for (let i = 0; i < 60 * 240 && session.phase !== 'over'; i++) {
    session.step();
    watch(session);
    if (!session.canTouch) {
      path = [];
      continue;
    }
    if ((wait -= STEP) > 0) continue;
    if (path.length > 0) {
      // なぞっている途中
      const next = path[step];
      if (next && next.state === 'free' && session.board.pieces.includes(next)) {
        if (step === 0) session.press(at(next));
        else session.move(at(next));
        step++;
        wait = style.trace;
      } else {
        session.release();
        path = [];
        wait = style.think * (0.7 + random() * 0.6);
      }
      continue;
    }
    if (session.isSkillReady && random() < 0.8) {
      session.useSkill();
      continue;
    }
    const bomb = session.board.pieces.find((p) => p.bomb && p.state === 'free');
    if (bomb && random() < 0.5) {
      session.press(at(bomb));
      session.release();
      wait = style.think * 0.5;
      continue;
    }
    path = choose(session, style, random);
    step = 0;
    if (path.length === 0) wait = 0.2;
  }
  return session;
}

function choose(session: Session, style: BotStyle, random: Random): Piece[] {
  const mix = session.mixLeft > 0;
  const groups = clusters(session.board.pieces, mix).filter((group) => weigh(group) >= 3);
  if (groups.length === 0) return [];
  const wish = groups.find((group) => group[0]!.kind === session.visit?.kind);
  const group = wish && random() < style.kindness ? wish : random() < style.focus ? groups[0]! : groups[Math.floor(random() * groups.length)]!;
  return longestPath(group, mix, 400).slice(0, style.sight);
}
