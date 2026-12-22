/** 始まりと終わりのお話。絵本のように、絵と短い文を順にめくる。 */
import { mochiImage, tanukiImage } from '../art/portrait';
import { dangoPileArt } from '../art/props';
import { toDataUrl } from '../art/svg';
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
  readonly scene: 'day' | 'night';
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

/** 終わりのお話。 */
export const ENDING: (stars: number, max: number) => readonly StoryPage[] = (stars, max) => [
  { scene: 'day', text: 'やったね！ おだんごを ぜんぶ とりかえしたよ！', actors: [{ image: mochiImage('sakura', 'happy'), x: 15, height: 40 }, { image: mochiImage('shiro', 'happy'), x: 33, height: 43, bottom: 22 }, dango(54, 54), { image: mochiImage('yomogi', 'happy'), x: 74, height: 41, bottom: 22 }, { image: mochiImage('yaki', 'happy'), x: 90, height: 40 }] },
  { scene: 'night', text: 'まめだぬきも はんせい したみたい。さいごは みんなで いただきます！', actors: [{ image: tanukiImage('oyabun', 'laugh'), x: 18, height: 60 }, { image: mochiImage('anko', 'happy'), x: 41, height: 42 }, dango(60, 44), { image: mochiImage('shiro', 'happy'), x: 77, height: 40 }, { image: tanukiImage('chibi', 'laugh'), x: 92, height: 36 }] },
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
