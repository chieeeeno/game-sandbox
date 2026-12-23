/** 絵に名前をつけ、必要なぶんだけテクスチャにする。 */
import { bombArt } from '../art/bombs';
import { BREAD_FACES, breadArt } from '../art/breads';
import type { BreadFace } from '../art/breads';
import { PARTICLE_KINDS, particleArt } from '../art/effects';
import { awningArt, clothArt, lampArt, raysArt, rimArt, shelfArt, windowArt } from '../art/scene';
import { SHAPES } from '../game/board';
import type { BombKind, ShapeId } from '../game/board';
import type { BreadKind } from '../game/breads';
import type { TextureStore } from './textures';

/** かごの絵を、どの高さまで描いておくか。屋根に隠れる所まで。 */
export const BASKET_TOP = 1.6;

const BOMBS: readonly BombKind[] = ['corn', 'clock', 'coin', 'star'];

/** パンの絵の名前。big は、大きく映すための細かい絵。 */
export function breadKey(kind: BreadKind, face: BreadFace, big = false): string {
  return `${big ? 'hero' : 'bread'}/${kind}/${face}`;
}

/** パンの絵を用意する。 */
export function bakeBreads(store: TextureStore, kinds: readonly BreadKind[], heroes: readonly BreadKind[] = []): Promise<unknown> {
  return Promise.all([
    ...kinds.flatMap((kind) => BREAD_FACES.map((face) => store.bake(breadKey(kind, face), () => breadArt(kind, face)))),
    ...heroes.flatMap((kind) => BREAD_FACES.map((face) => store.bake(breadKey(kind, face, true), () => breadArt(kind, face), 2.6))),
  ]);
}

/** お店の中の絵を用意する。 */
export function bakeShop(store: TextureStore): Promise<unknown> {
  return Promise.all([
    ...PARTICLE_KINDS.map((kind) => store.bake(`particle/${kind}`, () => particleArt(kind), 0.8)),
    ...[0, 1, 2].map((i) => store.bake(`shop/shelf${i}`, () => shelfArt(i))),
    store.bake('shop/red', () => awningArt('red'), 0.8),
    store.bake('shop/white', () => awningArt('white'), 0.8),
    store.bake('shop/window', windowArt),
    store.bake('shop/lamp', lampArt),
    store.bake('shop/rays', raysArt, 0.3),
  ]);
}

/** 1 回の遊びで使う絵を用意する。 */
export function bakePlay(store: TextureStore, kinds: readonly BreadKind[], lead: BreadKind): Promise<unknown> {
  return Promise.all([
    bakeShop(store),
    bakeBreads(store, kinds, [lead]),
    ...BOMBS.map((kind) => store.bake(`bomb/${kind}`, () => bombArt(kind))),
    // 向きを変えたときにすぐ切り替えられるように、かごは両方の形を用意しておく
    ...(Object.keys(SHAPES) as ShapeId[]).flatMap((id) => {
      const shape = SHAPES[id];
      return [
        store.bake(`basket/${id}/cloth`, () => clothArt(shape, shape.height + BASKET_TOP), 0.8),
        store.bake(`basket/${id}/rim`, () => rimArt(shape, shape.height + BASKET_TOP)),
      ];
    }),
  ]);
}

/** 今の画面で使わないパンの絵か。使い終わったら捨てて、メモリを空ける。 */
export function isUnused(key: string, kinds: readonly BreadKind[], heroes: readonly BreadKind[]): boolean {
  const [group, kind] = key.split('/');
  if (group === 'bread') return !kinds.includes(kind as BreadKind);
  if (group === 'hero') return !heroes.includes(kind as BreadKind);
  return false;
}
