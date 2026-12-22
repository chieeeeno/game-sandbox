/** 4 つめの世界「なつまつりの はま」。砂・風船・スイカと、クルミの技が出てくる。最後はおかみさん。 */
import { buildStage } from './builder';
import type { StageDef } from './types';

/** 夏祭りの浜のステージ。 */
export const WORLD_4: readonly StageDef[] = [
  {
    id: '4-1',
    name: 'すなの おしろ',
    mochi: ['shiro', 'sakura', 'yomogi'],
    stars: [27500, 38000],
    layout: buildStage((b) => {
      // 左右の塔と、まんなかの門。砂はもろいので、勢いよく当てると突き抜ける
      for (const x of [10, 16]) {
        b.box('sand', x, 1.4, 1.4);
        b.box('sand', x, 1.4, 1.4);
        b.roof('sand', x, 1.7, 1.3);
      }
      b.tanuki('mame', 12.1);
      b.tanuki('mame', 13.9);
      b.post('sand', 13, 1.6);
      b.gate('sand', 13, 4, 1.6);
      b.tanuki('chibi', 13);
      b.gate('sand', 13, 2.5, 1.5);
      b.roof('sand', 13, 2.6, 1.1);
    }),
  },
  {
    id: '4-2',
    name: 'ふうせん ふわふわ',
    mochi: ['shiro', 'sakura', 'shiro', 'yomogi'],
    stars: [31500, 42500],
    hint: 'ふうせんを わると おちるよ',
    layout: buildStage((b) => {
      b.dangle('chibi', 9.5, 4.6);
      b.raft('wood', 13, 3.2, 3.4);
      b.tanuki('ukiwa', 13);
      b.tanuki('mame', 17);
      b.gate('sand', 17, 2.5, 1.6);
      b.dangle('chibi', 17, 5.4);
    }),
  },
  {
    id: '4-3',
    name: 'くるっと クルミ',
    mochi: ['kurumi', 'kurumi', 'shiro', 'kurumi'],
    stars: [23000, 33000],
    hint: 'クルミは とおりすぎてから おすと くるっと もどってくるよ',
    layout: buildStage((b) => {
      // 正面は石垣、上は屋根。あいているのは奥だけ
      b.wall(9, 1, 2.9);
      b.wall(10.9, 2.8, 0.9);
      b.tanuki('chibi', 10.2);
      b.tanuki('mame', 11.4);
      b.shelf(10.3, 3.6, 3.4);
      b.tanuki('mame', 10);
    }),
  },
  {
    id: '4-4',
    name: 'スイカ ごろごろ',
    mochi: ['shiro', 'shiro', 'yomogi', 'kurumi'],
    stars: [27000, 37000],
    hint: 'ふうせんを わって スイカを おとそう',
    layout: buildStage((b) => {
      // かぶとぽんの真上に、風船でつるしたスイカ
      b.box('stone', 9.1, 0.6, 1.2);
      b.tanuki('kabuto', 10.4);
      b.box('stone', 11.7, 0.6, 1.2);
      b.hangBall('melon', 10.4, 4.6, 0.7);
      // 奥の坂の上にも 1 つ
      b.wall(14.2, 1.4, 2.6);
      b.ball('melon', 14.2, 0.65);
      b.slope(14.9, 17.6, 2.6, 0);
      b.tanuki('mame', 18.3);
    }),
  },
  {
    id: '4-5',
    name: 'おかみさんの おまつり',
    mochi: ['shiro', 'sakura', 'yaki', 'kurumi', 'anko'],
    stars: [65000, 77000],
    layout: buildStage((b) => {
      b.tanuki('ukiwa', 9);
      b.gate('sand', 9, 2.5, 1.7, 'wood');
      // やぐらの下でおかみさんが、上で若い衆が踊っている
      b.wall(15, 7, 1);
      b.box('stone', 12, 1, 2);
      b.firework(12);
      b.box('stone', 18, 1, 2);
      b.firework(18);
      b.tanuki('okami', 15);
      b.gate('wood', 15, 4.5, 2.5, 'stone');
      b.tanuki('kabuto', 15);
      b.gate('wood', 15, 3, 1.6);
      b.dangle('chibi', 11.2, 6.2);
      b.dangle('chibi', 18.6, 6.6);
    }),
  },
];
