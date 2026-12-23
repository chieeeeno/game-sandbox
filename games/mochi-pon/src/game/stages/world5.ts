/** 5 つめの世界「もみじの やまざと」。わら・かぼちゃ・きのこ・シーソーと、カボの技が出てくる。最後は親分たちの腕だめし。 */
import { buildStage } from './builder';
import type { StageDef } from './types';

/** 紅葉の山里のステージ。 */
export const WORLD_5: readonly StageDef[] = [
  {
    id: '5-1',
    name: 'わらの おうち',
    mochi: ['shiro', 'sakura', 'yomogi', 'shiro'],
    stars: [29000, 40000],
    hint: 'わらは かるくて ふかふか。まとめて ふきとばそう',
    layout: buildStage((b) => {
      b.box('straw', 8.7, 1, 1.4);
      b.box('straw', 11.3, 1, 1.4);
      b.tanuki('mame', 10);
      b.box('straw', 10, 3.6, 0.6);
      b.tanuki('chibi', 10);
      // 刈り取ったわらの山
      for (const x of [14, 15.2, 16.4]) b.box('straw', x, 1.2, 1);
      for (const x of [14.6, 15.8]) b.box('straw', x, 1.2, 1);
      b.tanuki('mame', 15.2);
      b.tanuki('chibi', 17.8);
    }),
  },
  {
    id: '5-2',
    name: 'どーんと カボ',
    mochi: ['kabo', 'kabo', 'shiro'],
    stars: [25000, 34500],
    hint: 'カボは おすと どーんと おおきく おもくなるよ',
    layout: buildStage((b) => {
      b.box('wood', 9.4, 1, 2.4);
      b.tanuki('mame', 10.9);
      b.box('wood', 12.4, 1, 2.4);
      b.beam('wood', 10.9, 4);
      b.tanuki('chibi', 9.7);
      b.ball('pumpkin', 11.4, 0.7);
      b.tanuki('kasa', 14.2);
      b.box('wood', 16, 1, 2);
      b.tanuki('chibi', 16);
    }),
  },
  {
    id: '5-3',
    name: 'きのこ ジャンプ',
    mochi: ['shiro', 'sakura', 'shiro', 'yomogi'],
    stars: [31000, 42000],
    hint: 'きのこに のると ぽよーんと はねるよ',
    layout: buildStage((b) => {
      b.kinoko(8.8, 1, 0.12);
      b.wall(12.2, 1.8, 1.6);
      b.tanuki('kinoko', 12.2);
      // 高い枝の上は、きのこではずむと届く
      b.branch(15.8, 3.4, 5);
      b.tanuki('mame', 15.2);
      b.tanuki('chibi', 16.4);
      b.hang('mino', 15.8, 2.8, 4.5);
    }),
  },
  {
    id: '5-4',
    name: 'ぎったん ばっこん',
    mochi: ['anko', 'shiro', 'kabo', 'yomogi'],
    stars: [30000, 41500],
    hint: 'シーソーの はしに おもいものを おとしてみよう',
    layout: buildStage((b) => {
      b.seesaw(11, 6, 1.1);
      b.tanuki('mame', 8.7);
      b.tanuki('mame', 13.3);
      b.branch(13.4, 3, 6.6);
      b.hang('mino', 13.4, 4.4, 6.1);
      b.seesaw(17, 3.6, 0.8);
      b.box('straw', 15.8, 0.8, 0.8);
      b.tanuki('chibi', 18.1);
    }),
  },
  {
    id: '5-5',
    name: 'おやぶんの うでだめし',
    mochi: ['shiro', 'kabo', 'yaki', 'anko', 'kabo'],
    stars: [74500, 84000],
    layout: buildStage((b) => {
      b.branch(8.6, 2.6, 5.8);
      b.hang('mino', 8.6, 3.4, 5.3);
      b.wall(14.6, 8.6, 1);
      b.tanuki('oyabun', 12.2);
      b.gate('wood', 12.2, 3.4, 2.4, 'stone');
      b.tanuki('okami', 17);
      b.gate('wood', 17, 3.4, 2.4, 'stone');
      b.box('straw', 14.6, 1, 1.2);
      b.box('straw', 14.6, 1, 1.2);
      b.tanuki('kinoko', 12.2);
      b.ball('pumpkin', 17, 0.7);
    }),
  },
];
