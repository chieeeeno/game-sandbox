/** かごの中のパン。落ちて、転がって、積み重なる。描き方は知らない。 */
import { Chain, Circle, World } from 'planck';
import type { Body } from 'planck';
import { clamp, distance, lerp } from '../core/math';
import type { Vec } from '../core/math';
import { range } from '../core/random';
import type { Random } from '../core/random';
import { GRAVITY, RADIUS, SHAKE, STEP } from './balance';
import type { BreadKind } from './breads';

/** ボムの種類。 */
export type BombKind =
  /** まわりを消す。 */
  | 'corn'
  /** 時間も増える。 */
  | 'clock'
  /** コインももらえる。 */
  | 'coin'
  /** スキルもたまる。 */
  | 'star';

/** かごの形。縦に持った画面と、横に持った画面で使い分ける。 */
export type ShapeId = 'tall' | 'wide';

/** かごの大きさ。height は、いつものパンの山がちょうど収まる高さ。 */
export interface BoardShape {
  readonly width: number;
  readonly height: number;
}

/** どちらの形でも、入るパンの数は同じ。 */
export const SHAPES: Readonly<Record<ShapeId, BoardShape>> = {
  tall: { width: 7.7, height: 8.3 },
  wide: { width: 11.6, height: 5.9 },
};

/** かごの底の、角の丸み。 */
const CORNER = 1.25;

/** かごに入っている物 1 つ。 */
export interface Piece {
  readonly id: number;
  /** パンの種類。ボムなら null。 */
  kind: BreadKind | null;
  bomb: BombKind | null;
  readonly r: number;
  /** 何こぶんにも数える、大きなパンか。 */
  readonly big: boolean;
  readonly body: Body;
  /** 1 コマ前の位置。なめらかに描くために使う。 */
  prev: Vec;
  /** free: ふつう、linked: 指でつながれている、leaving: 消える順番を待っている。 */
  state: 'free' | 'linked' | 'leaving';
  /** 落ちてきて、一度何かに当たったか。 */
  landed: boolean;
}

/** 着地した。 */
export interface Landing {
  readonly piece: Piece;
  /** 強さ（0〜1）。 */
  readonly strength: number;
}

/** 物の今の位置。 */
export function at(piece: Piece): Vec {
  const { x, y } = piece.body.getPosition();
  return { x, y };
}

/** かごの内側の線。左上から底を回って右上まで。 */
export function outline({ width }: BoardShape, top: number): Vec[] {
  const half = width / 2;
  const arc = (cx: number, from: number): Vec[] => Array.from({ length: 9 }, (_, i) => {
    const a = from + (Math.PI / 2) * (i / 8);
    return { x: cx + Math.cos(a) * CORNER, y: CORNER + Math.sin(a) * CORNER };
  });
  return [{ x: -half, y: top }, ...arc(-half + CORNER, Math.PI), ...arc(half - CORNER, Math.PI * 1.5), { x: half, y: top }];
}

/** かご。 */
export class Board {
  readonly pieces: Piece[] = [];
  private readonly physics = new World({ gravity: { x: 0, y: -GRAVITY } });
  private walls: Body | null = null;
  private nextId = 1;
  /** ゆすっている残り時間と、回る向き。 */
  private swirl = { left: 0, turn: 1 };

  constructor(private current: ShapeId, private readonly random: Random) {
    this.build();
  }

  /** 今のかごの形。 */
  get shape(): BoardShape {
    return SHAPES[this.current];
  }

  /** 1 コマ進める。 */
  step(): Landing[] {
    const falling = this.pieces.filter((p) => !p.landed).map((piece) => ({ piece, speed: piece.body.getLinearVelocity().y }));
    for (const piece of this.pieces) piece.prev = at(piece);
    if (this.swirl.left > 0) this.stir();
    // 1 コマを 2 回に分けて計算する。1 回だと高い山の重さを支えきれず、
    // 積もったあとも何秒もじわじわ沈み続けて、狙いにくい
    for (let i = 0; i < 2; i++) this.physics.step(STEP / 2, 8, 4);
    const landings: Landing[] = [];
    for (const { piece, speed } of falling) {
      const lost = piece.body.getLinearVelocity().y - speed;
      if (lost < 1) continue;
      piece.landed = true;
      landings.push({ piece, strength: clamp(lost / 18, 0.1, 1) });
    }
    return landings;
  }

