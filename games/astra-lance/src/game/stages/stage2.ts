/** ステージ 2「セレスティア軌道艦隊戦」の内容。 */
import { ENEMY_PROFILE, profileAt } from '../../gfx/ships';
import type { StageEvent } from '../director';
import type { StageData } from './types';

/** 甲板の上を飛び抜ける敵戦艦の大きさと位置。 */
export const DREADNOUGHT = {
  /** 船体の中央がある、レール上の距離。 */
  distance: 3760,
  /** レールの中心からの左右のずれ。 */
  x: 56,
  /** レールの中心からの上下のずれ。 */
  y: -66,
  /** 全長。 */
  length: 1000,
  /** 幅。 */
  width: 190,
  /** 高さ。 */
  height: 120,
} as const;

/** 目の前で真っ二つになる敵巡洋艦の位置。 */
export const BREAKING_CRUISER = {
  /** レール上の距離。 */
  distance: 5420,
  /** 爆発が始まる距離。 */
  igniteAt: 4860,
  /** 折れる距離。 */
  breakAt: 5010,
  /** 全長。 */
  length: 420,
} as const;

/**
 * 敵戦艦の甲板の高さを求める。船首を自機に向けているので、奥へ進むほど高くなる。
 * @param along 船首からの割合（0 が船首、1 が船尾）
 * @returns レールの中心を基準にした高さ
 */
export function deckHeight(along: number): number {
  const p = profileAt(ENEMY_PROFILE, along - 0.5);
  return DREADNOUGHT.y + (p.y + p.h * 0.49) * DREADNOUGHT.height;
}

/**
 * 甲板の上に砲台を置く。
 * @param along 船首からの割合
 * @param x レールの中心からの左右の位置
 * @returns 出来事
 */
function deckTurret(along: number, x: number): StageEvent {
  const distance = DREADNOUGHT.distance + (along - 0.5) * DREADNOUGHT.length;
  return { at: distance - 390, type: 'place', kind: 'turret', ahead: 390, x, y: deckHeight(along) + 2.4 };
}

