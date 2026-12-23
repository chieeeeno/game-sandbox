/** お話。始まりと終わりと、新しい世界へ入るとき。絵本のように、絵と短い文を順にめくる。 */
import { blockArt } from '../art/blocks';
import type { MochiFace, TanukiFace } from '../art/characters';
import { mochiImage, tanukiImage } from '../art/portrait';
import { postcardImage } from '../art/postcard';
import { balloonArt, dangoPileArt, fireworkArt, spoutArt, toriiArt } from '../art/props';
import { toDataUrl } from '../art/svg';
import type { MochiKind } from '../game/mochi';
import type { WorldId } from '../game/stages/types';
import type { TanukiKind } from '../game/tanuki';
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
  /** 背景にする世界。 */
  readonly scene: WorldId;
  readonly text: string;
  readonly actors: readonly Actor[];
}

const mochi = (kind: MochiKind, face: MochiFace, x: number, height: number, bottom?: number): Actor => ({ image: mochiImage(kind, face), x, height, ...(bottom === undefined ? {} : { bottom }) });
const tanuki = (kind: TanukiKind, face: TanukiFace, x: number, height: number): Actor => ({ image: tanukiImage(kind, face), x, height });
const dango = (x: number, height: number): Actor => ({ image: toDataUrl(dangoPileArt(), 320), x, height, still: true });
const firework = (x: number, height: number, bottom: number): Actor => ({ image: toDataUrl(fireworkArt(), 160), x, height, bottom });
const balloon = (hue: number, x: number, height: number, bottom: number): Actor => ({ image: toDataUrl(balloonArt(hue), 200), x, height, bottom });
const melon = (x: number, height: number): Actor => ({ image: toDataUrl(blockArt('melon', { form: 'ball', r: 0.7 }, 0), 220), x, height, still: true });
const torii = (x: number, height: number): Actor => ({ image: toDataUrl(toriiArt(0), 220), x, height, bottom: 6, still: true });
const spout = (x: number, height: number): Actor => ({ image: toDataUrl(spoutArt(), 200), x, height, bottom: 8, still: true });

/** 始まりのお話。 */
export const OPENING: () => readonly StoryPage[] = () => [
  { scene: 2, text: 'もちうさたちが おつきみの おだんごを つくりました', actors: [mochi('shiro', 'happy', 20, 46), dango(50, 58), mochi('sakura', 'happy', 80, 44)] },
  { scene: 2, text: 'ところが まめだぬきたちが もっていって しまったのです！', actors: [tanuki('kasa', 'laugh', 24, 54), dango(52, 46), tanuki('mame', 'idle', 79, 48)] },
  { scene: 1, text: 'パチンコで とんで おだんごを とりかえそう！', actors: [mochi('yaki', 'power', 17, 42), mochi('yomogi', 'power', 40, 44, 24), mochi('shiro', 'power', 62, 48), mochi('anko', 'happy', 86, 46)] },
];

