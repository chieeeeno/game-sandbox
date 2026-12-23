/** ゲームの中で起きたこと。描画と音は、これを受け取って演出する。 */
import type { Vec } from '../core/math';
import type { Balloon, Block, Drum, Firework, Geyser, Mochi, Tanuki } from './entities';
import type { MaterialId } from './materials';
import type { Ability } from './mochi';

/** ぶつかった相手の種類。音の選び分けに使う。 */
export type Surface = MaterialId | 'ground' | 'tanuki' | 'mochi' | 'drum' | 'bell' | 'firework';

/** 爆発のもと。 */
export type BlastCause = 'firework' | 'puff' | 'stomp' | 'squeeze';

/** 起きたこと。 */
export type GameEvent =
  /** もちうさが飛び出した。 */
  | { readonly type: 'launch'; readonly mochi: Mochi; readonly power: number }
  /** 技を使った。 */
  | { readonly type: 'ability'; readonly mochi: Mochi; readonly ability: Ability }
  /** 何かがぶつかった。strength は 0〜1。 */
  | { readonly type: 'impact'; readonly x: number; readonly y: number; readonly strength: number; readonly surface: Surface; readonly mochi: Mochi | null }
  /** 積み木にひびが入った。 */
  | { readonly type: 'crack'; readonly block: Block }
  /** 積み木が壊れた。 */
  | { readonly type: 'broken'; readonly block: Block; readonly points: number }
  /** たぬきが痛がった。 */
  | { readonly type: 'hurt'; readonly tanuki: Tanuki }
  /** たぬきが葉っぱに戻った。 */
  | { readonly type: 'gone'; readonly tanuki: Tanuki; readonly points: number }
  /** 1 匹のもちうさで、2 ひき以上のたぬきを倒した。count は、その 1 匹で倒した数。 */
  | { readonly type: 'chain'; readonly count: number; readonly x: number; readonly y: number; readonly points: number }
  /** 花火に火がついた。 */
  | { readonly type: 'lit'; readonly firework: Firework }
  /** 爆発した。 */
  | { readonly type: 'blast'; readonly x: number; readonly y: number; readonly radius: number; readonly cause: BlastCause; readonly points: number }
  /** 風船が割れた。 */
  | { readonly type: 'pop'; readonly balloon: Balloon; readonly points: number }
  /** つるしていた物がなくなって、風船が空へ飛んでいった。 */
  | { readonly type: 'drift'; readonly balloon: Balloon }
  /** 太鼓やきのこに当たって、はね返った。 */
  | { readonly type: 'drum'; readonly drum: Drum; readonly strength: number }
  /** 鳥居をくぐって、もう片方の鳥居から出てきた。 */
  | { readonly type: 'warp'; readonly mochi: Mochi; readonly from: Vec; readonly to: Vec }
  /** 温泉が噴き出した。 */
  | { readonly type: 'erupt'; readonly geyser: Geyser }
  /** 雷が、top から bottom の高さまで落ちた。 */
  | { readonly type: 'zap'; readonly x: number; readonly top: number; readonly bottom: number; readonly points: number }
  /** もちうさが消えた。 */
  | { readonly type: 'vanish'; readonly mochi: Mochi }
  /** 次のもちうさの番になった。 */
  | { readonly type: 'next' }
  /** 最後のたぬきがいなくなった。 */
  | { readonly type: 'victory' }
  /** クリアした。spare は残ったもちうさの数。 */
  | { readonly type: 'cleared'; readonly spare: number }
  /** もちうさを使い切ってしまった。 */
  | { readonly type: 'failed' };
