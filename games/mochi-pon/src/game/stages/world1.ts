/** 1 つめの世界「はるの はらっぱ」。基本の飛ばし方と、サクラ・ヨモギの技を覚える。 */
import { buildStage } from './builder';
import type { StageDef } from './types';

/** 春の原っぱのステージ。 */
export const WORLD_1: readonly StageDef[] = [
  {
    id: '1-1',
    name: 'はじめの いっぽ',
    mochi: ['shiro', 'shiro', 'shiro'],
    stars: [19000, 29000],
    hint: 'ひっぱって はなすと とんでいくよ',
    layout: buildStage((b) => {
      b.tanuki('mame', 11);
      b.gate('wood', 11, 3, 2);
      b.tanuki('chibi', 11);
    }),
  },
  {
    id: '1-2',
    name: 'ふたりで おるすばん',
    mochi: ['shiro', 'shiro', 'shiro', 'shiro'],
    stars: [25000, 35000],
    layout: buildStage((b) => {
      b.tanuki('mame', 10);
      b.gate('wood', 10, 3, 2);
      b.tanuki('chibi', 15);
      b.gate('wood', 15, 3, 2);
      b.beam('wood', 12.5, 5);
      b.tanuki('chibi', 12.5);
      b.gate('wood', 12.5, 2.5, 1.5);
      b.roof('wood', 12.5, 3, 1.2);
    }),
  },
  {
    id: '1-3',
    name: 'さくらの みっつ',
    mochi: ['sakura', 'sakura', 'shiro'],
    stars: [30000, 40000],
    hint: 'サクラは とんでいるときに おすと 3つに わかれるよ',
    layout: buildStage((b) => {
      b.box('wood', 9.5, 1, 1);
      b.tanuki('chibi', 9.5);
      for (let floor = 0; floor < 3; floor++) {
        b.tanuki('chibi', 13);
        b.gate('ice', 13, 2.5, 1.5, floor === 2 ? 'ice' : 'wood');
      }
      b.roof('ice', 13, 2.5, 1);
    }),
  },
  {
    id: '1-4',
    name: 'ヨモギの とっしん',
    mochi: ['yomogi', 'yomogi', 'shiro'],
    stars: [21000, 29500],
    hint: 'ヨモギは とんでいるときに おすと まっすぐ つっこむよ',
    layout: buildStage((b) => {
      // 薄い壁とたぬきが交互に並ぶ。まっすぐ突っ込むと、まとめて突き破れる
      b.wall(13, 8, 1.2);
      b.post('wood', 9.75, 2.5);
      b.tanuki('mame', 11);
      b.post('wood', 12.25, 2.5);
      b.tanuki('mame', 13.5);
      b.post('wood', 14.75, 2.5);
      b.beam('wood', 10.85, 2.75);
      b.beam('wood', 13.65, 2.75);
      b.tanuki('chibi', 11);
      b.tanuki('chibi', 16);
    }),
  },
  {
    id: '1-5',
    name: 'はらっぱの おやしろ',
    mochi: ['shiro', 'sakura', 'yomogi', 'shiro'],
    stars: [29000, 40000],
    layout: buildStage((b) => {
      // 鳥居
      b.tanuki('chibi', 9.5);
      b.gate('wood', 9.5, 2.5, 3);
      b.beam('wood', 9.5, 3.5);
      // 石の台に乗ったお社
      b.wall(15, 6, 1);
      b.tanuki('mame', 13.5);
      b.tanuki('kasa', 15);
      b.tanuki('mame', 16.5);
      b.post('wood', 12.5, 2);
      b.post('wood', 17.5, 2);
      b.beam('wood', 15, 5.5);
      b.tanuki('chibi', 13);
      b.roof('wood', 15.5, 3.5, 1.5);
    }),
  },
];
