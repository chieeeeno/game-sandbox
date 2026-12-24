/**
 * ステージの組み立て。
 *
 * 積み木を上から落とすように、横の位置だけを決めて順番に置く。
 * 高さは、その下にある物の上にぴったり乗るように自動で決まるので、
 * 重なりやすき間のない配置を簡単に書ける。家の中のたぬきは、屋根より先に置く。
 */
import type { MaterialId } from '../materials';
import { TANUKI } from '../tanuki';
import type { TanukiKind } from '../tanuki';
import type { BouncerLook, Piece, StageLayout, StreamLook, Terrain } from './types';

/** 柱や梁の太さ。 */
export const THICK = 0.5;

/** 花火玉の半径。 */
export const FIREWORK_RADIUS = 0.45;

/** 鐘の大きさ。 */
export const BELL = { w: 1.3, h: 1.6 } as const;

/** 風船の半径。 */
export const BALLOON_RADIUS = 0.6;

/** 風船でつるす板の厚さ。 */
const RAFT_THICK = 0.3;

/** 風船の色の数。 */
export const BALLOON_HUES = 4;

/** 太鼓の大きさ。皮の面が上を向いているときの幅と高さ。 */
export const DRUM = { w: 1.9, h: 1 } as const;

/** シーソーの板の厚さ。 */
export const PLANK_THICK = 0.36;

/** 温泉の噴き出し口の大きさ。 */
export const GEYSER = { w: 1.7, h: 0.6 } as const;

/** かみなり雲の、当たる範囲の半径。 */
export const THUNDER_RADIUS = 0.85;

/** 流れの、ふだんの速さ。 */
const STREAM_SPEED: Readonly<Record<StreamLook, number>> = { wind: 24, bubble: 12 };

/** 座っている物の、中心から底までの深さ（半径に対する割合）。 */
export const SITTING_FLAT = 0.86;

/** 置いた物が占める範囲。 */
export interface Placed {
  /** 何番目に置いたか。 */
  readonly index: number;
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
  readonly top: number;
}

/** 横に少し触れているだけの物には、乗っているとみなさない。 */
const EDGE_TOLERANCE = 0.03;

/** 積み木を順番に置いていく。 */
export class StageBuilder {
  private readonly pieces: Piece[] = [];
  private readonly terrain: Terrain[] = [];
  private readonly placed: Placed[] = [];
  private balloons = 0;
  private readonly supports: { left: number; right: number; top: number; flat: boolean }[] = [];

  /** 四角い積み木。 */
  box(material: MaterialId, x: number, w: number, h: number): Placed {
    const bottom = this.floor(x, w);
    this.pieces.push({ type: 'box', material, x, y: bottom + h / 2, w, h });
    return this.occupy(x, w, bottom, h, true);
  }

  /** 縦に長い柱。 */
  post(material: MaterialId, x: number, h: number): Placed {
    return this.box(material, x, THICK, h);
  }

  /** 横に長い梁。 */
  beam(material: MaterialId, x: number, w: number): Placed {
    return this.box(material, x, w, THICK);
  }

  /** 柱 2 本に梁を渡した門。中に置く物は、先に置いておく。 */
  gate(material: MaterialId, x: number, w: number, h: number, beamMaterial: MaterialId = material): Placed {
    this.post(material, x - w / 2 + THICK / 2, h);
    this.post(material, x + w / 2 - THICK / 2, h);
    return this.beam(beamMaterial, x, w);
  }

  /** 三角の屋根。この上には物を置けない。 */
  roof(material: MaterialId, x: number, w: number, h: number): Placed {
    const bottom = this.floor(x, w);
    this.pieces.push({ type: 'roof', material, x, y: bottom + h / 2, w, h });
    return this.occupy(x, w, bottom, h, false);
  }

  /** 玉。 */
  ball(material: MaterialId, x: number, r: number): Placed {
    // 丸い物は一点で支えられるので、中心の真下だけを見る
    const bottom = this.floor(x, 0.2);
    this.pieces.push({ type: 'ball', material, x, y: bottom + r, r });
    return this.occupy(x, r * 2, bottom, r * 2, false);
  }

