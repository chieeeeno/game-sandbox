/** 絵に名前をつけ、必要なぶんだけテクスチャにする。 */
import { bombArt } from '../art/bombs';
import { BOARD_FACES, breadArt } from '../art/breads';
import type { BoardFace } from '../art/breads';
import { PARTICLE_KINDS, particleArt } from '../art/effects';
import { LOOKS } from '../art/looks';
import { awningArt, charmArt, clothArt, lampArt, raysArt, rimArt, shelfArt, windowArt } from '../art/scene';
import { SHAPES } from '../game/board';
import type { BombKind, ShapeId } from '../game/board';
import type { BreadKind } from '../game/breads';
import type { ThemeId } from '../meta/themes';
import type { TextureStore } from './textures';

/** かごの絵を、どの高さまで描いておくか。屋根に隠れる所まで。 */
export const BASKET_TOP = 1.6;

const BOMBS: readonly BombKind[] = ['corn', 'clock', 'coin', 'star'];

/** パンの絵の名前。big は、大きく映すための細かい絵。 */
export function breadKey(kind: BreadKind, face: BoardFace, big = false): string {
  return `${big ? 'hero' : 'bread'}/${kind}/${face}`;
}

/** パンの絵を用意する。 */
export function bakeBreads(store: TextureStore, kinds: readonly BreadKind[], heroes: readonly BreadKind[] = []): Promise<unknown> {
  return Promise.all([
    ...kinds.flatMap((kind) => BOARD_FACES.map((face) => store.bake(breadKey(kind, face), () => breadArt(kind, face)))),
    ...heroes.flatMap((kind) => BOARD_FACES.map((face) => store.bake(breadKey(kind, face, true), () => breadArt(kind, face), 2.6))),
  ]);
}

/** 模様ごとに描き分ける、お店の絵の名前。 */
export function shopKey(theme: ThemeId, name: string): string {
  return `shop/${theme}/${name}`;
}

/** お店の中の絵を用意する。 */
export function bakeShop(store: TextureStore, theme: ThemeId): Promise<unknown> {
  const look = LOOKS[theme];
  return Promise.all([
    ...PARTICLE_KINDS.map((kind) => store.bake(`particle/${kind}`, () => particleArt(kind), 0.8)),
    ...([0, 1] as const).flatMap((i) => [
      store.bake(shopKey(theme, `shelf${i}`), () => shelfArt(i, look)),
      store.bake(shopKey(theme, `roof${i}`), () => awningArt(i, look), 0.8),
      ...(look.charms ? [store.bake(shopKey(theme, `charm${i}`), () => charmArt(look.charms![i]), 0.9)] : []),
    ]),
    store.bake(shopKey(theme, 'window'), () => windowArt(look)),
    store.bake(shopKey(theme, 'lamp'), () => lampArt(look)),
    store.bake('particle/rays', raysArt, 0.3),
  ]);
}

/** 1 回の遊びで使う絵を用意する。 */
export function bakePlay(store: TextureStore, kinds: readonly BreadKind[], lead: BreadKind, theme: ThemeId): Promise<unknown> {
  return Promise.all([
    bakeShop(store, theme),
    bakeBreads(store, kinds, [lead]),
    ...BOMBS.map((kind) => store.bake(`bomb/${kind}`, () => bombArt(kind))),
    // 向きを変えたときにすぐ切り替えられるように、かごは両方の形を用意しておく
    ...(Object.keys(SHAPES) as ShapeId[]).flatMap((id) => {
      const shape = SHAPES[id];
      return [
        store.bake(`cloth/${theme}/${id}`, () => clothArt(shape, shape.height + BASKET_TOP, LOOKS[theme]), 0.8),
        store.bake(`basket/${id}/rim`, () => rimArt(shape, shape.height + BASKET_TOP)),
      ];
    }),
  ]);
}

/** もう使わない模様の絵か。もようがえをしたら捨てて、メモリを空ける。 */
export function isOldLook(key: string, theme: ThemeId): boolean {
  const [group, id] = key.split('/');
  return (group === 'shop' || group === 'cloth') && id !== theme;
}

/** 今の画面で使わないパンの絵か。使い終わったら捨てて、メモリを空ける。 */
export function isUnused(key: string, kinds: readonly BreadKind[], heroes: readonly BreadKind[]): boolean {
  const [group, kind] = key.split('/');
  if (group === 'bread') return !kinds.includes(kind as BreadKind);
  if (group === 'hero') return !heroes.includes(kind as BreadKind);
  return false;
}
