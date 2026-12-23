/** 8 つめの世界「ゆけむりの かざん」。温泉たまごと、噴き出す温泉と、ミタラシの技が出てくる。最後は赤鬼。 */
import { buildStage } from './builder';
import type { StageDef } from './types';

/** 湯けむりの火山のステージ。 */
export const WORLD_8: readonly StageDef[] = [
  {
    id: '8-1',
    name: 'ゆけむりの やど',
    mochi: ['yomogi', 'shiro', 'anko', 'shiro'],
    stars: [28500, 38000],
    layout: buildStage((b) => {
      b.box('stone', 9.2, 1, 1);
      b.ball('egg', 9.2, 0.6);
      b.tanuki('oke', 11.4);
      b.gate('wood', 11.4, 2.8, 2, 'stone');
      b.tanuki('chibi', 11.4);
      b.wall(15.6, 4, 1.4);
      b.tanuki('mame', 14.6);
      b.tanuki('mame', 16.6);
      b.post('wood', 15.6, 1.8);
      b.beam('wood', 15.6, 3.6);
      b.ball('egg', 15.6, 0.6);
    }),
  },
  {
    id: '8-2',
    name: 'ねばねば ミタラシ',
    mochi: ['mitarashi', 'mitarashi', 'shiro', 'mitarashi'],
    stars: [38500, 52000],
    hint: 'ミタラシは おすと まわりの ものを ぎゅーっと ひきよせるよ',
    layout: buildStage((b) => {
      b.wall(10.4, 1.4, 2.4);
      b.tanuki('mame', 10.4);
      b.tanuki('chibi', 12.1);
      b.box('wood', 13, 0.7, 0.7);
      b.tanuki('chibi', 13.9);
      b.wall(15.6, 1.4, 2.4);
      b.tanuki('mame', 15.6);
    }),
  },
  {
    id: '8-3',
    name: 'ふきだせ おんせん',
    mochi: ['shiro', 'yomogi', 'shiro'],
    stars: [20500, 30000],
    hint: 'おんせんに つよく あてると ぷしゅーっと ふきだすよ',
    layout: buildStage((b) => {
      b.geyser(9.6);
      b.box('wood', 9.6, 1.7, 0.4);
      b.tanuki('oke', 9.6);
      b.wall(13.4, 2, 2.4);
      b.tanuki('mame', 13.4);
      b.geyser(16.6);
      b.gate('wood', 16.6, 1.7, 1.4);
      b.tanuki('mame', 16.6);
    }),
  },
  {
    id: '8-4',
    name: 'たまご ころころ',
    mochi: ['shiro', 'anko', 'mitarashi', 'yomogi'],
    stars: [21500, 31000],
    hint: 'おんせんたまごを ころがそう',
    layout: buildStage((b) => {
      b.wall(8.6, 1.4, 3);
      b.ball('egg', 8.6, 0.65);
      b.slope(9.3, 13, 3, 0);
      b.tanuki('kasa', 14.2);
      b.geyser(16.2);
      b.tanuki('mame', 16.2);
      b.shelf(17, 4, 5);
      b.ball('egg', 16, 0.65);
      b.tanuki('chibi', 17.6);
    }),
  },
  {
    id: '8-5',
    name: 'あかおにの ゆどころ',
    mochi: ['shiro', 'mitarashi', 'yaki', 'yomogi', 'anko'],
    stars: [65500, 75000],
    layout: buildStage((b) => {
      b.tanuki('oke', 9.4);
      b.gate('wood', 9.4, 2.6, 2, 'stone');
      b.wall(15.2, 7.4, 0.8);
      b.box('stone', 12, 1, 1.6);
      b.ball('egg', 12, 0.6);
      b.geyser(15.2);
      b.tanuki('oni', 15.2);
      b.gate('stone', 15.2, 4.4, 3, 'stone');
      b.box('stone', 18.4, 1, 2.2);
      b.ball('egg', 18.4, 0.6);
      b.tanuki('mame', 14.2);
      b.tanuki('mame', 16.2);
    }),
  },
];