  /** まめだぬき。 */
  tanuki(kind: TanukiKind, x: number): Placed {
    const { radius } = TANUKI[kind];
    const bottom = this.floor(x, radius);
    this.pieces.push({ type: 'tanuki', kind, x, y: bottom + radius * SITTING_FLAT });
    return this.occupy(x, radius * 2, bottom, radius * (1 + SITTING_FLAT), false);
  }

  /** 花火玉。 */
  firework(x: number): Placed {
    const bottom = this.floor(x, FIREWORK_RADIUS);
    this.pieces.push({ type: 'firework', x, y: bottom + FIREWORK_RADIUS * SITTING_FLAT });
    return this.occupy(x, FIREWORK_RADIUS * 2, bottom, FIREWORK_RADIUS * (1 + SITTING_FLAT), false);
  }

  /** 梁からひもで鐘をぶら下げる。 */
  bell(beam: Placed, rope: number, x = (beam.left + beam.right) / 2): Placed {
    const top = beam.bottom - rope;
    this.pieces.push({ type: 'bell', x, y: top - BELL.h / 2, beam: beam.index, rope });
    return this.occupy(x, BELL.w, top - BELL.h, BELL.h, false, false);
  }

  /**
   * 風船でつるした板。その上には、床と同じように物を置ける。
   * @param y 板の下の面の高さ
   * @param at 風船を結ぶ所。板の中心からの横の位置
   */
  raft(material: MaterialId, x: number, w: number, y: number, at: readonly number[] = [-w / 2 + 0.3, w / 2 - 0.3], rope = 1.7): Placed {
    this.pieces.push({ type: 'box', material, x, y: y + RAFT_THICK / 2, w, h: RAFT_THICK });
    const board = this.occupy(x, w, y, RAFT_THICK, true);
    for (const dx of at) this.balloon(board, { x: dx, y: RAFT_THICK / 2 }, { x: x + dx, y: board.top }, rope);
    return board;
  }

  /**
   * 風船のひもにつかまって、宙に浮いているたぬき。
   * @param y 体の中心の高さ
   */
  dangle(kind: TanukiKind, x: number, y: number, rope = 0.75): Placed {
    const { radius } = TANUKI[kind];
    this.pieces.push({ type: 'tanuki', kind, x, y });
    const area = this.occupy(x, radius * 2, y - radius * SITTING_FLAT, radius * (1 + SITTING_FLAT), false, false);
    const knot = { x: 0, y: radius * 0.9 };
    this.balloon(area, knot, { x, y: y + knot.y }, rope);
    return area;
  }

  /**
   * 風船でつるした玉。割ると、真下に落ちる。
   * @param y 玉の中心の高さ
   */
  hangBall(material: MaterialId, x: number, y: number, r: number, rope = 0.8): Placed {
    this.pieces.push({ type: 'ball', material, x, y, r });
    const area = this.occupy(x, r * 2, y - r, r * 2, false, false);
    this.balloon(area, { x: 0, y: r }, { x, y: y + r }, rope);
    return area;
  }

  private balloon(load: Placed, knot: { x: number; y: number }, from: { x: number; y: number }, rope: number): void {
    const y = from.y + rope + BALLOON_RADIUS;
    this.pieces.push({ type: 'balloon', x: from.x, y, load: load.index, rope, knot, hue: this.balloons++ % BALLOON_HUES });
    this.occupy(from.x, BALLOON_RADIUS * 2, y - BALLOON_RADIUS, BALLOON_RADIUS * 2, false, false);
  }

  /**
   * 太鼓。宙に浮いた台に固定されている。
   * @param x 中心の横の位置
   * @param y 中心の高さ
   * @param angle 皮の面の傾き（ラジアン）。0 で真上を向く
   */
  drum(x: number, y: number, angle: number): Placed {
    return this.bouncer('drum', x, y, angle);
  }

  /** 大きなきのこ。笠が太鼓のようにはずむ。 */
  kinoko(x: number, y: number, angle = 0): Placed {
    return this.bouncer('kinoko', x, y, angle);
  }

