/**
 * 「きょうの おだい」。
 *
 * いつものステージに、いつもと違う決まりや顔ぶれで挑戦する。日替わりで、クリアするとスタンプがもらえる。
 * どのおだいもクリアできることを、記録した攻略手順（dailySolutions.json）で確かめている。
 */
import { dayNumber } from '../core/calendar';
import type { DateKey } from '../core/calendar';
import type { MochiKind } from '../game/mochi';
import { findStage } from '../game/stages/index';
import type { StageDef, StageId, StageRule } from '../game/stages/types';

/** 特別な決まりの種類。 */
export type TwistId = 'big' | 'moon' | 'bouncy' | 'team';

/** 特別な決まり。 */
export interface Twist {
  readonly name: string;
  readonly text: string;
  readonly rule: StageRule;
}

/** 特別な決まりの一覧。 */
export const TWISTS: Readonly<Record<TwistId, Twist>> = {
  big: { name: 'でっかい もちうさ', text: 'おもちを たべすぎて おおきく なっちゃった！', rule: { size: 1.6 } },
  moon: { name: 'つきの じゅうりょく', text: 'からだが かるい！ ふわーっと とおくまで とぶよ', rule: { gravity: 0.5 } },
  bouncy: { name: 'ぽよんぽよん', text: 'スーパーボールみたいに よく はねるよ', rule: { bounce: 0.9 } },
  team: { name: 'とくべつ チーム', text: 'いつもと ちがう なかまで ちょうせん！', rule: {} },
};

/** 1 つのおだい。 */
export interface Challenge {
  readonly stage: StageId;
  readonly twist: TwistId;
  readonly mochi: readonly MochiKind[];
}

/** おだいの一覧。1 日に 1 つずつ進み、最後まで行ったら最初に戻る。 */
export const CHALLENGES: readonly Challenge[] = [
  { stage: '1-2', twist: 'big', mochi: ['shiro', 'shiro'] },
  { stage: '5-1', twist: 'big', mochi: ['shiro', 'sakura'] },
  { stage: '2-2', twist: 'moon', mochi: ['shiro', 'sakura', 'shiro'] },
  { stage: '3-1', twist: 'team', mochi: ['shiro', 'sakura', 'shiro'] },
  { stage: '6-1', twist: 'team', mochi: ['kabo', 'shiro', 'kurumi'] },
  { stage: '4-2', twist: 'bouncy', mochi: ['shiro', 'shiro', 'shiro', 'shiro'] },
  { stage: '1-5', twist: 'team', mochi: ['anko', 'anko', 'anko'] },
  { stage: '7-1', twist: 'big', mochi: ['warabi', 'sakura', 'shiro'] },
  { stage: '2-5', twist: 'big', mochi: ['yaki', 'yaki'] },
  { stage: '3-3', twist: 'moon', mochi: ['yaki', 'yomogi', 'yaki', 'shiro'] },
  { stage: '8-1', twist: 'moon', mochi: ['yaki', 'yomogi', 'anko', 'shiro'] },
  { stage: '4-1', twist: 'big', mochi: ['shiro', 'sakura'] },
  { stage: '1-4', twist: 'team', mochi: ['kurumi', 'yomogi', 'yaki'] },
  { stage: '9-1', twist: 'bouncy', mochi: ['shiro', 'shiro', 'shiro', 'shiro'] },
  { stage: '2-1', twist: 'bouncy', mochi: ['shiro', 'shiro', 'shiro', 'shiro'] },
  { stage: '3-5', twist: 'big', mochi: ['anko', 'yaki', 'yomogi'] },
  { stage: '10-1', twist: 'team', mochi: ['kabo', 'kashiwa', 'mitarashi', 'warabi'] },
  { stage: '4-4', twist: 'big', mochi: ['shiro', 'shiro', 'yomogi', 'shiro'] },
  { stage: '1-3', twist: 'team', mochi: ['kurumi', 'kurumi', 'shiro'] },
  { stage: '5-2', twist: 'moon', mochi: ['kabo', 'anko', 'shiro'] },
  { stage: '2-3', twist: 'big', mochi: ['yomogi', 'yaki', 'shiro'] },
  { stage: '3-2', twist: 'team', mochi: ['yaki', 'yaki', 'sakura'] },
  { stage: '6-3', twist: 'big', mochi: ['shiro', 'sakura', 'yomogi'] },
  { stage: '4-3', twist: 'big', mochi: ['kurumi', 'kurumi', 'shiro', 'kurumi'] },
  { stage: '1-1', twist: 'team', mochi: ['kurumi', 'anko'] },
  { stage: '7-5', twist: 'team', mochi: ['kabo', 'mitarashi', 'kabo', 'anko', 'yaki'] },
  { stage: '2-4', twist: 'moon', mochi: ['anko', 'yomogi', 'shiro'] },
  { stage: '3-4', twist: 'bouncy', mochi: ['shiro', 'sakura', 'shiro'] },
  { stage: '8-3', twist: 'bouncy', mochi: ['shiro', 'shiro', 'yomogi'] },
  { stage: '4-5', twist: 'big', mochi: ['sakura', 'yaki', 'kurumi', 'anko'] },
  { stage: '1-2', twist: 'moon', mochi: ['yaki', 'sakura', 'shiro'] },
  { stage: '9-4', twist: 'big', mochi: ['shiro', 'yomogi', 'shiro'] },
  { stage: '2-2', twist: 'team', mochi: ['yaki', 'yaki', 'yaki'] },
  { stage: '3-1', twist: 'big', mochi: ['shiro', 'shiro'] },
  { stage: '10-2', twist: 'bouncy', mochi: ['shiro', 'shiro', 'shiro', 'shiro'] },
  { stage: '4-2', twist: 'team', mochi: ['sakura', 'sakura', 'sakura'] },
  { stage: '1-5', twist: 'bouncy', mochi: ['shiro', 'sakura', 'yomogi', 'shiro'] },
  { stage: '5-4', twist: 'team', mochi: ['mitarashi', 'kabo', 'warabi', 'shiro'] },
  { stage: '2-5', twist: 'team', mochi: ['sakura', 'yomogi', 'sakura', 'yomogi'] },
  { stage: '3-2', twist: 'big', mochi: ['yomogi', 'shiro', 'anko'] },
  { stage: '6-4', twist: 'big', mochi: ['anko', 'shiro', 'anko'] },
  { stage: '4-1', twist: 'moon', mochi: ['yaki', 'yaki'] },
];

/** その日のおだい。 */
export function challengeOf(date: DateKey): Challenge {
  return CHALLENGES[dayNumber(date) % CHALLENGES.length]!;
}

/** おだいを、遊べるステージにする。 */
export function challengeStage({ stage, twist, mochi }: Challenge): StageDef {
  const { id, stars, layout, rule } = findStage(stage);
  // 海の中や月の上では、その世界の体の軽さも残す
  return { id, stars, layout, mochi, name: 'きょうの おだい', hint: TWISTS[twist].text, rule: { ...rule, ...TWISTS[twist].rule } };
}
