/** 相棒になったパンの、せりふ。性格に合わせて言い方を変える。 */
import type { BreadKind } from './breads';

/** 1 種類ぶんのせりふ。 */
export interface Voice {
  /** スキルを出すとき。 */
  readonly skill: string;
  /** 準備の画面で選ばれたとき。小さな画面でも横に収まるように、10 文字まで。 */
  readonly hello: string;
  /** 題名の画面でつつかれたとき。順番に言う。 */
  readonly poke: readonly [string, string];
  /** 最高記録を出したとき。結果の見出しになるので、10 文字まで。 */
  readonly best: string;
  /** 遊び終わったとき。これも 10 文字まで。 */
  readonly done: string;
}

/** すべてのせりふ。 */
export const VOICES: Readonly<Record<BreadKind, Voice>> = {
  tsuna: { skill: 'にゃにゃにゃーっ！', hello: 'がんばる にゃ！', poke: ['つまみぐい してないにゃ！', 'なでても いいにゃ'], best: 'すごい にゃー！', done: 'おつかれ にゃ' },
  moka: { skill: 'チョコ どばーっ！', hello: 'のんびり いこうねえ', poke: ['チョコチップ たべる？', 'ふわあ… いい におい'], best: 'やったねえ！', done: 'いい しごと！' },
  piyo: { skill: 'ぴよぴよ ボーム！', hello: 'はやおき したよ！', poke: ['ぴよっ！', 'おひさま だいすき！'], best: 'さいこう ぴよ！', done: 'たのしい ぴよ' },
  miru: { skill: 'ぴょーんと いくよ！', hello: 'いっしょに あそぼ？', poke: ['おみみ さわる？', 'もっと なでて〜'], best: 'だいすきー！', done: 'また あそぼ？' },
  kame: { skill: 'ゆっくりで いいよ〜', hello: 'あわてない〜', poke: ['…ん？ よんだ？', 'こうらは サクサクだよ'], best: 'すごいねえ〜', done: 'ひとやすみ〜' },
  berry: { skill: 'つるーん！', hello: 'すべって いこう！', poke: ['ひんやり きもちいい', 'おなかで すべるよ！'], best: 'ひゃっほー！', done: 'いい すべり！' },
  panta: { skill: 'みんな パンタに なあれ！', hello: 'ささより パンだよ', poke: ['なまえに パンが いるんだ', 'ごまあん つめたて！'], best: 'パンダふる！', done: 'おかわり！' },
  hot: { skill: 'ケチャップ ぜんかい！', hello: 'よんだ？ よんだ？', poke: ['わんっ！', 'おさんぽ いく？'], best: 'やった わん！', done: 'もう いっかい！' },
  kon: { skill: 'おおきく なあれ！', hello: 'こんがり やけたよ', poke: ['はちみつ かけて〜', 'コンコン！'], best: 'さすが だね！', done: 'こんがり！' },
  leo: { skill: 'がおーーっ！', hello: 'みんなで わけよう', poke: ['ちぎって いいよ', 'がおー！ びっくりした？'], best: 'おうさま きぶん！', done: 'よく がんばった' },
  wani: { skill: 'いただき まーす！', hello: 'サクサク いくぞ', poke: ['たべちゃうぞ〜', '81そう なんだ'], best: 'まんぷく だ！', done: 'ごちそうさま' },
  korone: { skill: 'ゆめの なかへ…', hello: 'むにゃ… いくよ', poke: ['すう… すう…', 'ひつじが 1ぴき…'], best: 'ゆめ みたい！', done: 'むにゃ… おつかれ' },
};