  /** 海にただようくらげ。頭がはずむ。 */
  kurage(x: number, y: number, angle = 0): Placed {
    return this.bouncer('kurage', x, y, angle);
  }

  /**
   * 枝からの糸にぶら下がったたぬき。当たるとゆれる。
   * @param y 体の中心の高さ
   * @param from 糸を結んだ枝の、下の面の高さ
   */
  hang(kind: TanukiKind, x: number, y: number, from: number): Placed {
    const { radius } = TANUKI[kind];
    this.pieces.push({ type: 'tanuki', kind, x, y });
    const area = this.occupy(x, radius * 2, y - radius * SITTING_FLAT, radius * (1 + SITTING_FLAT), false, false);
    const knot = { x: 0, y: radius * 0.95 };
    this.pieces.push({ type: 'thread', x, y: from, load: area.index, rope: from - y - knot.y, knot });
    return area;
  }

  /** 宙に浮いているたぬき。浮ける種類だけを置ける。 */
  hover(kind: TanukiKind, x: number, y: number): Placed {
    const { radius, floats } = TANUKI[kind];
    if (!floats) throw new Error(`${kind} は宙に浮けません`);
    this.pieces.push({ type: 'tanuki', kind, x, y });
    return this.occupy(x, radius * 2, y - radius * SITTING_FLAT, radius * (1 + SITTING_FLAT), false, false);
  }

  /**
   * シーソー。板の上には、床と同じように物を置ける。
   * @param w 板の長さ
   * @param h 台の高さ
   */
  seesaw(x: number, w: number, h: number): Placed {
    const bottom = this.floor(x, 1.1);
    const top = bottom + h;
    this.terrain.push({ look: 'stand', points: [{ x: x - 0.55, y: bottom }, { x: x + 0.55, y: bottom }, { x: x + 0.1, y: top - 0.02 }, { x: x - 0.1, y: top - 0.02 }] });
    this.pieces.push({ type: 'seesaw', x, y: top + PLANK_THICK / 2, w });
    return this.occupy(x, w, top, PLANK_THICK, true);
  }

  /**
   * ワープの鳥居。同じ pair の 2 つがつながる。
   * @param y まんなかの高さ
   * @param angle くぐって出ていく向き。0 で右、-90 度で真下
   */
  torii(pair: number, x: number, y: number, angle = 0): Placed {
    this.pieces.push({ type: 'torii', x, y, angle, pair });
    const [w, h] = [Math.abs(Math.cos(angle)) * 0.4 + Math.abs(Math.sin(angle)) * 2.4, Math.abs(Math.sin(angle)) * 0.4 + Math.abs(Math.cos(angle)) * 2.4];
    return this.occupy(x, w, y - h / 2, h, false, false);
  }

  /** 風の通り道。中を飛ぶもちうさが、angle の向きへ流される。 */
  wind(x: number, y: number, w: number, h: number, angle: number, speed = STREAM_SPEED.wind): void {
    this.pieces.push({ type: 'stream', look: 'wind', x, y, w, h, angle, speed });
  }

  /** 海の底から立ちのぼる泡。もちうさを上へ運ぶ。 */
  bubbles(x: number, w: number, h: number, speed = STREAM_SPEED.bubble): void {
    this.pieces.push({ type: 'stream', look: 'bubble', x, y: h / 2, w, h, angle: Math.PI / 2, speed });
  }

  /** 温泉の噴き出し口。上には、床と同じように物を置ける。 */
  geyser(x: number): Placed {
    const bottom = this.floor(x, GEYSER.w);
    this.pieces.push({ type: 'geyser', x, y: bottom + GEYSER.h / 2 });
    return this.occupy(x, GEYSER.w, bottom, GEYSER.h, true);
  }

  /** かみなり雲。触れると、真下へ雷を落とす。 */
  thunder(x: number, y: number): Placed {
    this.pieces.push({ type: 'thunder', x, y });
    return this.occupy(x, THUNDER_RADIUS * 2, y - THUNDER_RADIUS, THUNDER_RADIUS * 2, false, false);
  }

