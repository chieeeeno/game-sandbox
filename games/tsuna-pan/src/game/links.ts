/** つなげるかどうかの決まりと、つながる所の探し方。 */
import { distance } from '../core/math';
import { BIG_WEIGHT, REACH } from './balance';
import { at } from './board';
import type { Piece } from './board';

/** 大きなパンは、何こぶんにも数える。 */
export function weigh(pieces: readonly Piece[]): number {
  return pieces.reduce((sum, piece) => sum + (piece.big ? BIG_WEIGHT : 1), 0);
}

/** 2 つが、つなげるくらい近いか。 */
export function isNear(a: Piece, b: Piece, reach: number = REACH): boolean {
  return distance(at(a), at(b)) <= (a.r + b.r) * reach;
}

/** つなげる 2 つか。mix の間は、ちがうパンどうしでもつながる。 */
export function canLink(a: Piece, b: Piece, mix = false, reach: number = REACH): boolean {
  return a !== b && a.kind !== null && b.kind !== null && (mix || a.kind === b.kind) && isNear(a, b, reach);
}

/**
 * 今すぐつなげる、パンのかたまり。大きい順。
 * @param reach 小さくすると、少し動いても切れない、しっかり近いものだけになる
 */
export function clusters(pieces: readonly Piece[], mix = false, reach: number = REACH): Piece[][] {
  const left = new Set(pieces.filter((p) => p.kind !== null && p.state === 'free'));
  const found: Piece[][] = [];
  for (const start of left) {
    left.delete(start);
    const group = [start];
    for (let i = 0; i < group.length; i++) {
      for (const other of left) {
        if (!canLink(group[i]!, other, mix, reach)) continue;
        left.delete(other);
        group.push(other);
      }
    }
    found.push(group);
  }
  return found.sort((a, b) => weigh(b) - weigh(a));
}

/**
 * かたまりの中で、なるべく長い一筆書きを探す。
 * @param effort 探す手間の上限。大きいほど長い道が見つかりやすい
 */
export function longestPath(group: readonly Piece[], mix = false, effort = 1500, reach: number = REACH): Piece[] {
  const next = new Map(group.map((piece) => [piece, group.filter((other) => canLink(piece, other, mix, reach))]));
  let best: Piece[] = [];
  let tries = 0;
  const path: Piece[] = [];
  const visited = new Set<Piece>();
  const walk = (piece: Piece): void => {
    path.push(piece);
    visited.add(piece);
    if (weigh(path) > weigh(best)) best = [...path];
    // 行き先の少ない所から先に回ると、置き去りが出にくい
    const steps = next.get(piece)!.filter((p) => !visited.has(p)).sort((a, b) => next.get(a)!.length - next.get(b)!.length);
    for (const step of steps) {
      if (tries++ > effort || best.length === group.length) break;
      walk(step);
    }
    visited.delete(piece);
    path.pop();
  };
  // 端から始めた方が長くつながる
  for (const start of [...group].sort((a, b) => next.get(a)!.length - next.get(b)!.length)) {
    if (tries > effort || best.length === group.length) break;
    walk(start);
  }
  return best;
}
