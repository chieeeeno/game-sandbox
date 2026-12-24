/** もちうさに着せる「おめかし」と、もらうための条件。 */

/** おめかしの種類。 */
export type OutfitId =
  | 'ribbon' | 'santa' | 'straw' | 'glasses' | 'flower' | 'scarf' | 'ninja' | 'wizard' | 'kitsune' | 'headphone' | 'leaf' | 'crown'
  | 'acorn' | 'ghost' | 'shell' | 'towel' | 'thunder' | 'space' | 'moon';

/** これまでの成果。おめかしがもらえるかは、これだけで決まる。 */
export interface Progress {
  /** 集めた星の数。 */
  readonly stars: number;
  /** いちばん長く続いた「れんさ」。 */
  readonly chain: number;
  /** 「きょうの おだい」のスタンプの数。 */
  readonly stamps: number;
}

/** おめかし。 */
export interface Outfit {
  readonly id: OutfitId;
  readonly name: string;
  /** もらえる条件。goal は、その成果がいくつになればよいか。 */
  readonly need: { readonly of: keyof Progress; readonly goal: number };
}

/** おめかしの一覧。もらいやすい順に並べる。 */
export const OUTFITS: readonly Outfit[] = [
  { id: 'ribbon', name: 'あかい リボン', need: { of: 'stars', goal: 3 } },
  { id: 'santa', name: 'サンタぼうし', need: { of: 'stars', goal: 6 } },
  { id: 'straw', name: 'むぎわらぼうし', need: { of: 'stars', goal: 10 } },
  { id: 'kitsune', name: 'きつねの おめん', need: { of: 'stamps', goal: 1 } },
  { id: 'glasses', name: 'まるめがね', need: { of: 'stars', goal: 15 } },
  { id: 'ninja', name: 'にんじゃの はちがね', need: { of: 'chain', goal: 4 } },
  { id: 'flower', name: 'はなかんむり', need: { of: 'stars', goal: 21 } },
  { id: 'scarf', name: 'しましま マフラー', need: { of: 'stars', goal: 28 } },
  { id: 'headphone', name: 'ヘッドホン', need: { of: 'stamps', goal: 5 } },
  { id: 'wizard', name: 'まほうの ぼうし', need: { of: 'stars', goal: 36 } },
  { id: 'leaf', name: 'たぬきの はっぱ', need: { of: 'stars', goal: 46 } },
  { id: 'crown', name: 'きんの おうかん', need: { of: 'stars', goal: 60 } },
  { id: 'acorn', name: 'どんぐりぼうし', need: { of: 'stars', goal: 72 } },
  { id: 'ghost', name: 'おばけの ずきん', need: { of: 'chain', goal: 5 } },
  { id: 'shell', name: 'しんじゅの かみかざり', need: { of: 'stars', goal: 85 } },
  { id: 'towel', name: 'ゆあがり てぬぐい', need: { of: 'stamps', goal: 10 } },
  { id: 'thunder', name: 'かみなり カツラ', need: { of: 'stars', goal: 100 } },
  { id: 'space', name: 'うちゅう ヘルメット', need: { of: 'stars', goal: 122 } },
  { id: 'moon', name: 'つきの かんむり', need: { of: 'stars', goal: 150 } },
];

/** 名前からおめかしを探す。知らない名前なら undefined。 */
export function findOutfit(id: unknown): Outfit | undefined {
  return OUTFITS.find((outfit) => outfit.id === id);
}

/** もらえているか。 */
export function isOwned({ need }: Outfit, progress: Progress): boolean {
  return progress[need.of] >= need.goal;
}

/** 前にはなく、今回新しくもらえたおめかし。 */
export function newlyOwned(before: Progress, after: Progress): Outfit[] {
  return OUTFITS.filter((outfit) => !isOwned(outfit, before) && isOwned(outfit, after));
}

/** 条件を言葉にする。 */
export function describeNeed({ need }: Outfit): string {
  switch (need.of) {
    case 'stars':
      return `ほし ${need.goal}こ`;
    case 'chain':
      return `${need.goal}れんさ`;
    case 'stamps':
      return `スタンプ ${need.goal}こ`;
  }
}

/** 次にもらえる、星のおめかし。結果の画面で「あと何個」と知らせるのに使う。 */
export function nextStarOutfit(stars: number): { readonly outfit: Outfit; readonly left: number } | null {
  const outfit = OUTFITS.filter(({ need }) => need.of === 'stars' && need.goal > stars).sort((a, b) => a.need.goal - b.need.goal)[0];
  return outfit ? { outfit, left: outfit.need.goal - stars } : null;
}
