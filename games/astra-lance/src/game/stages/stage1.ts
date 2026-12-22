/** ステージ 1「ヘリオドール小惑星帯」の内容。 */
import type { StageData } from './types';

/** 小惑星の内部を通る区間の始まり。 */
export const CAVE_FROM = 3720;
/** 小惑星の内部を通る区間の終わり。 */
export const CAVE_TO = 4560;

/** 砲台を載せる岩の位置（レール上の距離・左右・上下・半径）。 */
export const TURRET_ROCKS = [
  { distance: 2060, x: 33, y: -24, radius: 15 },
  { distance: 2150, x: -34, y: -22, radius: 16 },
  { distance: 2250, x: 31, y: -25, radius: 15 },
  { distance: 5680, x: -33, y: -23, radius: 15 },
  { distance: 5760, x: 34, y: -24, radius: 16 },
] as const;

/** ステージ 1 の内容。 */
export const STAGE1: StageData = {
  id: 1,
  title: 'ヘリオドール小惑星帯',
  codename: 'OPERATION EMBER GATE',
  briefing:
    '無人艦隊を操る中枢「ニュクス」は、要塞タルタロスにいる。最短の道は、ガス惑星ヘリオドールを囲む小惑星帯だ。艦が通れるよう、敵の哨戒網を突破して進路を開け。',
  cruise: 76,
  railPoints: [
    [0, 0, 0],
    [0, 0, -700],
    [130, 25, -1400],
    [70, -45, -2200],
    [-190, -70, -3000],
    [-260, 20, -3700],
    [-170, 70, -4400],
    [10, 90, -5100],
    [170, 40, -5900],
    [120, 0, -6700],
    [0, 0, -7500],
  ],
  events: [
    { at: 60, type: 'radio', lines: [{ from: 'iris', text: 'アルゴー管制、イリスです。ランス隊の発艦を確認しました。' }] },
    { at: 130, type: 'hint', hint: 'move' },
    { at: 330, type: 'radio', lines: [{ from: 'sena', text: '前方に偵察機。気づかれる前に落とすよ。' }] },
    { at: 360, type: 'wave', wave: { kind: 'drone', count: 4, pattern: 'hover', formation: 'line', y: 2, z: 78, hold: 5, spacing: 13 } },
    { at: 430, type: 'hint', hint: 'fire' },
    { at: 860, type: 'wave', wave: { kind: 'drone', count: 5, pattern: 'sweep', formation: 'vee', side: 1, y: 4, z: 82, hold: 1.4 } },
    { at: 1130, type: 'wave', wave: { kind: 'drone', count: 7, pattern: 'approach', formation: 'ring', y: 1, z: 92, hold: 6, spacing: 13 } },
    { at: 1180, type: 'hint', hint: 'missile' },
    { at: 1200, type: 'radio', lines: [{ from: 'gald', text: '数が多いときはミサイルだ。まとめて捉えて、一気に放て！' }] },
    { at: 1620, type: 'pickup', kind: 'power', x: -8, y: 3 },
    { at: 1660, type: 'wave', wave: { kind: 'fighter', count: 3, pattern: 'overtake', formation: 'vee', side: -1, y: 3, z: 88, hold: 3.6, spacing: 14 } },
    { at: 1690, type: 'radio', lines: [{ from: 'sena', text: '後ろから戦闘機！追い抜いてくる！' }] },
    ...TURRET_ROCKS.slice(0, 3).map(
      (rock) =>
        ({
          at: rock.distance - 360,
          type: 'place',
          kind: 'turret',
          ahead: 360,
          x: rock.x,
          y: rock.y + rock.radius * 0.88,
        }) as const,
    ),
    { at: 2180, type: 'hint', hint: 'roll' },
    { at: 2200, type: 'radio', lines: [{ from: 'iris', text: '敵の弾は、回避機動で弾き返せます。落ち着いて。' }] },
    { at: 2330, type: 'wave', wave: { kind: 'fighter', count: 4, pattern: 'dive', formation: 'line', y: 3, spacing: 13 } },
    { at: 2660, type: 'wave', wave: { kind: 'drone', count: 7, pattern: 'weave', formation: 'column', side: 1, y: 2 } },
    { at: 2900, type: 'pickup', kind: 'missile', x: 9, y: -2 },
    ...[
      [-10, 3],
      [8, -4],
      [0, 6],
      [-4, -6],
      [13, 4],
      [-14, -2],
    ].map(([x, y], i) => ({ at: 2820 + i * 34, type: 'place', kind: 'mine', ahead: 300, x: x!, y: y! }) as const),
    { at: 3180, type: 'radio', lines: [{ from: 'gald', text: 'でかいのが来たぞ。攻撃機だ、ミサイルを叩き込め！' }] },
    { at: 3200, type: 'wave', wave: { kind: 'gunship', count: 1, pattern: 'approach', formation: 'line', y: 3, z: 104, hold: 8 } },
    { at: 3260, type: 'wave', wave: { kind: 'drone', count: 4, pattern: 'rise', formation: 'line', y: 5, z: 84, hold: 4, spacing: 18 } },
    { at: 3640, type: 'checkpoint' },
    { at: 3660, type: 'radio', lines: [{ from: 'iris', text: 'この先は小惑星の内部を抜けます。壁の砲台に注意してください。' }] },
    { at: CAVE_FROM + 20, type: 'place', kind: 'turret', ahead: 220, x: 29, y: -4, roll: Math.PI / 2 },
    { at: CAVE_FROM + 60, type: 'place', kind: 'turret', ahead: 260, x: -29, y: 3, roll: -Math.PI / 2 },
    { at: CAVE_FROM + 90, type: 'wave', wave: { kind: 'drone', count: 5, pattern: 'approach', formation: 'ring', y: 0, z: 90, hold: 4, spacing: 9 } },
    { at: CAVE_FROM + 200, type: 'place', kind: 'turret', ahead: 270, x: 0, y: 25, roll: Math.PI },
    { at: CAVE_FROM + 260, type: 'place', kind: 'turret', ahead: 290, x: 28, y: 2, roll: Math.PI / 2 },
    { at: CAVE_FROM + 380, type: 'place', kind: 'mine', ahead: 260, x: -7, y: -3 },
    { at: CAVE_FROM + 400, type: 'place', kind: 'mine', ahead: 270, x: 9, y: 4 },
    { at: CAVE_TO + 30, type: 'radio', lines: [{ from: 'gald', text: 'ひゅう、こいつは絶景だ。仕事中じゃなきゃ、一杯やるんだがな。' }] },
    { at: 4760, type: 'wave', wave: { kind: 'fighter', count: 5, pattern: 'overtake', formation: 'vee', side: 1, y: 4, z: 92, hold: 4, spacing: 13 } },
    { at: 5080, type: 'pickup', kind: 'repair', x: 6, y: 2 },
    { at: 5140, type: 'wave', wave: { kind: 'lancer', count: 2, pattern: 'dive', formation: 'line', y: 2, spacing: 20 } },
    { at: 5160, type: 'radio', lines: [{ from: 'sena', text: '速いのが混じってる。迎撃機だ、気をつけて。' }] },
    ...TURRET_ROCKS.slice(3).map(
      (rock) =>
        ({
          at: rock.distance - 340,
          type: 'place',
          kind: 'turret',
          ahead: 340,
          x: rock.x,
          y: rock.y + rock.radius * 0.88,
        }) as const,
    ),
    { at: 5480, type: 'wave', wave: { kind: 'lancer', count: 2, pattern: 'hover', formation: 'line', y: 5, z: 90, hold: 4.4, spacing: 28 } },
    { at: 5820, type: 'wave', wave: { kind: 'gunship', count: 1, pattern: 'rise', formation: 'line', x: -6, y: 4, z: 104, hold: 8 } },
    { at: 5900, type: 'wave', wave: { kind: 'fighter', count: 4, pattern: 'sweep', formation: 'vee', side: -1, y: 6, z: 86, hold: 1.8 } },
    { at: 6320, type: 'pickup', kind: 'power', x: -5, y: -3 },
    { at: 6360, type: 'wave', wave: { kind: 'drone', count: 9, pattern: 'approach', formation: 'wall', y: 2, z: 96, hold: 4.4, spacing: 12 } },
    { at: 6680, type: 'wave', wave: { kind: 'fighter', count: 4, pattern: 'dive', formation: 'vee', y: 3, spacing: 12 } },
    { at: 6960, type: 'pickup', kind: 'repair', x: 0, y: 0 },
    { at: 7060, type: 'radio', lines: [{ from: 'iris', text: '前方に大型の熱源……待ってください、小惑星が動いています！' }] },
    { at: 7300, type: 'checkpoint' },
    { at: 7310, type: 'boss' },
  ],
  boss: 'python',
  bossName: 'ピュトン',
  bossTitle: '無人採掘機改修型・機械蛇',
  bossRadio: [
    { from: 'gald', text: '採掘用の機械を兵器に変えやがったのか！' },
    { from: 'iris', text: '胴体の冷却核が弱点です。すべて壊せば、頭部の装甲が開きます。' },
  ],
  arenaRadius: 430,
  music: 'stage1',
  bossMusic: 'boss',
  clearRadio: [
    { from: 'iris', text: '目標の沈黙を確認。進路が開きました。' },
    { from: 'sena', text: '……ふう。いい腕だね、隊長。' },
  ],
};
