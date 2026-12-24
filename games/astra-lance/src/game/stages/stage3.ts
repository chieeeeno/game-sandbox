/** ステージ 3「要塞タルタロス」の内容。 */
import type { StageEvent } from '../director';
import type { StageData } from './types';

/** 通路をふさぐ仕掛けの種類。 */
export type HazardKind =
  /** 斜めに渡された太い梁。 */
  | 'beam'
  /** 閉まりかけの扉。すき間を通り抜ける。 */
  | 'gate'
  /** 回転する棒。 */
  | 'rotor'
  /** 並んだレーザー。1 か所だけ空いている。 */
  | 'laser'
  /** 上下から伸び縮みする柱。 */
  | 'piston';

/** 仕掛けの指定。 */
export interface HazardSpec {
  /** レール上の距離。 */
  readonly distance: number;
  /** 種類。 */
  readonly kind: HazardKind;
  /** 傾き（ラジアン）。 */
  readonly angle: number;
  /** すき間や中心のずれ。 */
  readonly offset: number;
}

/** 要塞の入口の距離。 */
export const PORT_DISTANCE = 3000;
/** 入口の手前にある谷の始まりの距離。 */
export const CANYON_FROM = 2240;
/** 内部の通路が終わる距離。 */
export const TUNNEL_TO = 7815;

/** 突入するときの仕掛け。 */
export const ASSAULT_HAZARDS: readonly HazardSpec[] = [
  { distance: 3330, kind: 'beam', angle: 0, offset: -9 },
  { distance: 3450, kind: 'beam', angle: Math.PI / 2, offset: 10 },
  { distance: 3680, kind: 'gate', angle: 0, offset: -8 },
  { distance: 3960, kind: 'rotor', angle: 0, offset: 0 },
  { distance: 4230, kind: 'laser', angle: 0, offset: 1 },
  { distance: 4380, kind: 'laser', angle: Math.PI / 2, offset: -1 },
  { distance: 4640, kind: 'piston', angle: 0, offset: 0 },
  { distance: 4900, kind: 'gate', angle: Math.PI / 2, offset: 4 },
  { distance: 5120, kind: 'beam', angle: 0.6, offset: 0 },
  { distance: 5520, kind: 'rotor', angle: 1, offset: 0 },
  { distance: 5700, kind: 'gate', angle: 0, offset: 9 },
  { distance: 5960, kind: 'laser', angle: 0, offset: -1 },
  { distance: 6080, kind: 'laser', angle: 0, offset: 1 },
  { distance: 6330, kind: 'piston', angle: Math.PI / 2, offset: 0 },
  { distance: 6560, kind: 'beam', angle: -0.6, offset: 0 },
  { distance: 6700, kind: 'gate', angle: 0, offset: -10 },
  { distance: 6980, kind: 'rotor', angle: 0.5, offset: 0 },
  { distance: 7130, kind: 'rotor', angle: 2, offset: 0 },
  { distance: 7300, kind: 'laser', angle: Math.PI / 2, offset: 0 },
  { distance: 7450, kind: 'piston', angle: 0, offset: 0 },
  { distance: 7660, kind: 'gate', angle: 0, offset: 0 },
];

/** 脱出するときの仕掛け。速いので、間隔を広く取る。 */
export const ESCAPE_HAZARDS: readonly HazardSpec[] = [
  { distance: 640, kind: 'beam', angle: 0, offset: 8 },
  { distance: 960, kind: 'gate', angle: 0, offset: -8 },
  { distance: 1320, kind: 'beam', angle: 0.7, offset: 0 },
  { distance: 1660, kind: 'gate', angle: Math.PI / 2, offset: -3 },
  { distance: 2020, kind: 'beam', angle: Math.PI / 2, offset: -8 },
  { distance: 2360, kind: 'piston', angle: 0, offset: 0 },
  { distance: 2720, kind: 'gate', angle: 0, offset: 9 },
  { distance: 3080, kind: 'beam', angle: -0.7, offset: 0 },
  { distance: 3420, kind: 'rotor', angle: 0, offset: 0 },
  { distance: 3800, kind: 'gate', angle: 0, offset: -6 },
  { distance: 4160, kind: 'beam', angle: 0, offset: -8 },
  { distance: 4460, kind: 'gate', angle: Math.PI / 2, offset: 4 },
];

/** 脱出路が要塞の外へ出る距離。 */
export const ESCAPE_PORT_DISTANCE = 5035;

/**
 * 通路の壁に砲台を置く。
 * @param at 現れるきっかけの距離
 * @param side どの壁か
 * @param shift 壁に沿ったずれ
 * @returns 出来事
 */
