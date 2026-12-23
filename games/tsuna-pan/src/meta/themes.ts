/** おみせの もようがえ。季節に合わせて変わるほか、コインで買って好きなものを選べる。 */
import type { DateKey } from '../core/calendar';

/** 模様の種類。 */
export type ThemeId = 'asa' | 'sakura' | 'umi' | 'hallo' | 'xmas' | 'hoshi';

/** 選び方。auto は、季節に合わせて変わる。 */
export type ThemeChoice = ThemeId | 'auto';

/** 模様。 */
export interface Theme {
  readonly name: string;
  readonly text: string;
  /** 値段（コイン）。0 なら初めから使える。 */
  readonly price: number;
  /** この間は、買わなくても使える。'月-日' で、両端を含む。 */
  readonly season?: readonly [string, string];
}

/** すべての模様。 */
export const THEMES: Readonly<Record<ThemeId, Theme>> = {
  asa: { name: 'いつもの おみせ', text: 'あさの ひかりが さしこむ まちの パンやさん', price: 0 },
  sakura: { name: 'さくら', text: 'はなびら ひらひら。おはなみの おともに パンは いかが', price: 600, season: ['03-15', '04-20'] },
  umi: { name: 'うみの いえ', text: 'なみの おとを ききながら ひんやり ひとやすみ', price: 600, season: ['07-01', '08-31'] },
  hallo: { name: 'ハロウィン', text: 'おばけも かぼちゃも やきたてパンが だいすき', price: 600, season: ['10-01', '10-31'] },
  xmas: { name: 'クリスマス', text: 'ゆきの まちで ツリーと プレゼントが おでむかえ', price: 600, season: ['12-01', '12-25'] },
  hoshi: { name: 'ほしぞら', text: 'ながれぼしを さがす しずかな よるの パンやさん', price: 900 },
};

/** 並べる順。 */
export const THEME_IDS = Object.keys(THEMES) as readonly ThemeId[];

/** その日の季節の模様。季節の行事がない時期は null。 */
export function seasonOf(date: DateKey): ThemeId | null {
  const day = date.slice(5);
  return THEME_IDS.find((id) => {
    const { season } = THEMES[id];
    return season !== undefined && season[0] <= day && day <= season[1];
  }) ?? null;
}

/** 今使えるか。買ったものと、初めからあるものと、今の季節のもの。 */
export function canUse(id: ThemeId, owned: readonly ThemeId[], date: DateKey): boolean {
  return THEMES[id].price === 0 || owned.includes(id) || seasonOf(date) === id;
}

/** 今日も有効な選び方。季節が過ぎて使えなくなっていたら、おまかせに戻す。 */
export function choiceOn(choice: ThemeChoice, owned: readonly ThemeId[], date: DateKey): ThemeChoice {
  return choice === 'auto' || canUse(choice, owned, date) ? choice : 'auto';
}

/** 選んだものから、今日の模様を決める。 */
export function themeOn(choice: ThemeChoice, owned: readonly ThemeId[], date: DateKey): ThemeId {
  const today = choiceOn(choice, owned, date);
  return today === 'auto' ? seasonOf(date) ?? 'asa' : today;
}
