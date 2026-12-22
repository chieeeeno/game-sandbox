/** お話。始まりと終わりと、新しい世界へ入るとき。絵本のように、絵と短い文を順にめくる。 */
import { blockArt } from '../art/blocks';
import { mochiImage, tanukiImage } from '../art/portrait';
import { balloonArt, dangoPileArt, fireworkArt } from '../art/props';
import { toDataUrl } from '../art/svg';
import type { WorldId } from '../game/stages/types';
import { h } from './dom';
import { textButton } from './screens';

/** 1 ページに置く絵。 */
interface Actor {
  readonly image: string;
  /** 横の位置（％）と、高さ（％）。 */
  readonly x: number;
  readonly height: number;
  readonly bottom?: number;
  /** 跳ねさせずに置いておく。 */
  readonly still?: boolean;
  readonly flipped?: boolean;
}

/** 1 ページ。 */
export interface StoryPage {
  readonly scene: 'day' | 'night' | 'snow' | 'beach';
  readonly text: string;
  readonly actors: readonly Actor[];
}

const dango = (x: number, height: number): Actor => ({ image: toDataUrl(dangoPileArt(), 320), x, height, still: true });

/** 始まりのお話。 */
export const OPENING: () => readonly StoryPage[] = () => [
  { scene: 'night', text: 'もちうさたちが おつきみの おだんごを つくりました', actors: [{ image: mochiImage('shiro', 'happy'), x: 20, height: 46 }, dango(50, 58), { image: mochiImage('sakura', 'happy'), x: 80, height: 44 }] },
  { scene: 'night', text: 'ところが まめだぬきたちが もっていって しまったのです！', actors: [{ image: tanukiImage('kasa', 'laugh'), x: 24, height: 54 }, dango(52, 46), { image: tanukiImage('mame', 'idle'), x: 79, height: 48 }] },
  { scene: 'day', text: 'パチンコで とんで おだんごを とりかえそう！', actors: [{ image: mochiImage('yaki', 'power'), x: 17, height: 42 }, { image: mochiImage('yomogi', 'power'), x: 40, height: 44, bottom: 24 }, { image: mochiImage('shiro', 'power'), x: 62, height: 48 }, { image: mochiImage('anko', 'happy'), x: 86, height: 46 }] },
];

const firework = (x: number, height: number, bottom: number): Actor => ({ image: toDataUrl(fireworkArt(), 160), x, height, bottom });
const balloon = (hue: number, x: number, height: number, bottom: number): Actor => ({ image: toDataUrl(balloonArt(hue), 200), x, height, bottom });
const melon = (x: number, height: number): Actor => ({ image: toDataUrl(blockArt('melon', { form: 'ball', r: 0.7 }, 0), 220), x, height, still: true });

/** 新しい世界に入るときのお話。 */
export const CHAPTERS: Readonly<Partial<Record<WorldId, () => readonly StoryPage[]>>> = {
  2: () => [
    { scene: 'night', text: 'たぬきたちは おだんごを かかえて おつきみの おかへ にげこんだ！', actors: [{ image: tanukiImage('chibi', 'scared'), x: 17, height: 36 }, { image: tanukiImage('mame', 'scared'), x: 41, height: 48 }, dango(64, 40), { image: tanukiImage('kasa', 'laugh'), x: 86, height: 50 }] },
    { scene: 'night', text: 'よるの おかは はなびだまで いっぱい。うまく つかえば まとめて どーん！', actors: [{ image: mochiImage('yaki', 'power'), x: 20, height: 46 }, firework(44, 24, 46), firework(60, 28, 22), { image: mochiImage('sakura', 'happy'), x: 82, height: 44 }] },
  ],
  3: () => [
    { scene: 'snow', text: 'こんどは ゆきぐにまで にげちゃった。う〜 さむいけど まけないぞ！', actors: [{ image: mochiImage('shiro', 'strain'), x: 20, height: 46 }, { image: mochiImage('yomogi', 'power'), x: 50, height: 46 }, { image: mochiImage('anko', 'happy'), x: 82, height: 52 }] },
    { scene: 'snow', text: 'ゆきの おしろで まっていたのは たぬきの おやぶん！', actors: [{ image: tanukiImage('kabuto', 'idle'), x: 17, height: 46 }, { image: tanukiImage('oyabun', 'laugh'), x: 50, height: 70 }, { image: tanukiImage('kabuto', 'idle'), x: 83, height: 46 }] },
  ],
  4: () => [
    { scene: 'snow', text: 'やったね！ おだんごを とりかえした！ あれれ？ はんぶん たりないよ？', actors: [{ image: mochiImage('sakura', 'ouch'), x: 19, height: 44 }, dango(50, 40), { image: mochiImage('shiro', 'ouch'), x: 81, height: 46 }] },
    { scene: 'beach', text: 'のこりは おかみさんが なつまつりの はまへ もっていったんだって！', actors: [{ image: tanukiImage('ukiwa', 'laugh'), x: 18, height: 46 }, { image: tanukiImage('okami', 'idle'), x: 50, height: 68 }, melon(77, 28), balloon(1, 91, 30, 46)] },
    { scene: 'beach', text: 'わすれんぼうの クルミも なかまに なった。さあ うみへ いこう！', actors: [{ image: mochiImage('yomogi', 'happy'), x: 17, height: 42 }, { image: mochiImage('kurumi', 'happy'), x: 50, height: 58 }, { image: mochiImage('yaki', 'happy'), x: 83, height: 42 }] },
  ],
};