/** 新しい世界に入るときのお話。 */
export const CHAPTERS: Readonly<Partial<Record<WorldId, () => readonly StoryPage[]>>> = {
  2: () => [
    { scene: 2, text: 'たぬきたちは おだんごを かかえて おつきみの おかへ にげこんだ！', actors: [tanuki('chibi', 'scared', 17, 36), tanuki('mame', 'scared', 41, 48), dango(64, 40), tanuki('kasa', 'laugh', 86, 50)] },
    { scene: 2, text: 'よるの おかは はなびだまで いっぱい。うまく つかえば まとめて どーん！', actors: [mochi('yaki', 'power', 20, 46), firework(44, 24, 46), firework(60, 28, 22), mochi('sakura', 'happy', 82, 44)] },
  ],
  3: () => [
    { scene: 3, text: 'こんどは ゆきぐにまで にげちゃった。う〜 さむいけど まけないぞ！', actors: [mochi('shiro', 'strain', 20, 46), mochi('yomogi', 'power', 50, 46), mochi('anko', 'happy', 82, 52)] },
    { scene: 3, text: 'ゆきの おしろで まっていたのは たぬきの おやぶん！', actors: [tanuki('kabuto', 'idle', 17, 46), tanuki('oyabun', 'laugh', 50, 70), tanuki('kabuto', 'idle', 83, 46)] },
  ],
  4: () => [
    { scene: 3, text: 'やったね！ おだんごを とりかえした！ あれれ？ はんぶん たりないよ？', actors: [mochi('sakura', 'ouch', 19, 44), dango(50, 40), mochi('shiro', 'ouch', 81, 46)] },
    { scene: 4, text: 'のこりは おかみさんが なつまつりの はまへ もっていったんだって！', actors: [tanuki('ukiwa', 'laugh', 18, 46), tanuki('okami', 'idle', 50, 68), melon(77, 28), balloon(1, 91, 30, 46)] },
    { scene: 4, text: 'わすれんぼうの クルミも なかまに なった。さあ うみへ いこう！', actors: [mochi('yomogi', 'happy', 17, 42), mochi('kurumi', 'happy', 50, 58), mochi('yaki', 'happy', 83, 42)] },
  ],
  5: () => [
    { scene: 4, text: 'おだんごを ぜんぶ とりかえした！ たぬきたちとも なかなおりして みんなで なつまつり！', actors: [tanuki('oyabun', 'laugh', 14, 50), mochi('sakura', 'happy', 34, 38), dango(53, 44), tanuki('okami', 'laugh', 74, 52), mochi('kurumi', 'happy', 92, 38), balloon(0, 27, 20, 66), balloon(2, 63, 20, 70)] },
    { scene: 2, text: 'その よる たぬきの だいおうが おつきさまを みて いいました。「なんて おおきな おだんごだ！」', actors: [tanuki('mame', 'scared', 16, 40), tanuki('daio', 'laugh', 45, 74)] },
    { scene: 2, text: 'たいへん！ おつきさまが たべられちゃう！ いそいで おいかけよう！', actors: [mochi('shiro', 'power', 20, 46), mochi('yomogi', 'power', 43, 44, 22), mochi('anko', 'power', 66, 50), mochi('sakura', 'ouch', 88, 42)] },
    { scene: 5, text: 'もみじの やまざとで くいしんぼうの カボが なかまに なったよ。でも だいおうの てしたが まちぶせ！', actors: [tanuki('mino', 'laugh', 17, 42), mochi('kabo', 'happy', 50, 60), tanuki('kinoko', 'laugh', 83, 48)] },
  ],
  6: () => [
    { scene: 6, text: 'だいおうは ちかみちの たけやぶへ。なんだか おばけが でそうだよ…', actors: [tanuki('obake', 'idle', 17, 44), mochi('shiro', 'strain', 42, 42), mochi('sakura', 'ouch', 62, 40), tanuki('obake', 'laugh', 86, 48)] },
    { scene: 6, text: 'ふしぎな とりいを くぐると べつの とりいから でてくるんだ。ワープで おどろかせちゃえ！', actors: [torii(17, 74), mochi('yomogi', 'fly', 42, 42, 26), torii(80, 74), tanuki('obake', 'scared', 60, 38)] },
  ],
  7: () => [
    { scene: 6, text: 'おばけたちが おしえてくれた。「おそらへ いきたいなら うみの そこの おとひめさまに きいてごらん」', actors: [tanuki('karakasa', 'laugh', 24, 64), tanuki('obake', 'idle', 54, 44), mochi('shiro', 'happy', 82, 44)] },
    { scene: 7, text: 'うみの なかは からだが ふわふわ。のんびりやの ワラビが なかまに なったよ', actors: [mochi('kabo', 'happy', 17, 40), mochi('warabi', 'happy', 50, 58), mochi('sakura', 'happy', 83, 40)] },
    { scene: 7, text: 'おとひめさまは「わたしと しょうぶして かったら おしえてあげる」だって！', actors: [tanuki('sakana', 'idle', 17, 42), tanuki('otohime', 'idle', 50, 70), tanuki('sakana', 'laugh', 83, 42)] },
  ],
  8: () => [
    { scene: 7, text: 'おとひめさま「かざんの おおきな おんせんに のれば くもの うえまで ひとっとびよ」', actors: [mochi('shiro', 'happy', 18, 42), tanuki('otohime', 'laugh', 50, 68), mochi('warabi', 'happy', 82, 42)] },
    { scene: 8, text: 'ゆけむりの まちで たびびとの ミタラシが なかまに なった。ねばねばパワーで ひきよせるぞ！', actors: [tanuki('oke', 'idle', 17, 46), mochi('mitarashi', 'idle', 50, 60), tanuki('oke', 'laugh', 83, 46)] },
    { scene: 8, text: 'おおきな おんせんの ばんにんは ちからじまんの あかおに！', actors: [mochi('yomogi', 'power', 17, 40), tanuki('oni', 'idle', 52, 74), mochi('anko', 'power', 85, 44)] },
  ],
  9: () => [
    { scene: 8, text: 'ぷしゅーっ！ おおきな おんせんに のって おそらへ とびだした！', actors: [spout(50, 88), mochi('shiro', 'fly', 28, 40, 40), mochi('kabo', 'fly', 50, 44, 54), mochi('warabi', 'fly', 73, 40, 34)] },
    { scene: 9, text: 'ここは くもの うえの みやこ。はっぱで とぶ カシワが あんないしてくれるよ', actors: [mochi('mitarashi', 'happy', 17, 40), mochi('kashiwa', 'happy', 50, 60), mochi('sakura', 'happy', 83, 40)] },
    { scene: 9, text: 'かみなりぽんと かぜを おこす てんぐが とおせんぼ！', actors: [tanuki('raijin', 'laugh', 17, 46), tanuki('tengu', 'idle', 51, 70), tanuki('raijin', 'idle', 85, 46)] },
  ],
  10: () => [
    { scene: 9, text: 'てんぐが うちわを ひとふり。びゅーん！ おつきさままで とんでいけ〜！', actors: [tanuki('tengu', 'laugh', 20, 62), mochi('shiro', 'fly', 50, 40, 36), mochi('kashiwa', 'fly', 70, 42, 50), mochi('yaki', 'fly', 88, 38, 32)] },
    { scene: 10, text: 'まにあった！ だいおうは おおきな フォークを もって いまにも「いただきま〜す！」', actors: [tanuki('uchu', 'idle', 16, 44), tanuki('daio', 'idle', 50, 78), tanuki('uchu', 'laugh', 85, 44)] },
    { scene: 10, text: 'おつきさまは おだんごじゃ ないよ！ みんなの ちからで だいおうを とめよう！', actors: [mochi('kabo', 'power', 13, 40), mochi('sakura', 'power', 32, 38, 24), mochi('shiro', 'power', 50, 50), mochi('warabi', 'power', 69, 38, 24), mochi('mitarashi', 'power', 88, 42)] },
  ],
};

