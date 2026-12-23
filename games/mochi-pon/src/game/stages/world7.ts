/** 7 つめの世界「りゅうぐうの うみ」。さんご・泡の柱・くらげと、ワラビの技が出てくる。海の中なので、体が少し軽い。最後は乙姫さま。 */
import { buildStage } from './builder';
import type { StageDef, StageRule } from './types';

/** 海の中では、ゆっくり落ちる。 */
const WATER: StageRule = { gravity: 0.8 };

/** 竜宮の海のステージ。 */
export const WORLD_7: readonly StageDef[] = [
  {
    id: '7-1',
    name: 'さんごの もり',
    mochi: ['shiro', 'sakura', 'yomogi', 'shiro'],
    stars: [32500, 43500],
    hint: 'うみの なかは からだが かるい！ ふわっと とぶよ',
    rule: WATER,
    layout: buildStage((b) => {
      b.tanuki('sakana', 9.8);
      b.gate('coral', 9.8, 2.6, 1.7);
      b.tanuki('chibi', 9.8);
      b.box('coral', 13, 1.2, 1.6);
      b.box('coral', 13, 0.9, 1.2);
      b.tanuki('chibi', 13);
      b.tanuki('sakana', 16.2);
      b.gate('coral', 16.2, 2.6, 1.7);
      b.roof('coral', 16.2, 2.8, 1.2);
    }),
  },
  {
    id: '7-2',
    name: 'ぷるるん ワラビ',
    mochi: ['warabi', 'warabi', 'shiro', 'warabi'],
    stars: [21500, 31000],
    hint: 'ワラビは おすと もういちど はねるよ。おちたあとでも だいじょうぶ',
    rule: WATER,
    layout: buildStage((b) => {
      // 段々になった岩。落ちた所から、次の段へはね上がれる
      b.wall(9.4, 2.4, 1);
      b.tanuki('sakana', 9.4);
      b.wall(12.4, 2.4, 2.4);
      b.tanuki('mame', 12.4);
      b.wall(15.6, 2.8, 4);
      b.tanuki('sakana', 15);
      b.tanuki('chibi', 16.3);
    }),
  },
  {
    id: '7-3',
    name: 'あわの エレベーター',
    mochi: ['shiro', 'warabi', 'sakura', 'shiro'],
    stars: [25500, 35000],
    hint: 'あわに のって うえへ いこう！',
    rule: WATER,
    layout: buildStage((b) => {
      b.bubbles(8.8, 2.6, 9, 14);
      // 泡で持ち上がった先に、さんごの塔が立っている
      b.tanuki('sakana', 13.6);
      b.gate('coral', 13.6, 2.8, 1.7);
      b.tanuki('mame', 13.6);
      b.gate('coral', 13.6, 2.6, 1.5);
      b.tanuki('sakana', 13.6);
      b.wall(17, 2, 3.4);
      b.tanuki('chibi', 17);
    }),
  },
  {
    id: '7-4',
    name: 'くらげの おさんぽ',
    mochi: ['shiro', 'yomogi', 'warabi', 'sakura'],
    stars: [25000, 35000],
    hint: 'くらげの あたまは ぷるんと はねるよ',
    rule: WATER,
    layout: buildStage((b) => {
      b.kurage(8.4, 0.8, 0.1);
      b.wall(11.4, 1.4, 1.4);
      b.tanuki('chibi', 11.4);
      b.tanuki('sakana', 13.6);
      b.box('coral', 15, 0.7, 0.7);
      b.tanuki('mame', 16.2);
      // 奥のくらげではね返すと、裏から当たる
      b.kurage(18.3, 2.4, Math.PI / 2 + 0.1);
    }),
  },
  {
    id: '7-5',
    name: 'おとひめさまの おしろ',
    mochi: ['shiro', 'warabi', 'yaki', 'yomogi', 'anko'],
    stars: [69000, 80000],
    rule: WATER,
    layout: buildStage((b) => {
      b.tanuki('sakana', 10);
      b.gate('coral', 10, 2.4, 1.7);
      b.wall(15.2, 7.4, 1);
      b.tanuki('otohime', 15.2);
      b.box('coral', 12.2, 1, 1.4);
      b.box('coral', 12.2, 1, 1.4);
      b.box('stone', 18.4, 0.9, 2.8);
      b.kurage(8, 6.6, -0.35);
      b.gate('coral', 15.2, 4.4, 2.6, 'stone');
      b.tanuki('sakana', 14.4);
      b.tanuki('sakana', 16);
      b.gate('coral', 15.2, 4, 1.6);
      b.roof('coral', 15.2, 4.2, 1.4);
    }),
  },
];