function wallTurret(at: number, side: 'left' | 'right' | 'top' | 'bottom', shift: number): StageEvent {
  const place = {
    left: { x: -28, y: shift, roll: -Math.PI / 2 },
    right: { x: 28, y: shift, roll: Math.PI / 2 },
    top: { x: shift, y: 20, roll: Math.PI },
    bottom: { x: shift, y: -20, roll: 0 },
  }[side];
  return { at, type: 'place', kind: 'turret', ahead: 330, ...place };
}

/** ステージ 3 の内容。 */
export const STAGE3: StageData = {
  id: 3,
  title: '要塞タルタロス',
  codename: 'OPERATION LAST LANCE',
  briefing:
    '黒い星の縁に浮かぶ要塞タルタロス。その最深部に、すべての無人機を操る中枢「ニュクス」がある。内部へ突入して中枢を破壊し、生きて帰れ。',
  cruise: 96,
  railPoints: [
    [0, 0, 0],
    [0, 16, -900],
    [0, 0, -1700],
    [0, 0, -2400],
    [0, 0, -3000],
    [0, 0, -3400],
    [120, -40, -4000],
    [200, -160, -4700],
    [60, -240, -5400],
    [-120, -200, -6100],
    [-160, -80, -6800],
    [-80, 0, -7400],
    [0, 0, -8000],
  ],
  events: [
    { at: 40, type: 'radio', lines: [{ from: 'iris', text: '要塞タルタロスを視認。黒い星を背に、こちらを待ち構えています。' }] },
    { at: 330, type: 'wave', wave: { kind: 'lancer', count: 4, pattern: 'approach', formation: 'vee', y: 3, z: 94, hold: 4.4, spacing: 17 } },
    { at: 600, type: 'radio', lines: [{ from: 'nyx', text: '警告する。ここより先に、人類の未来はない。' }] },
    { at: 760, type: 'wave', wave: { kind: 'gunship', count: 2, pattern: 'hover', formation: 'line', y: 4, z: 116, hold: 9, spacing: 36 } },
    { at: 900, type: 'radio', lines: [{ from: 'gald', text: 'お前の決めることじゃないさ。行くぞ、隊長！' }] },
    { at: 1240, type: 'wave', wave: { kind: 'drone', count: 10, pattern: 'sweep', formation: 'wall', side: 1, y: 4, z: 92, hold: 2, spacing: 12 } },
    { at: 1500, type: 'pickup', kind: 'missile', x: 7, y: 3 },
    { at: 1600, type: 'wave', wave: { kind: 'fighter', count: 7, pattern: 'overtake', formation: 'ring', side: -1, y: 4, z: 96, hold: 4.4, spacing: 13 } },
    { at: 1980, type: 'wave', wave: { kind: 'lancer', count: 3, pattern: 'dive', formation: 'line', y: 2, spacing: 18 } },
    { at: 2120, type: 'pickup', kind: 'repair', x: -6, y: 0 },
    { at: 2180, type: 'checkpoint' },
    { at: 2190, type: 'radio', lines: [{ from: 'sena', text: '外壁の谷に入る。砲台だらけ……でも、ここしか道がない。' }] },
    { at: CANYON_FROM - 300, type: 'place', kind: 'turret', ahead: 360, x: -46, y: -6, roll: -Math.PI / 2 },
    { at: CANYON_FROM - 220, type: 'place', kind: 'turret', ahead: 360, x: 46, y: 8, roll: Math.PI / 2 },
    { at: CANYON_FROM - 100, type: 'place', kind: 'turret', ahead: 360, x: -46, y: 12, roll: -Math.PI / 2 },
    { at: CANYON_FROM, type: 'place', kind: 'turret', ahead: 360, x: 46, y: -10, roll: Math.PI / 2 },
    { at: CANYON_FROM + 90, type: 'place', kind: 'turret', ahead: 360, x: -46, y: 0, roll: -Math.PI / 2 },
    { at: CANYON_FROM + 170, type: 'place', kind: 'turret', ahead: 360, x: 46, y: 4, roll: Math.PI / 2 },
    { at: 2420, type: 'wave', wave: { kind: 'drone', count: 6, pattern: 'approach', formation: 'ring', y: 1, z: 92, hold: 3.4, spacing: 11 } },
    { at: PORT_DISTANCE - 150, type: 'radio', lines: [{ from: 'iris', text: '搬入口が開いています！内部へ突入してください！' }] },
    { at: PORT_DISTANCE - 40, type: 'cue', cue: 'inside' },
    wallTurret(3060, 'right', 3),
    wallTurret(3180, 'left', -4),
    { at: 3480, type: 'wave', wave: { kind: 'drone', count: 5, pattern: 'approach', formation: 'ring', y: 0, z: 92, hold: 4, spacing: 9 } },
    wallTurret(3740, 'top', 4),
    wallTurret(3830, 'bottom', -6),
    { at: 4060, type: 'pickup', kind: 'power', x: 6, y: -3 },
    { at: 4120, type: 'wave', wave: { kind: 'fighter', count: 3, pattern: 'approach', formation: 'line', y: 1, z: 94, hold: 5, spacing: 12 } },
    wallTurret(4400, 'left', 2),
    wallTurret(4420, 'right', 2),
    { at: 4700, type: 'wave', wave: { kind: 'lancer', count: 2, pattern: 'approach', formation: 'line', y: 2, z: 92, hold: 5, spacing: 18 } },
    { at: 5150, type: 'pickup', kind: 'repair', x: 0, y: 3 },
    { at: 5200, type: 'checkpoint' },
    { at: 5210, type: 'radio', lines: [{ from: 'nyx', text: '理解できない。なぜ、壊されると知って進むのか。' }] },
    { at: 5300, type: 'wave', wave: { kind: 'gunship', count: 1, pattern: 'approach', formation: 'line', y: 1, z: 108, hold: 9 } },
    wallTurret(5560, 'top', -5),
    wallTurret(5640, 'bottom', 5),
    { at: 5840, type: 'wave', wave: { kind: 'drone', count: 7, pattern: 'approach', formation: 'wall', y: 1, z: 96, hold: 4.4, spacing: 9 } },
    wallTurret(6120, 'left', 0),
    wallTurret(6240, 'right', -3),
    { at: 6420, type: 'pickup', kind: 'missile', x: -6, y: 2 },
    { at: 6460, type: 'wave', wave: { kind: 'fighter', count: 4, pattern: 'approach', formation: 'vee', y: 1, z: 94, hold: 5, spacing: 10 } },
    { at: 6800, type: 'radio', lines: [{ from: 'sena', text: '反応が近い。この奥に、ニュクスがいる。' }] },
    { at: 7000, type: 'wave', wave: { kind: 'lancer', count: 3, pattern: 'approach', formation: 'line', y: 1, z: 94, hold: 5, spacing: 14 } },
    wallTurret(7120, 'top', 0),
    wallTurret(7240, 'bottom', 4),
    { at: 7320, type: 'pickup', kind: 'repair', x: 4, y: -2 },
    { at: 7400, type: 'pickup', kind: 'power', x: -4, y: 2 },
    { at: 7600, type: 'radio', lines: [{ from: 'iris', text: '中枢の部屋です。ランス隊、これで終わらせましょう。' }] },
    { at: 7895, type: 'checkpoint' },
    { at: 7905, type: 'boss' },
  ],
  boss: 'nyx',
  bossName: 'ニュクス・コア',
  bossTitle: '無人艦隊統合中枢',
  bossRadio: [
    { from: 'nyx', text: '私は、争いを終わらせるために作られた。人類がいなければ、争いは起きない。' },
    { from: 'iris', text: '輪に付いた 6 つの制御ノードを壊してください。中枢が姿を現すはずです！' },
  ],
  arenaRadius: 262,
  music: 'stage3',
  bossMusic: 'final',
  escape: {
    cruise: 168,
    limit: 36,
    finishAt: ESCAPE_PORT_DISTANCE + 1400,
    music: 'escape',
    railPoints: [
      [0, 0, -7960],
      [140, 60, -7300],
      [250, 130, -6500],
      [180, 210, -5700],
      [40, 170, -4900],
      [0, 60, -4200],
      [0, 0, -3600],
      [0, 0, -2950],
      [0, 0, -2300],
      [0, 30, -1400],
      [0, 70, -500],
    ],
    events: [
      { at: 20, type: 'radio', lines: [{ from: 'iris', text: '要塞が崩壊を始めました！全速で脱出してください！' }] },
      { at: 1100, type: 'radio', lines: [{ from: 'gald', text: '後ろを見るな、前だけ見て飛べ！' }] },
      { at: 2300, type: 'pickup', kind: 'repair', x: 3, y: 2 },
      { at: 2500, type: 'radio', lines: [{ from: 'sena', text: '出口はもうすぐ。……一緒に帰るよ！' }] },
      { at: ESCAPE_PORT_DISTANCE - 420, type: 'radio', lines: [{ from: 'iris', text: '光が見えます！そのまま、まっすぐ！' }] },
      { at: ESCAPE_PORT_DISTANCE - 30, type: 'cue', cue: 'outside' },
    ],
  },
  clearRadio: [
    { from: 'iris', text: '要塞タルタロスの崩壊を確認。……ランス隊、全機の帰還信号を受信しました！' },
    { from: 'sena', text: '終わったんだね。' },
    { from: 'gald', text: 'よし、帰ったら一杯やろう。今度は全員でな。' },
  ],
};