/** 終わりのお話。 */
export const ENDING: (stars: number, max: number) => readonly StoryPage[] = (stars, max) => [
  { scene: 10, text: 'だいおうは やっと きがつきました。「おだんごじゃ なかったのか… みんな ごめんね」', actors: [mochi('shiro', 'happy', 18, 44), tanuki('daio', 'hurt', 50, 74), mochi('sakura', 'happy', 82, 42)] },
  { scene: 10, text: 'はらぺこの だいおうの ために みんなで ぺったん ぺったん。できたての おだんごを どうぞ！', actors: [mochi('anko', 'happy', 13, 42), mochi('yomogi', 'happy', 31, 38, 22), dango(51, 54), tanuki('daio', 'laugh', 78, 72)] },
  { scene: 10, text: 'まんまる おつきさまの うえで まんまる おつきみ。もちうさも たぬきも みんな ともだち！', actors: [tanuki('oni', 'laugh', 11, 46), mochi('kabo', 'happy', 28, 38, 20), tanuki('otohime', 'laugh', 45, 46), mochi('warabi', 'happy', 61, 36, 20), tanuki('tengu', 'laugh', 76, 46), mochi('kashiwa', 'happy', 92, 40)] },
  { scene: 1, text: stars >= max ? `ほしを ${max}こ ぜんぶ あつめた！ きみは もちうさ めいじん！` : `あつめた ほしは ${stars}/${max}こ。ほしを ぜんぶ あつめられるかな？`, actors: [mochi('shiro', 'fly', 28, 54), mochi('sakura', 'fly', 52, 50, 26), mochi('yomogi', 'fly', 76, 52)] },
];

/**
 * お話の画面。
 * @param lastLabel 最後のページのボタンの文字
 * @param onTurn ページをめくるたびに呼ぶ
 * @param onEnd 最後までめくったら呼ぶ
 */
export function storyOverlay(pages: readonly StoryPage[], lastLabel: string, onTurn: () => void, onEnd: () => void): HTMLElement {
  const picture = h('div', { class: 'story-picture' });
  const text = h('p', { class: 'story-text' });
  const buttons = h('div', { class: 'panel-buttons' });
  let index = 0;
  const show = (): void => {
    const page = pages[index]!;
    picture.style.backgroundImage = `url("${postcardImage(page.scene)}")`;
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
