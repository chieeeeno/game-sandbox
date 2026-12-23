/** 6 つめの世界「おばけの たけやぶ」。障子・竹・ワープの鳥居と、宙に浮くおばけが出てくる。 */
import { buildStage } from './builder';
import type { StageDef } from './types';

/** おばけの竹やぶのステージ。 */
export const WORLD_6: readonly StageDef[] = [
  {
    id: '6-1',
    name: 'しょうじの おやしき',
    mochi: ['yomogi', 'shiro', 'sakura'],
    stars: [23000, 34000],
    hint: 'しょうじは やぶって つきぬけられるよ',
    layout: buildStage((b) => {
      for (const x of [8.8, 11.4, 14, 16.6]) b.post('paper', x, 2.4);
      b.tanuki('mame', 10.1);
      b.tanuki('mame', 12.7);
      b.tanuki('chibi', 15.3);
      b.beam('bamboo', 10.1, 3.1);
      b.beam('bamboo', 15.3, 3.1);
      b.tanuki('chibi', 10.1);
      b.tanuki('chibi', 15.3);
    }),
  },
  {
    id: '6-2',
    name: 'ワープの とりい',
    mochi: ['shiro', 'shiro', 'sakura'],
    stars: [14000, 23500],
    hint: 'とりいを くぐると もうひとつの とりいから でてくるよ',
    layout: buildStage((b) => {
      b.torii(0, 6.6, 3.4);
      b.wall(11, 1.2, 5);
      b.torii(0, 12.6, 1.5);
      b.tanuki('mame', 14.6);
      b.post('paper', 15.8, 2);
      b.tanuki('mame', 17);
      b.shelf(14.8, 6.4, 5);
      b.tanuki('chibi', 15);
    }),
  },
  {
    id: '6-3',
    name: 'ふわふわ おばけ',
    mochi: ['shiro', 'yomogi', 'sakura', 'kurumi'],
    stars: [26500, 36000],
    hint: 'おばけは ふわふわ ういているよ',
    layout: buildStage((b) => {
      b.hover('obake', 9.5, 5.4);
      b.box('bamboo', 11.4, 0.5, 3.4);
      b.hover('obake', 12.8, 2);
      b.box('bamboo', 14.2, 0.5, 3.4);
      b.hover('obake', 15.6, 4.8);
      b.tanuki('mame', 16.4);
      b.gate('bamboo', 16.4, 2.5, 1.6);
    }),
  },
  {
    id: '6-4',
    name: 'さかさまの とりい',
    mochi: ['anko', 'shiro', 'yaki', 'anko'],
    stars: [29000, 38500],
    hint: 'さかさまの とりいから おちて うえから どーん！',
    layout: buildStage((b) => {
      b.torii(0, 6.6, 3.4);
      b.torii(0, 12.6, 7.6, -Math.PI / 2);
      // 竹の井戸の底にいる
      b.wall(10.4, 1, 3.8);
      b.wall(14.8, 1, 3.8);
      b.tanuki('kasa', 11.8);
      b.tanuki('mame', 13.4);
      b.beam('paper', 12.6, 4.4);
      b.hover('obake', 17.2, 5);
    }),
  },
  {
    id: '6-5',
    name: 'からかさ おばけの やしき',
    mochi: ['yomogi', 'shiro', 'yaki', 'kurumi', 'anko'],
    stars: [62000, 71500],
    layout: buildStage((b) => {
      b.torii(0, 7, 4.6);
      b.post('paper', 9.2, 2.6);
      b.tanuki('kasa', 10.4);
      b.wall(15.2, 6.4, 1);
      b.tanuki('karakasa', 14.4);
      b.torii(0, 16.8, 2.4, Math.PI);
      b.post('paper', 12.8, 2.7);
      b.post('bamboo', 17.8, 2.7);
      b.beam('bamboo', 15.3, 5.5);
      b.tanuki('kasa', 14);
      b.tanuki('mame', 16.4);
      b.hover('obake', 11.4, 6);
    }),
  },
];