  /**
   * 小さな星。近くを飛ぶもちうさを引きよせる。
   * @param reach 引力が届く、中心からの長さ
   */
  planet(x: number, y: number, r: number, reach: number): Placed {
    this.pieces.push({ type: 'planet', x, y, r, reach });
    return this.occupy(x, r * 2, y - r, r * 2, false, false);
  }

  private bouncer(look: BouncerLook, x: number, y: number, angle: number): Placed {
    this.pieces.push({ type: 'drum', look, x, y, angle });
    const w = Math.abs(Math.cos(angle)) * DRUM.w + Math.abs(Math.sin(angle)) * DRUM.h;
    const h = Math.abs(Math.sin(angle)) * DRUM.w + Math.abs(Math.cos(angle)) * DRUM.h;
    return this.occupy(x, w, y - h / 2, h, false, false);
  }

  /** 地面から立ち上がる石垣。 */
  wall(x: number, w: number, top: number): void {
    this.addTerrain('wall', x - w / 2, x + w / 2, 0, top);
  }

  /** 宙に浮いた棚。 */
  shelf(x: number, w: number, top: number, h: number = THICK): void {
    this.addTerrain('shelf', x - w / 2, x + w / 2, top - h, top);
  }

  /** 木の枝。みのむしをつるしたり、上に物を置いたりできる。 */
  branch(x: number, w: number, top: number): void {
    this.addTerrain('branch', x - w / 2, x + w / 2, top - THICK, top);
  }

  /** 坂。左端の高さ leftTop から右端の高さ rightTop へ続く。上に積み木は置けない。 */
  slope(left: number, right: number, leftTop: number, rightTop: number): void {
    const points = [{ x: left, y: 0 }, { x: right, y: 0 }];
    if (rightTop > 0) points.push({ x: right, y: rightTop });
    if (leftTop > 0) points.push({ x: left, y: leftTop });
    this.terrain.push({ look: 'slope', points });
    this.supports.push({ left, right, top: Math.max(leftTop, rightTop), flat: false });
  }

  /** 組み立てを終える。 */
  build(): StageLayout {
    const rights = [...this.placed.map((p) => p.right), ...this.supports.map((s) => s.right)];
    const tops = [...this.placed.map((p) => p.top), ...this.supports.map((s) => s.top)];
    return {
      pieces: this.pieces,
      terrain: this.terrain,
      right: Math.max(12, ...rights) + 1.6,
      top: Math.max(0, ...tops),
    };
  }

  /** 横の範囲に重なっている物のうち、いちばん高い上面。 */
  private floor(x: number, w: number): number {
    const left = x - w / 2 + EDGE_TOLERANCE;
    const right = x + w / 2 - EDGE_TOLERANCE;
    const under = this.supports.filter((s) => s.left < right && s.right > left);
    const top = Math.max(0, ...under.map((s) => s.top));
    if (under.some((s) => s.top === top && !s.flat)) {
      throw new Error(`x=${x} の下は平らではないので、物を置けません`);
    }
    return top;
  }

  private addTerrain(look: 'wall' | 'shelf' | 'branch', left: number, right: number, bottom: number, top: number): void {
    this.terrain.push({
      look,
      points: [{ x: left, y: bottom }, { x: right, y: bottom }, { x: right, y: top }, { x: left, y: top }],
    });
    this.supports.push({ left, right, top, flat: true });
  }

  private occupy(x: number, w: number, bottom: number, h: number, flat: boolean, supports = true): Placed {
    const area: Placed = { index: this.pieces.length - 1, left: x - w / 2, right: x + w / 2, bottom, top: bottom + h };
    this.placed.push(area);
    if (supports) this.supports.push({ left: area.left, right: area.right, top: area.top, flat });
    return area;
  }
}

/** ステージの配置を組み立てる。 */
export function buildStage(assemble: (b: StageBuilder) => void): StageLayout {
  const builder = new StageBuilder();
  assemble(builder);
  return builder.build();
}
