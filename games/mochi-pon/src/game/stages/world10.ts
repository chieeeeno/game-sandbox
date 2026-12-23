/** 10 番目の世界「まんまる おつきさま」。体がふわりと軽く、小さな星が引きよせる。これまでの仕掛けも集まる。最後は大王。 */
import { buildStage } from './builder';
import type { StageDef, StageRule } from './types';

/** 月の上では、体が半分くらいの重さになる。 */
const MOON: StageRule = { gravity: 0.55 };

/** お月さまのステージ。 */
export const WORLD_10: readonly StageDef[] = [
  {
    id: '10-1',
    name: 'ふわっと つきめん',
    mochi: ['shiro', 'sakura', 'yomogi', 'shiro'],
    stars: [26500, 36000],
    hint: 'おつきさまの うえは からだが とっても かるい！',
    rule: MOON,
    layout: buildStage((b) => {
      b.tanuki('mame', 9.6);
      b.gate('crystal', 9.6, 2.6, 1.8);
      b.tanuki('chibi', 9.6);
      b.hover('uchu', 13, 4.4);
      b.tanuki('mame', 16);
      b.gate('crystal', 16, 2.6, 1.8);
      b.roof('crystal', 16, 2.8, 1.2);
    }),
  },
  {
    id: '10-2',
    name: 'ちいさな ほし',
    mochi: ['shiro', 'yomogi', 'shiro', 'sakura'],
    stars: [24000, 33500],
    hint: 'ちいさな ほしの ちかくを とおると ひきよせられるよ',
    rule: MOON,
    layout: buildStage((b) => {
      b.planet(9.6, 4.6, 1, 4);
      b.hover('uchu', 12, 6.4);
      b.tanuki('mame', 13);
      b.tanuki('mame', 16);
      b.gate('crystal', 16, 2.6, 1.6);
      b.tanuki('chibi', 16);
    }),
  },
  {
    id: '10-3',
    name: 'ほしの うらがわ',
    mochi: ['shiro', 'warabi', 'yomogi', 'kashiwa', 'shiro'],
    stars: [35000, 45000],
    rule: MOON,
    layout: buildStage((b) => {
      b.planet(10.6, 3.4, 1.2, 4.6);
      b.hover('uchu', 12.9, 3.4);
      b.hover('uchu', 10.6, 6);
      b.planet(16, 5.8, 0.9, 3.8);
      b.tanuki('mame', 15.6);
      b.tanuki('chibi', 17);
    }),
  },
  {
    id: '10-4',
    name: 'つきの みやこ',
    mochi: ['shiro', 'kabo', 'mitarashi', 'anko'],
    stars: [34000, 45000],
    rule: MOON,
    layout: buildStage((b) => {
      b.torii(0, 6.6, 4);
      b.torii(0, 14, 8.4, -Math.PI / 2);
      b.wall(11.6, 1, 4);
      b.tanuki('kasa', 13.2);
      b.tanuki('uchu', 15);
      b.beam('crystal', 14.1, 5.8);
      b.wall(16.6, 1, 4);
      b.thunder(9, 7.2);
      b.tanuki('kasa', 9);
      b.gate('crystal', 9, 2.4, 1.6);
    }),
  },
  {
    id: '10-5',
    name: 'だいおうの おおきな ゆめ',
    mochi: ['shiro', 'kabo', 'mitarashi', 'yaki', 'anko', 'kabo'],
    stars: [89500, 99000],
    rule: MOON,
    layout: buildStage((b) => {
      b.planet(9.4, 6.8, 0.7, 3.6);
      b.tanuki('kasa', 9.4);
      b.wall(15, 8, 1);
      b.box('crystal', 11.7, 1, 1.5);
      b.box('crystal', 11.7, 1, 1.5);
      b.tanuki('daio', 15);
      b.gate('stone', 15, 5, 3.2, 'stone');
      b.box('stone', 18.4, 1, 2.6);
      b.firework(18.4);
      b.tanuki('uchu', 13.8);
      b.tanuki('uchu', 16.2);
      b.thunder(15, 8.9);
    }),
  },
];
