/** 絵に名前をつけ、必要なぶんだけテクスチャにする。 */
import { blockArt } from '../art/blocks';
import { celestialArt, cloudArt, sceneryArt } from '../art/backdrop';
import type { MochiFace, MochiRig, TanukiFace, TanukiRig } from '../art/characters';
import { PARTICLE_KINDS, particleArt } from '../art/effects';
import { EMOTE_KINDS, emoteArt } from '../art/emotes';
import { gliderArt, mochiRig } from '../art/mochi';
import { outfitArt } from '../art/outfits';
import { balloonArt, bellArt, drumArt, fireworkArt, geyserArt, kinokoArt, kurageArt, lastAimArt, orbitArt, planetArt, slingArt, spoutArt, stemArt, swirlArt, thunderArt, toriiArt } from '../art/props';
import type { Art } from '../art/svg';
import { tanukiRig } from '../art/tanuki';
import { DECOR_VARIANTS, deepGroundArt, groundArt, groundDecorArt, terrainArt } from '../art/terrain';
import type { DamageLevel } from '../game/damage';
import type { BlockShape } from '../game/entities';
import type { MaterialId } from '../game/materials';
import type { MochiKind } from '../game/mochi';
import { PLANK_THICK } from '../game/stages/builder';
import { worldOf } from '../game/stages/index';
import type { BouncerLook, Piece, StageDef, StageId, WorldId } from '../game/stages/types';
import type { TanukiKind } from '../game/tanuki';
import type { OutfitId } from '../rewards/outfits';
import type { TextureStore } from './textures';

/** もちうさごとの、今のおめかしを答える関数。 */
export type Wardrobe = (kind: MochiKind) => OutfitId | null;

/** だれもおめかしをしていない。 */
export const PLAIN: Wardrobe = () => null;

const mochiRigs = new Map<MochiKind, MochiRig>();
const tanukiRigs = new Map<TanukiKind, TanukiRig>();

/** もちうさの部品。1 回描いたら使い回す。 */
export function rigOfMochi(kind: MochiKind): MochiRig {
  let rig = mochiRigs.get(kind);
  if (!rig) mochiRigs.set(kind, (rig = mochiRig(kind)));
  return rig;
}

/** まめだぬきの部品。1 回描いたら使い回す。 */
export function rigOfTanuki(kind: TanukiKind): TanukiRig {
  let rig = tanukiRigs.get(kind);
  if (!rig) tanukiRigs.set(kind, (rig = tanukiRig(kind)));
  return rig;
}

/** 積み木の絵の名前。 */
export function blockKey(material: MaterialId, shape: BlockShape, damage: DamageLevel): string {
  const size = shape.form === 'ball' ? `${shape.r}` : `${shape.w}x${shape.h}`;
  return `block/${material}/${shape.form}/${size}/${damage}`;
}

/** 足場の絵の名前。 */
export function terrainKey(stage: StageDef, index: number): string {
  return `terrain/${stage.id}/${index}`;
}

/** 風船の絵の名前。 */
export function balloonKey(hue: number): string {
  return `prop/balloon/${hue}`;
}

/** 太鼓やきのこを支える柱の絵の名前。くらげは浮いているので、柱がない。 */
export function poleKey(look: BouncerLook, height: number): string | null {
  return look === 'kurage' ? null : `pole/${look}/${height}`;
}

/** ワープの鳥居の絵の名前。 */
export function toriiKey(pair: number): string {
  return `prop/torii/${pair}`;
}

/** 小さな星の絵の名前。 */
export function planetKey(radius: number, index: number): string {
  return `prop/planet/${radius}/${index}`;
}

/** 引力の届く所を示す輪の、絵の名前。 */
export function orbitKey(reach: number): string {
  return `prop/orbit/${reach}`;
}

/** はね返す物の絵。 */
const BOUNCERS: Readonly<Record<BouncerLook, () => Art>> = { drum: drumArt, kinoko: kinokoArt, kurage: kurageArt };

/** 柱の上の端を、支えている物の少し内側まで差しこむ長さ（メートル）。 */
const STEM_GAP = 0.3;

/** おめかしの絵の名前。もちうさごとに、かぶり方が少し違う。 */
export function outfitKey(id: OutfitId, kind: MochiKind): string {
  return `outfit/${id}/${kind}`;
}

/** もちうさの絵を用意する。 */
export function bakeMochi(store: TextureStore, kind: MochiKind, outfit: OutfitId | null = null): Promise<unknown> {
  const rig = rigOfMochi(kind);
  return Promise.all([
    store.bake(`mochi/${kind}/earL`, () => rig.ears.left),
    store.bake(`mochi/${kind}/earR`, () => rig.ears.right),
    store.bake(`mochi/${kind}/body`, () => rig.body),
    ...(kind === 'kashiwa' ? [store.bake('prop/glider', gliderArt)] : []),
    ...(outfit ? [store.bake(`mochi/${kind}/bare`, () => rig.bare), store.bake(outfitKey(outfit, kind), () => outfitArt(outfit, kind))] : []),
    ...(Object.keys(rig.faces) as MochiFace[]).map((face) => store.bake(`mochi/${kind}/${face}`, () => rig.faces[face])),
  ]);
}