  /** 上から落とす。ほかの物と重ならない高さまで上げてから放す。 */
  drop(kind: BreadKind | null, { bomb = null, big = false, x }: { bomb?: BombKind | null; big?: boolean; x?: number } = {}): Piece {
    const r = big ? RADIUS.big : bomb ? RADIUS.bomb : range(this.random, RADIUS.min, RADIUS.max);
    const reach = this.shape.width / 2 - r - 0.05;
    const position = { x: x === undefined ? range(this.random, -reach, reach) : clamp(x, -reach, reach), y: this.shape.height + r + 0.6 };
    while (this.pieces.some((p) => distance(at(p), position) < p.r + r + 0.02)) position.y += 0.3;
    const piece = this.add(kind, bomb, big, r, position);
    piece.body.setLinearVelocity({ x: range(this.random, -0.6, 0.6), y: -7 });
    return piece;
  }

  /** その場に置く。ボムができたときに使う。 */
  place(bomb: BombKind, position: Vec): Piece {
    const piece = this.add(null, bomb, false, RADIUS.bomb, position);
    piece.landed = true;
    return piece;
  }

  /** その場で大きくする。まわりのパンは、押されて場所をあける。 */
  grow(piece: Piece): Piece {
    const { width } = this.shape;
    const limit = width / 2 - RADIUS.big;
    const p = at(piece);
    this.remove(piece);
    const big = this.add(piece.kind, null, true, RADIUS.big, { x: clamp(p.x, -limit, limit), y: Math.max(p.y, RADIUS.big) });
    big.landed = true;
    return big;
  }

  /** 取り除く。 */
  remove(piece: Piece): void {
    const index = this.pieces.indexOf(piece);
    if (index < 0) return;
    this.pieces.splice(index, 1);
    this.physics.destroyBody(piece.body);
  }

  /** かごをゆする。しばらくの間、渦を巻くように混ざる。 */
  shake(): void {
    this.swirl = { left: SHAKE.time, turn: this.random() < 0.5 ? -1 : 1 };
    for (const piece of this.pieces) piece.body.setAwake(true);
  }

  /** ボムの風で、まわりを押しのける。 */
  push(center: Vec, radius: number, speed: number): void {
    for (const piece of this.pieces) {
      const p = at(piece);
      const far = distance(p, center);
      if (far > radius || far < 0.01) continue;
      const v = piece.body.getLinearVelocity();
      const k = (1 - far / radius) * speed / far;
      piece.body.setLinearVelocity({ x: v.x + (p.x - center.x) * k, y: v.y + (p.y - center.y) * k });
      piece.body.setAwake(true);
    }
  }

  /** 画面の向きに合わせて、かごの形を変える。中のパンも、比をそろえて並べ直す。 */
  reshape(next: ShapeId): void {
    if (next === this.current) return;
    const from = this.shape;
    this.current = next;
    const to = this.shape;
    this.build();
    for (const piece of this.pieces) {
      const p = at(piece);
      const limit = to.width / 2 - piece.r - 0.02;
      const position = { x: clamp((p.x * to.width) / from.width, -limit, limit), y: Math.max(piece.r + 0.3, (p.y * to.height) / from.height) };
      piece.body.setPosition(position);
      piece.body.setLinearVelocity({ x: 0, y: 0 });
      piece.body.setAwake(true);
      piece.prev = position;
    }
  }

  /** ほとんど動いていないか。 */
  get isCalm(): boolean {
    return this.pieces.every((piece) => piece.body.getLinearVelocity().length() < 0.7);
  }

  /** かごのまんなかを中心に、みんなを回す。 */
  private stir(): void {
    this.swirl.left -= STEP;
    const { width, height } = this.shape;
    const speed = SHAKE.speed * this.swirl.turn;
    for (const piece of this.pieces) {
      const p = at(piece);
      const [dx, dy] = [p.x / (width / 2), (p.y - height * 0.45) / (height / 2)];
      const v = piece.body.getLinearVelocity();
      // 同じ速さで回るだけだと並びが変わらないので、1 つずつ少し乱す
      const wild = range(this.random, 0.4, 1.6);
      piece.body.setLinearVelocity({ x: lerp(v.x, -dy * speed * wild, 0.3), y: lerp(v.y, dx * speed * wild + 5, 0.3) });
    }
  }

  private add(kind: BreadKind | null, bomb: BombKind | null, big: boolean, r: number, position: Vec): Piece {
    // 向きは変えずに、描くときに傾ける。顔が逆さまになると見分けにくいため
    const body = this.physics.createBody({ type: 'dynamic', position: { ...position }, fixedRotation: true, linearDamping: 0.12, bullet: false });
    body.createFixture({ shape: new Circle(r), density: 1, friction: 0.18, restitution: 0.16 });
    const piece: Piece = { id: this.nextId++, kind, bomb, r, big, body, prev: { ...position }, state: 'free', landed: false };
    this.pieces.push(piece);
    return piece;
  }

  private build(): void {
    if (this.walls) this.physics.destroyBody(this.walls);
    this.walls = this.physics.createBody();
    this.walls.createFixture({ shape: new Chain(outline(this.shape, 60), false), friction: 0.12, restitution: 0.1 });
  }
}
