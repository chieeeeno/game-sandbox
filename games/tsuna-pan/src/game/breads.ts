/** どうぶつパンの種類と、それぞれの必殺スキル。 */

/** パンの種類。 */
export type BreadKind = 'tsuna' | 'moka' | 'piyo' | 'miru' | 'kame' | 'berry' | 'panta' | 'hot' | 'kon' | 'leo' | 'wani' | 'korone';

/** 必殺スキル。 */
export type SkillId = 'punch' | 'river' | 'eggs' | 'hops' | 'freeze' | 'slide' | 'convert' | 'zigzag' | 'giant' | 'mix' | 'roar' | 'bite';

/** 見た目の色合い。似た色のパンが、同時に出ないようにする。 */
export type Tone = 'orange' | 'brown' | 'yellow' | 'pink' | 'green' | 'blue' | 'white' | 'red' | 'teal';

/** 1 種類のパン。 */
export interface Bread {
  readonly name: string;
  readonly animal: string;
  /** もとになったパン。 */
  readonly bread: string;
  readonly text: string;
  readonly tone: Tone;
  readonly skill: {
    readonly id: SkillId;
    readonly name: string;
    readonly text: string;
    /** 使えるようになるまでに、自分のパンをいくつ消すか。 */
    readonly need: number;
  };
  /** レシピの値段（コイン）。0 なら初めから持っている。 */
  readonly price: number;
}

/** すべてのパン。 */
export const BREADS: Readonly<Record<BreadKind, Bread>> = {
  tsuna: {
    name: 'ツナ', animal: 'ねこ', bread: 'ツナパン', tone: 'orange', price: 0,
    text: 'パンやさんの かんばんねこ。ツナマヨが だいすきで つい つまみぐい',
    skill: { id: 'punch', name: 'ねこパンチ', text: 'まんなかを まるく けす', need: 14 },
  },
  moka: {
    name: 'モカ', animal: 'くま', bread: 'チョコパン', tone: 'brown', price: 0,
    text: 'のんびりやの くま。ポケットは いつも チョコチップで いっぱい',
    skill: { id: 'river', name: 'チョコの かわ', text: 'よこ いちれつを けす', need: 13 },
  },
  piyo: {
    name: 'ピヨ', animal: 'ひよこ', bread: 'クリームパン', tone: 'yellow', price: 0,
    text: 'カスタードの たまごから うまれた。はやおきが とくい',
    skill: { id: 'eggs', name: 'たまごボム', text: 'ボムを つくる', need: 15 },
  },
  miru: {
    name: 'ミル', animal: 'うさぎ', bread: 'いちごミルクパン', tone: 'pink', price: 0,
    text: 'ふわふわの おみみは やきたての あかし。あまえんぼう',
    skill: { id: 'hops', name: 'ぴょんぴょん ジャンプ', text: 'あちこちで はねて けす', need: 14 },
  },
  kame: {
    name: 'カメロン', animal: 'かめ', bread: 'メロンパン', tone: 'green', price: 0,
    text: 'こうらが サクサクの メロンパン。なにごとも マイペース',
    skill: { id: 'freeze', name: 'のんびり タイム', text: 'じかんを とめる', need: 15 },
  },
  berry: {
    name: 'ベリー', animal: 'ペンギン', bread: 'ブルーベリーパン', tone: 'blue', price: 300,
    text: 'ひんやりした たなが おきにいり。おなかで すべるのが じまん',
    skill: { id: 'slide', name: 'つるーん スライド', text: 'ななめに すべって けす', need: 13 },
  },
  panta: {
    name: 'パンタ', animal: 'パンダ', bread: 'ごまあんパン', tone: 'white', price: 500,
    text: 'なまえに 「パン」が はいっているのが ほこり。ささより パン',
    skill: { id: 'convert', name: 'パンダ だらけ', text: 'ほかの パンを パンタに かえる', need: 16 },
  },
  hot: {
    name: 'ホット', animal: 'いぬ', bread: 'ホットドッグ', tone: 'red', price: 700,
    text: 'おみみは ジューシーな ソーセージ。よばれると すぐ はしってくる',
    skill: { id: 'zigzag', name: 'ケチャップ アート', text: 'ギザギザに けす', need: 13 },
  },
  kon: {
    name: 'コン', animal: 'きつね', bread: 'フレンチトースト', tone: 'orange', price: 1000,
    text: 'こんがり きつねいろ。はちみつを かけると しっぽが ゆれる',
    skill: { id: 'giant', name: 'おおきく なあれ', text: 'かごの なかの コンが おおきくなる', need: 15 },
  },
  leo: {
    name: 'レオ', animal: 'ライオン', bread: 'ちぎりパン', tone: 'orange', price: 1400,
    text: 'たてがみは もちもちの ちぎりパン。みんなに わけてくれる やさしい おうさま',
    skill: { id: 'roar', name: 'がおー！', text: 'いちばん おおい パンを ぜんぶ けす', need: 16 },
  },
  wani: {
    name: 'クロワニ', animal: 'わに', bread: 'クロワッサン', tone: 'teal', price: 1900,
    text: 'せなかは 81そうの サクサクきじ。おおきな くちで ひとくちに たべる',
    skill: { id: 'bite', name: 'ばっくん', text: 'したの ほうを がぶっと けす', need: 14 },
  },
  korone: {
    name: 'コロネ', animal: 'ひつじ', bread: 'チョココロネ', tone: 'white', price: 2500,
    text: 'つのの なかは チョコクリーム。かぞえると みんな ねむくなる',
    skill: { id: 'mix', name: 'ゆめみる ひつじ', text: 'ちがう パンとも つながる', need: 17 },
  },
};

/** 図鑑に並べる順。 */
export const BREAD_KINDS = Object.keys(BREADS) as readonly BreadKind[];

/** 初めから持っているパン。 */
export const STARTERS = BREAD_KINDS.filter((kind) => BREADS[kind].price === 0);
