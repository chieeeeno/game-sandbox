/** 9 つめの世界「くもの うえの みやこ」。雲の積み木・風・かみなり雲と、カシワの技が出てくる。最後はてんぐ。 */
import { buildStage } from './builder';
import type { StageDef } from './types';

/** 雲の上の都のステージ。 */
export const WORLD_9: readonly StageDef[] = [
  {
    id: '9-1',
    name: 'くもの つみき',
    mochi: ['shiro', 'sakura', 'yomogi', 'shiro'],
    stars: [33500, 43000],
    layout: buildStage((b) => {
      for (const x of [9, 10.4]) b.box('cloud', x, 1.4, 1);
      b.box('cloud', 9.7, 1.4, 1);
      b.tanuki('mame', 9.7);
      b.hover('raijin', 12.6, 4.8);
      for (const x of [14.4, 15.8, 17.2]) b.box('cloud', x, 1.4, 1);
      b.tanuki('mame', 15.8);
      b.gate('cloud', 15.8, 2.6, 1.6);
      b.tanuki('chibi', 15.8);
    }),
  },
  {
    id: '9-2',
    name: 'はっぱで カシワ',
    mochi: ['kashiwa', 'kashiwa', 'shiro', 'kashiwa'],
    stars: [21500, 31000],
    hint: 'カシワは おすと はっぱを ひろげて ふわーっと すべっていくよ',
    layout: buildStage((b) => {
      // 長いトンネルの奥。葉っぱですべっていくと、天井にも床にも当たらずに届く
      b.wall(14.4, 8.4, 1.2);
      b.tanuki('mame', 13.6);
      b.tanuki('mame', 17);
      b.shelf(14.4, 8.4, 4.4);
      b.tanuki('chibi', 12);
      b.hover('raijin', 17, 6.4);
    }),
  },
  {
    id: '9-3',
    name: 'かぜの みち',
    mochi: ['shiro', 'kashiwa', 'yomogi', 'sakura'],
    stars: [36500, 47500],
    hint: 'かぜに のると びゅーんと ながされるよ',
    layout: buildStage((b) => {
      b.wind(8.2, 5, 4, 6.4, 1);
      b.hover('raijin', 12.2, 7.4);
      // 空に浮いた島の上の、雲のお屋敷
      b.shelf(16, 5, 4);
      b.tanuki('mame', 15);
      b.tanuki('mame', 17);
      b.post('cloud', 16, 1.6);
      b.gate('cloud', 16, 4.6, 1.6);
      b.tanuki('kasa', 16);
    }),
  },
  {
    id: '9-4',
    name: 'かみなり ごろごろ',
    mochi: ['shiro', 'yomogi', 'shiro', 'kashiwa'],
    stars: [38000, 47500],
    hint: 'くろい くもに あてると ましたに かみなりが おちるよ',
    layout: buildStage((b) => {
      b.thunder(10.6, 6);
      b.tanuki('kabuto', 10.6);
      b.gate('stone', 10.6, 2.4, 1.8, 'wood');
      b.thunder(15.4, 6.6);
      b.wall(15.4, 3, 1);
      b.tanuki('kabuto', 15.4);
      b.gate('stone', 15.4, 2.4, 1.8, 'cloud');
      b.hover('raijin', 13, 4);
    }),
  },
  {
    id: '9-5',
    name: 'てんぐの おやしろ',
    mochi: ['shiro', 'kashiwa', 'yaki', 'yomogi', 'anko'],
    stars: [57000, 66500],
    layout: buildStage((b) => {
      b.wind(8, 3.6, 2, 6, 0.9);
      b.tanuki('mame', 10);
      b.gate('cloud', 10, 2.6, 1.8);
      b.wall(15.4, 7, 1.2);
      b.box('cloud', 12.4, 1, 1.4);
      b.box('cloud', 12.4, 1, 1.4);
      b.tanuki('tengu', 15.4);
      b.gate('wood', 15.4, 4.4, 2.6, 'stone');
      b.tanuki('mame', 15.4);
      b.gate('cloud', 15.4, 3, 1.5);
      b.thunder(15.4, 9);
      b.hover('raijin', 12, 7);
    }),
  },
];
