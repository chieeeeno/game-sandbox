/** 必殺スキルで、何が起きるかを決める。盤面を見て計画を立てるだけで、実際に動かすのは session。 */
import { distance } from '../core/math';
import type { Vec } from '../core/math';
import { pick } from '../core/random';
import type { Random } from '../core/random';
import { at } from './board';
import type { Board, Piece } from './board';
import type { BreadKind, SkillId } from './breads';

/** パンのレベルの上限。 */
export const MAX_LEVEL = 10;

/** スキルの計画。delay は、絵が消えてからの秒数。 */
export interface SkillPlan {
  /** 消すパン。 */
  readonly pops: readonly { readonly piece: Piece; readonly delay: number }[];
  /** 自分のパンに変えるパン。 */
  readonly converts: readonly { readonly piece: Piece; readonly delay: number }[];
  /** ボムに変えるパン。 */
  readonly bombs: readonly { readonly piece: Piece; readonly delay: number }[];
  /** 時間を止める秒数。 */
  readonly freeze: number;
  /** ちがうパンともつながる秒数。 */
  readonly mix: number;
  /** 大きくするパン。 */
  readonly grows: readonly { readonly piece: Piece; readonly delay: number }[];
  /** 演出が通る道。 */
  readonly path: readonly Vec[];
}

const NOTHING: SkillPlan = { pops: [], converts: [], bombs: [], freeze: 0, mix: 0, grows: [], path: [] };

/** 消すスキルで消える数。かごの形が違っても、同じだけ消える。 */
export function popCount(id: SkillId, level: number): number {
  return (id === 'bite' ? 15 : id === 'zigzag' ? 12 : 10) + level;
}

/** スキルの強さを、短い言葉で表す。準備の画面で見せる。 */
export function describe(id: SkillId, level: number): string {
  switch (id) {
    case 'eggs':
      return `ボム ${bombCount(level)}こ`;
    case 'freeze':
      return `${freezeSeconds(level).toFixed(1)}びょう とまる`;
    case 'convert':
      return `${convertCount(level)}こ かわる`;
    case 'mix':
      return `${mixSeconds(level).toFixed(1)}びょう つづく`;
    case 'giant':
      return `${giantCount(level)}こ おおきくなる`;
    case 'roar':
      return `てんすう ${(1 + level * 0.1).toFixed(1)}ばい`;
    default:
      return `${popCount(id, level)}こ きえる`;
  }
}

const bombCount = (level: number): number => 2 + Math.floor((level + 1) / 3);
const freezeSeconds = (level: number): number => 3.2 + level * 0.3;
const convertCount = (level: number): number => 4 + Math.ceil(level * 0.6);
const mixSeconds = (level: number): number => 2.4 + level * 0.25;
const giantCount = (level: number): number => 1 + Math.ceil(level / 3);

/** 点から線分までの距離。 */
function fromSegment(p: Vec, a: Vec, b: Vec): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

/** 線の近くにあるパンを、count こ選ぶ。線の始まりに近いものから順に消える。 */
function alongPath(pieces: readonly Piece[], path: readonly Vec[], count: number, seconds: number): SkillPlan['pops'] {
  const near = pieces.map((piece) => {
    const p = at(piece);
    let gap = Infinity;
    let progress = 0;
    for (let i = 0; i + 1 < path.length; i++) {
      const d = fromSegment(p, path[i]!, path[i + 1]!);
      if (d < gap) [gap, progress] = [d, i + Math.min(1, distance(p, path[i]!) / (distance(path[i]!, path[i + 1]!) || 1))];
    }
    return { piece, gap, progress: progress / (path.length - 1) };
  });
  return near.sort((a, b) => a.gap - b.gap).slice(0, count).map(({ piece, progress }) => ({ piece, delay: progress * seconds })).sort((a, b) => a.delay - b.delay);
}

/**
 * スキルの計画を立てる。
 * @param lead 自分のパン
 */