/** ステージ 2 の内容。 */
export const STAGE2: StageData = {
  id: 2,
  title: 'セレスティア軌道艦隊戦',
  codename: 'OPERATION BROKEN CROWN',
  briefing:
    '封鎖された植民惑星セレスティアの上空で、友軍艦隊が無人艦隊の主力と交戦中だ。敵陣を突き抜けて旗艦エレボスへ到達し、指揮系統を断て。',
  cruise: 90,
  railPoints: [
    [0, 0, 0],
    [0, 0, -900],
    [-90, 30, -1700],
    [-60, 10, -2500],
    [0, 0, -3200],
    [0, 0, -4350],
    [80, 40, -5150],
    [60, 0, -5950],
    [0, -20, -6750],
    [0, 0, -7600],
    [0, 0, -8500],
  ],
  events: [
    { at: 40, type: 'radio', lines: [{ from: 'iris', text: '跳躍完了。前方に無人艦隊の主力、友軍艦隊がすでに交戦中です！' }] },
    { at: 420, type: 'wave', wave: { kind: 'fighter', count: 5, pattern: 'approach', formation: 'vee', y: 3, z: 92, hold: 4.5, spacing: 13 } },
    { at: 560, type: 'radio', lines: [{ from: 'gald', text: 'こりゃ派手な歓迎だ。友軍の射線に入るなよ！' }] },
    { at: 900, type: 'wave', wave: { kind: 'drone', count: 8, pattern: 'sweep', formation: 'wall', side: -1, y: 4, z: 88, hold: 2.2, spacing: 12 } },
    { at: 1240, type: 'wave', wave: { kind: 'lancer', count: 3, pattern: 'dive', formation: 'vee', y: 2, spacing: 16 } },
    { at: 1560, type: 'pickup', kind: 'missile', x: -7, y: 4 },
    { at: 1620, type: 'wave', wave: { kind: 'fighter', count: 6, pattern: 'overtake', formation: 'ring', side: 1, y: 3, z: 94, hold: 4, spacing: 13 } },
    { at: 1700, type: 'radio', lines: [{ from: 'sena', text: '味方の巡洋艦の間を抜けるよ。敵を引き離して！' }] },
    { at: 2060, type: 'wave', wave: { kind: 'gunship', count: 1, pattern: 'hover', formation: 'line', x: 4, y: 5, z: 108, hold: 8 } },
    { at: 2100, type: 'wave', wave: { kind: 'lancer', count: 2, pattern: 'sweep', formation: 'line', side: -1, y: 0, z: 84, hold: 2.4, spacing: 22 } },
    { at: 2620, type: 'pickup', kind: 'repair', x: 5, y: -2 },
    { at: 2700, type: 'wave', wave: { kind: 'drone', count: 9, pattern: 'weave', formation: 'column', side: -1, y: 3 } },
    { at: 2940, type: 'checkpoint' },
    { at: 2960, type: 'radio', lines: [{ from: 'iris', text: '敵戦艦の甲板をかすめて抜けます。右の艦橋にぶつからないで！' }] },
    deckTurret(0.12, -12),
    deckTurret(0.2, 30),
    deckTurret(0.27, 2),
    deckTurret(0.36, -26),
    deckTurret(0.42, 16),
    deckTurret(0.52, -8),
    deckTurret(0.6, -30),
    deckTurret(0.66, 6),
    deckTurret(0.88, -22),
    deckTurret(0.94, 4),
    { at: 3420, type: 'wave', wave: { kind: 'fighter', count: 4, pattern: 'approach', formation: 'line', x: -4, y: 5, z: 90, hold: 3.6, spacing: 11 } },
    { at: 3980, type: 'pickup', kind: 'power', x: -9, y: 3 },
    { at: 4380, type: 'wave', wave: { kind: 'lancer', count: 4, pattern: 'hover', formation: 'wall', y: 4, z: 92, hold: 4, spacing: 20 } },
    { at: 4400, type: 'radio', lines: [{ from: 'sena', text: 'まだ追ってくる。しつこいな……！' }] },
    { at: 4740, type: 'wave', wave: { kind: 'drone', count: 6, pattern: 'overtake', formation: 'ring', side: 1, y: 2, z: 84, hold: 3, spacing: 12 } },
    { at: BREAKING_CRUISER.igniteAt, type: 'cue', cue: 'ignite' },
    { at: BREAKING_CRUISER.igniteAt + 10, type: 'radio', lines: [{ from: 'gald', text: '前の巡洋艦、折れるぞ！裂け目に飛び込め！' }] },
    { at: BREAKING_CRUISER.breakAt, type: 'cue', cue: 'break' },
    { at: 5080, type: 'place', kind: 'mine', ahead: 330, x: -11, y: -4 },
    { at: 5110, type: 'place', kind: 'mine', ahead: 330, x: 10, y: 5 },
    { at: 5150, type: 'place', kind: 'mine', ahead: 330, x: -3, y: 7 },
    { at: 5560, type: 'pickup', kind: 'repair', x: 0, y: 2 },
    { at: 5620, type: 'wave', wave: { kind: 'fighter', count: 6, pattern: 'dive', formation: 'wall', y: 3, spacing: 14 } },
    { at: 5980, type: 'wave', wave: { kind: 'gunship', count: 2, pattern: 'approach', formation: 'line', y: 4, z: 116, hold: 8, spacing: 34 } },
    { at: 6060, type: 'radio', lines: [{ from: 'iris', text: '攻撃機 2 機、ミサイルに警戒を！撃ち落とすか、回避してください。' }] },
    { at: 6500, type: 'wave', wave: { kind: 'drone', count: 10, pattern: 'rise', formation: 'ring', y: 3, z: 94, hold: 4, spacing: 12 } },
    { at: 6860, type: 'pickup', kind: 'power', x: 7, y: 4 },
    { at: 6900, type: 'wave', wave: { kind: 'lancer', count: 4, pattern: 'overtake', formation: 'vee', side: -1, y: 4, z: 92, hold: 4, spacing: 17 } },
    { at: 7260, type: 'wave', wave: { kind: 'fighter', count: 7, pattern: 'approach', formation: 'wall', y: 3, z: 98, hold: 4, spacing: 13 } },
    { at: 7600, type: 'pickup', kind: 'repair', x: -3, y: 0 },
    { at: 7640, type: 'radio', lines: [{ from: 'nyx', text: '人類の航路は、我々が管理する。退去せよ。' }] },
    { at: 7900, type: 'radio', lines: [{ from: 'iris', text: '旗艦エレボスを捕捉。……大きい、これまでの艦とは桁が違います。' }] },
    { at: 8130, type: 'checkpoint' },
    { at: 8140, type: 'boss' },
  ],
  boss: 'erebus',
  bossName: 'エレボス',
  bossTitle: '無人艦隊旗艦・超弩級戦艦',
  bossRadio: [
    { from: 'iris', text: '艦橋は防御膜で守られています。まず 2 基の発生器を壊してください！' },
    { from: 'gald', text: '艦首の主砲には近づくな。光ったら全力で横へ逃げろ！' },
  ],
  arenaRadius: 540,
  music: 'stage2',
  bossMusic: 'boss',
  clearRadio: [
    { from: 'iris', text: '旗艦の撃沈を確認！無人艦隊の統制が崩れています！' },
    { from: 'gald', text: '空が、広くなったな。……さあ、残るは親玉だけだ。' },
  ],
};
