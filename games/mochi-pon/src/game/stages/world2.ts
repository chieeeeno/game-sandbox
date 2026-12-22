/** 2 つめの世界「おつきみの おか」。石・花火・つりがねと、ヤキの技が出てくる。 */
import { buildStage } from './builder';
import type { StageDef } from './types';

/** お月見の丘のステージ。 */
export const WORLD_2: readonly StageDef[] = [
  {
    id: '2-1',
    name: 'よるの いしがき',
    mochi: ['yomogi', 'shiro', 'shiro', 'shiro'],
    stars: [25000, 35000],
    layout: buildStage((b) => {
      b.wall(13.5, 7, 2);
      b.box('stone', 10.5, 1, 0.5);
      b.tanuki('mame', 12.25);
      b.gate('wood', 12.25, 2.5, 1.5);
      b.tanuki('mame', 15.25);
      b.gate('wood', 15.25, 2.5, 1.5, 'stone');
      b.tanuki('chibi', 15.25);
    }),
  },
  {
    id: '2-2',
    name: 'はなび どーん',
    mochi: ['shiro', 'shiro', 'sakura'],
    stars: [34000, 44500],
    hint: 'はなびだまに あてると だいばくはつ！',
    layout: buildStage((b) => {
      // 左の花火は手前の家だけに届く。奥の家は、もう 1 発いる
      b.tanuki('kasa', 9.5);
      b.gate('stone', 9.5, 2.5, 2, 'wood');
      b.firework(9.5);
      b.wall(16, 5, 1);
      b.tanuki('kasa', 15);
      b.post('stone', 14, 2);
      b.post('stone', 16, 2);
      b.tanuki('chibi', 17.2);
      b.beam('wood', 15, 2.5);
      b.firework(15);
      b.gate('wood', 15, 2.5, 1.5);
      b.tanuki('chibi', 15);
    }),
  },
  {
    id: '2-3',
    name: 'ぷくっと やきもち',
    mochi: ['yaki', 'yaki', 'shiro'],
    stars: [26000, 35000],
    hint: 'ヤキは おすと ふくらんで はじけるよ',
    layout: buildStage((b) => {
      b.box('stone', 10, 1, 2);
      b.tanuki('mame', 11.5);
      b.box('stone', 13, 1, 2);
      b.tanuki('kasa', 14.5);
      b.box('stone', 16, 1, 2);
      b.beam('stone', 11.5, 2.9);
      b.beam('stone', 14.5, 2.9);
      b.tanuki('chibi', 14.5);
    }),
  },
  {
    id: '2-4',
    name: 'おてらの かね',
    mochi: ['yomogi', 'shiro', 'yaki'],
    stars: [18500, 26500],
    hint: 'かねを おとしてみよう',
    layout: buildStage((b) => {
      b.box('stone', 10, 1, 1);
      b.box('stone', 10, 1, 1);
      b.tanuki('kabuto', 12.5);
      const beam = b.gate('wood', 12.5, 4, 5);
      b.bell(beam, 0.5);
      b.roof('wood', 12.5, 4.5, 1.4);
      b.tanuki('mame', 17);
      b.gate('stone', 17, 2.5, 1.5, 'wood');
    }),
  },
  {
    id: '2-5',
    name: 'つきみやぐら',
    mochi: ['shiro', 'yomogi', 'sakura', 'yaki'],
    stars: [38000, 48000],
    layout: buildStage((b) => {
      b.wall(14, 5, 1);
      b.firework(14);
      b.gate('stone', 14, 4, 2, 'stone');
      b.tanuki('kasa', 14);
      b.gate('wood', 14, 3.5, 2);
      b.tanuki('chibi', 13.5);
      b.tanuki('chibi', 14.5);
      b.gate('wood', 14, 3, 1.5);
      b.roof('wood', 14, 3.5, 1.4);
      b.tanuki('kabuto', 9.5);
      b.gate('wood', 9.5, 2.5, 2, 'stone');
    }),
  },
];