/** 終わりのお話。 */
export const ENDING: (stars: number, max: number) => readonly StoryPage[] = (stars, max) => [
  { scene: 'beach', text: 'やったね！ おだんごを ぜんぶ とりかえしたよ！', actors: [{ image: mochiImage('sakura', 'happy'), x: 13, height: 38 }, { image: mochiImage('kurumi', 'happy'), x: 32, height: 42, bottom: 22 }, dango(54, 54), { image: mochiImage('yomogi', 'happy'), x: 74, height: 41, bottom: 22 }, { image: mochiImage('yaki', 'happy'), x: 90, height: 38 }] },
  { scene: 'night', text: 'たぬきたちも はんせい したみたい。さいごは みんなで なつまつり！', actors: [{ image: tanukiImage('oyabun', 'laugh'), x: 15, height: 52 }, { image: mochiImage('anko', 'happy'), x: 35, height: 38 }, dango(53, 38), { image: tanukiImage('okami', 'laugh'), x: 73, height: 54 }, { image: tanukiImage('ukiwa', 'laugh'), x: 91, height: 34 }, balloon(0, 28, 20, 66), balloon(2, 62, 20, 70)] },
  { scene: 'day', text: stars >= max ? `ほしを ${max}こ ぜんぶ あつめた！ きみは もちうさ めいじん！` : `あつめた ほしは ${stars}/${max}こ。ほしを ぜんぶ あつめられるかな？`, actors: [{ image: mochiImage('shiro', 'fly'), x: 28, height: 54 }, { image: mochiImage('sakura', 'fly'), x: 52, height: 50, bottom: 26 }, { image: mochiImage('yomogi', 'fly'), x: 76, height: 52 }] },
];

/**
 * お話の画面。
 * @param lastLabel 最後のページのボタンの文字
 * @param onTurn ページをめくるたびに呼ぶ
 * @param onEnd 最後までめくったら呼ぶ
 */
export function storyOverlay(pages: readonly StoryPage[], lastLabel: string, onTurn: () => void, onEnd: () => void): HTMLElement {
  const picture = h('div', {});
  const text = h('p', { class: 'story-text' });
  const buttons = h('div', { class: 'panel-buttons' });
  let index = 0;
  const show = (): void => {
    const page = pages[index]!;
    picture.className = `story-picture is-${page.scene}`;
    picture.replaceChildren(...page.actors.map((actor, i) => {
      const image = h('img', {
        class: `${actor.still ? 'is-still' : ''}${actor.flipped ? ' is-flipped' : ''}`,
        style: `--x:${actor.x}%;--h:${actor.height}%;--b:${actor.bottom ?? 10}%;--d:${i * 130}ms`,
      });
      image.src = actor.image;
      image.alt = '';
      return image;
    }));
    text.textContent = page.text;
    const isLast = index === pages.length - 1;
    buttons.replaceChildren(textButton(isLast ? 'play' : 'next', isLast ? lastLabel : 'つぎへ', 'pink', () => {
      onTurn();
      index++;
      if (index < pages.length) show();
      else onEnd();
    }));
  };
  show();
  return h('div', { class: 'overlay' }, h('div', { class: 'panel story' }, picture, text, buttons));
}
