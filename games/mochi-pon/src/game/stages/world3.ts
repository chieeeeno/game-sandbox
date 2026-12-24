/** 3 つめの世界「ゆきぐにの やま」。氷・雪玉・太鼓とアンコの技。最後に親分が待っている。 */
import { buildStage } from './builder';
import type { StageDef } from './types';

/** 雪国の山のステージ。 */
export const WORLD_3: readonly StageDef[] = [
  {
    id: '3-1',
    name: 'こおりの おうち',
    mochi: ['sakura', 'sakura', 'yomogi'],
    stars: [33000, 45000],
    layout: buildStage((b) => {
      b.tanuki('mame', 10.5);
      b.gate('ice', 10.5, 3, 2);
      b.tanuki('mame', 14.5);
      b.gate('ice', 14.5, 3, 2);
      b.beam('ice', 12.5, 5);
      b.tanuki('mame', 12.5);
      b.gate('ice', 12.5, 3, 1.5);
      b.tanuki('chibi', 12.5);
    }),
  },
  {
    id: '3-2',
    name: 'ずっしり あんこ',
    mochi: ['anko', 'anko', 'shiro'],
    stars: [36000, 46000],
    hint: 'アンコは おすと ましたに どすんと おちるよ',
    layout: buildStage((b) => {
      b.box('stone', 11.25, 0.5, 3);
      b.box('stone', 15.75, 0.5, 3);
      b.tanuki('kasa', 12.6);
      b.tanuki('kabuto', 14.4);
      b.post('ice', 13.5, 3);
      b.beam('stone', 13.5, 5);
      b.tanuki('mame', 13.5);
      b.gate('stone', 13.5, 3, 1.5, 'ice');
    }),
  },
  {
    id: '3-3',
    name: 'ころころ ゆきだま',
    mochi: ['shiro', 'yomogi', 'shiro', 'anko'],
    stars: [26000, 36000],
    hint: 'ゆきだまを ころがしてみよう',
    layout: buildStage((b) => {
      b.wall(8.5, 2, 3.5);
      b.ball('snow', 8.5, 0.9);
      b.slope(9.5, 14, 3.5, 0);
      b.tanuki('kasa', 15);
      b.tanuki('mame', 16.3);
      // 奥の 1 匹は、雪玉がどいたあとなら丘ごしにまっすぐ狙える
      b.post('wood', 17.6, 3);
      b.tanuki('chibi', 17.6);
    }),
  },
  {
    id: '3-4',
    name: 'たいこで ぽん',
    mochi: ['shiro', 'yomogi', 'shiro', 'sakura'],
    stars: [24000, 35000],
    hint: 'たいこに あてると はねかえるよ',
    layout: buildStage((b) => {
      // 屋根と壁に守られて、正面からも上からも届かない。奥の太鼓ではね返して、裏から当てる
      b.wall(11, 1.2, 2.5);
      b.tanuki('mame', 12.4);
      b.tanuki('mame', 13.6);
      b.shelf(12.2, 3.6, 3);
      b.tanuki('chibi', 11.6);
      b.drum(18.2, 3.2, Math.PI / 2 + 0.25);
    }),
  },
  {
    id: '3-5',
    name: 'おやぶんの おしろ',
    mochi: ['shiro', 'sakura', 'yomogi', 'yaki', 'anko'],
    stars: [55000, 65000],
    layout: buildStage((b) => {
      b.tanuki('kabuto', 9);
      b.gate('wood', 9, 2.5, 2, 'stone');
      b.wall(15, 7, 1);
      b.box('stone', 12, 1, 2);
      b.firework(12);
      b.box('stone', 18, 1, 2);
      b.firework(18);
      b.tanuki('oyabun', 15);
      b.gate('wood', 15, 4.5, 2.5, 'stone');
      b.tanuki('kasa', 15);
      b.gate('wood', 15, 3, 1.5);
      b.roof('wood', 15, 3.5, 1.4);
    }),
  },
];