/** まめだぬきの絵を用意する。 */
export function bakeTanuki(store: TextureStore, kind: TanukiKind): Promise<unknown> {
  const rig = rigOfTanuki(kind);
  return Promise.all([
    store.bake(`tanuki/${kind}/tail`, () => rig.tail),
    store.bake(`tanuki/${kind}/body`, () => rig.body),
    store.bake(`tanuki/${kind}/hat`, () => rig.hat),
    ...(Object.keys(rig.faces) as TanukiFace[]).map((face) => store.bake(`tanuki/${kind}/${face}`, () => rig.faces[face])),
  ]);
}

/** 背景の絵を用意する。 */
export function bakeWorld(store: TextureStore, world: WorldId): Promise<unknown> {
  return Promise.all([
    store.bake(`sky/${world}/celestial`, () => celestialArt(world), 0.8),
    ...[0, 1, 2].map((i) => store.bake(`sky/${world}/cloud${i}`, () => cloudArt(world, i), 0.8)),
    ...(['far', 'middle', 'near'] as const).map((depth) => store.bake(`scenery/${world}/${depth}`, () => sceneryArt(world, depth), 0.75)),
    store.bake(`ground/${world}`, () => groundArt(world), 0.9),
    store.bake(`deep/${world}`, () => deepGroundArt(world), 0.5),
    ...Array.from({ length: DECOR_VARIANTS }, (_, i) => store.bake(`decor/${world}/${i}`, () => groundDecorArt(world, i))),
  ]);
}

/** 粒の絵を用意する。 */
export function bakeParticles(store: TextureStore): Promise<unknown> {
  return Promise.all(PARTICLE_KINDS.map((kind) => store.bake(`particle/${kind}`, () => particleArt(kind), 0.8)));
}

/** ほかの世界の背景や、ほかのステージの足場の絵か。大きいので、使い終わったら捨てる。 */
export function isStale(key: string, world: WorldId, stage: StageId | null): boolean {
  const [kind, owner] = key.split('/');
  if (kind === 'terrain') return owner !== stage;
  return ['sky', 'scenery', 'ground', 'deep', 'decor'].includes(kind ?? '') && owner !== String(world);
}

/** 1 ステージで使う絵をすべて用意する。 */
export function bakeStage(store: TextureStore, stage: StageDef, wardrobe: Wardrobe = PLAIN): Promise<unknown> {
  const world = worldOf(stage.id);
  const tasks: Promise<unknown>[] = [
    bakeWorld(store, world),
    bakeParticles(store),
    ...EMOTE_KINDS.map((kind) => store.bake(`emote/${kind}`, () => emoteArt(kind))),
    store.bake('aim/last', lastAimArt),
    store.bake('sling/front', () => slingArt('front')),
    store.bake('sling/back', () => slingArt('back')),
    ...[...new Set(stage.mochi)].map((kind) => bakeMochi(store, kind, wardrobe(kind))),
    ...stage.layout.terrain.map((terrain, i) => store.bake(terrainKey(stage, i), () => terrainArt(terrain, world))),
  ];
  let planets = 0;
  for (const piece of stage.layout.pieces) tasks.push(...bakePiece(store, piece, piece.type === 'planet' ? planets++ : 0));
  return Promise.all(tasks);
}

/** ステージに置く物 1 つぶんの絵を用意する。index は、何個目の小さな星か。 */
function bakePiece(store: TextureStore, piece: Piece, index: number): Promise<unknown>[] {
  const block = (material: MaterialId, shape: BlockShape): Promise<unknown>[] => ([0, 1, 2] as const).map((damage) => store.bake(blockKey(material, shape, damage), () => blockArt(material, shape, damage)));
  switch (piece.type) {
    case 'box':
    case 'roof':
      return block(piece.material, { form: piece.type, w: piece.w, h: piece.h });
    case 'ball':
      return block(piece.material, { form: 'ball', r: piece.r });
    case 'seesaw':
      return block('wood', { form: 'box', w: piece.w, h: PLANK_THICK });
    case 'tanuki':
      return [bakeTanuki(store, piece.kind)];
    case 'firework':
      return [store.bake('prop/firework', fireworkArt)];
    case 'bell':
      return [store.bake('prop/bell', bellArt)];
    case 'balloon':
      return [store.bake(balloonKey(piece.hue), () => balloonArt(piece.hue))];
    case 'drum': {
      const pole = poleKey(piece.look, piece.y);
      const draw = (): Art => (piece.look === 'kinoko' ? stemArt(piece.y - STEM_GAP) : blockArt('wood', { form: 'box', w: 0.42, h: piece.y }, 0));
      return [store.bake(`prop/${piece.look}`, BOUNCERS[piece.look]), ...(pole ? [store.bake(pole, draw)] : [])];
    }
    case 'torii':
      return [store.bake('prop/swirl', swirlArt), store.bake(toriiKey(piece.pair), () => toriiArt(piece.pair))];
    case 'geyser':
      return [store.bake('prop/geyser', geyserArt), store.bake('prop/spout', spoutArt, 0.7)];
    case 'thunder':
      return [store.bake('prop/thunder', thunderArt)];
    case 'planet':
      return [store.bake(planetKey(piece.r, index), () => planetArt(piece.r, index)), store.bake(orbitKey(piece.reach), () => orbitArt(piece.reach), 0.6)];
    case 'thread':
    case 'stream':
      return [];
  }
}