export function planSkill(id: SkillId, level: number, board: Board, lead: BreadKind, random: Random): SkillPlan {
  const { width, height } = board.shape;
  const free = board.pieces.filter((p) => p.state !== 'leaving' && p.kind !== null);
  const others = free.filter((p) => p.kind !== lead);
  const count = popCount(id, level);
  switch (id) {
    case 'punch': {
      const center = { x: 0, y: height * 0.46 };
      const near = free.map((piece) => ({ piece, far: distance(at(piece), center) })).sort((a, b) => a.far - b.far).slice(0, count);
      return { ...NOTHING, pops: near.map(({ piece, far }) => ({ piece, delay: far * 0.05 })), path: [center] };
    }
    case 'river': {
      const y = height * 0.4;
      const path = [{ x: -width / 2, y }, { x: width / 2, y }];
      return { ...NOTHING, pops: alongPath(free, path, count, 0.55), path };
    }
    case 'slide': {
      const path = [{ x: -width / 2, y: height * 0.92 }, { x: width / 2, y: height * 0.08 }];
      return { ...NOTHING, pops: alongPath(free, path, count, 0.5), path };
    }
    case 'zigzag': {
      const path = [0, 1, 2, 3, 4, 5].map((i) => ({ x: (i / 5 - 0.5) * width * 0.92, y: height * (i % 2 === 0 ? 0.74 : 0.18) }));
      return { ...NOTHING, pops: alongPath(free, path, count, 0.8), path };
    }
    case 'bite': {
      const low = [...free].sort((a, b) => at(a).y - at(b).y).slice(0, count);
      return { ...NOTHING, pops: low.map((piece) => ({ piece, delay: 0.16 + Math.abs(at(piece).x) * 0.02 })), path: [{ x: 0, y: height * 0.12 }] };
    }
    case 'hops': {
      // 1 回はねるごとに、着地した所の 2 こが消える
      const left = [...free];
      const pops: { piece: Piece; delay: number }[] = [];
      const path: Vec[] = [];
      for (let hop = 0; pops.length < count && left.length > 0; hop++) {
        const first = pick(random, left);
        const spot = at(first);
        path.push(spot);
        for (const piece of left.sort((a, b) => distance(at(a), spot) - distance(at(b), spot)).splice(0, Math.min(2, count - pops.length))) pops.push({ piece, delay: hop * 0.13 });
      }
      return { ...NOTHING, pops, path };
    }
    case 'roar': {
      const byKind = new Map<BreadKind, Piece[]>();
      for (const piece of others) byKind.set(piece.kind!, [...(byKind.get(piece.kind!) ?? []), piece]);
      const most = [...byKind.values()].sort((a, b) => b.length - a.length)[0] ?? [];
      return { ...NOTHING, pops: most.map((piece, i) => ({ piece, delay: 0.1 + i * 0.045 })), path: [{ x: 0, y: height * 0.5 }] };
    }
    case 'convert': {
      // 自分のパンがいちばん集まっている所のまわりを変えて、長くつなげるようにする
      const mine = free.filter((p) => p.kind === lead);
      const crowd = (piece: Piece): number => mine.filter((p) => distance(at(p), at(piece)) < 2.6).length;
      const heart = [...mine].sort((a, b) => crowd(b) - crowd(a))[0];
      const center = heart ? at(heart) : { x: 0, y: height * 0.45 };
      const near = [...others].sort((a, b) => distance(at(a), center) - distance(at(b), center)).slice(0, convertCount(level));
      return { ...NOTHING, converts: near.map((piece, i) => ({ piece, delay: i * 0.06 })), path: [center] };
    }
    case 'eggs': {
      const left = [...(others.length > 0 ? others : free)];
      const bombs: { piece: Piece; delay: number }[] = [];
      for (let i = 0; i < bombCount(level) && left.length > 0; i++) {
        const piece = pick(random, left);
        bombs.push({ piece, delay: i * 0.14 });
        // かたまらないように、近くのパンは次から選ばない
        for (const other of [...left]) if (distance(at(other), at(piece)) < 2) left.splice(left.indexOf(other), 1);
      }
      return { ...NOTHING, bombs };
    }
    case 'freeze':
      return { ...NOTHING, freeze: freezeSeconds(level) };
    case 'mix':
      return { ...NOTHING, mix: mixSeconds(level) };
    case 'giant': {
      // まんなかに近い自分のパンから。いなければ、ほかのパンでもよい
      const center = { x: 0, y: height * 0.45 };
      const near = (a: Piece, b: Piece): number => distance(at(a), center) - distance(at(b), center);
      const mine = free.filter((p) => p.kind === lead && !p.big);
      const grows = [...mine.sort(near), ...others.filter((p) => !p.big).sort(near)].slice(0, giantCount(level));
      return { ...NOTHING, grows: grows.map((piece, i) => ({ piece, delay: i * 0.14 })) };
    }
  }
}

/** スキルで消したときの、1 つあたりの倍率。 */
export function skillBonus(id: SkillId, level: number): number {
  return id === 'roar' ? 1.5 * (1 + level * 0.1) : 1.7;
}
