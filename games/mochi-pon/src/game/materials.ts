/** 積み木の素材。 */

/** 素材の種類。 */
export type MaterialId = 'wood' | 'ice' | 'stone' | 'snow' | 'sand' | 'melon' | 'straw' | 'pumpkin' | 'bamboo' | 'paper' | 'coral' | 'egg' | 'cloud' | 'crystal';

/** 素材の性質。 */
export interface Material {
  /** 画面に出す名前。 */
  readonly name: string;
  /** 1 平方メートルあたりの重さ。 */
  readonly density: number;
  /** すべりにくさ。 */
  readonly friction: number;
  /** はずみやすさ。 */
  readonly restitution: number;
  /** 1 平方メートルの積み木の耐久力。 */
  readonly hp: number;
  /** これ以下の衝撃は無傷。積み重なった重さで壊れないようにする役目もある。 */
  readonly armor: number;
  /** もちうさが突き破ったときに残る勢い（0〜1）。 */
  readonly passThrough: number;
  /** 壊したときの得点。 */
  readonly points: number;
}

/** 素材の一覧。 */
export const MATERIALS: Readonly<Record<MaterialId, Material>> = {
  wood: { name: '木', density: 0.6, friction: 0.65, restitution: 0.08, hp: 6.5, armor: 1.3, passThrough: 0.55, points: 500 },
  ice: { name: '氷', density: 0.55, friction: 0.28, restitution: 0.05, hp: 1.8, armor: 1, passThrough: 0.85, points: 300 },
  stone: { name: '石', density: 1.7, friction: 0.75, restitution: 0.04, hp: 20, armor: 3, passThrough: 0.3, points: 1000 },
  snow: { name: '雪', density: 1.5, friction: 0.8, restitution: 0.02, hp: 26, armor: 4, passThrough: 0.4, points: 700 },
  // 砂は重いのに、もろい。勢いよく当てると突き抜ける
  sand: { name: '砂', density: 1.1, friction: 0.9, restitution: 0, hp: 3.6, armor: 1.2, passThrough: 0.72, points: 300 },
  melon: { name: 'スイカ', density: 1.3, friction: 0.6, restitution: 0.12, hp: 9, armor: 2.6, passThrough: 0.6, points: 1500 },
  // わらは軽くてやわらかい。少しの勢いで、まとめて飛ばせる
  straw: { name: 'わら', density: 0.24, friction: 0.8, restitution: 0.15, hp: 2.4, armor: 0.9, passThrough: 0.8, points: 300 },
  pumpkin: { name: 'かぼちゃ', density: 1.5, friction: 0.7, restitution: 0.1, hp: 11, armor: 2.8, passThrough: 0.55, points: 1500 },
  // 竹はよくしなって、当たった物をはね返す
  bamboo: { name: '竹', density: 0.5, friction: 0.5, restitution: 0.4, hp: 8.5, armor: 1.6, passThrough: 0.5, points: 500 },
  // 障子は、ほとんど勢いを落とさずに突き破れる
  paper: { name: '障子', density: 0.2, friction: 0.6, restitution: 0.02, hp: 0.9, armor: 0.7, passThrough: 0.96, points: 200 },
  coral: { name: 'さんご', density: 0.9, friction: 0.7, restitution: 0.06, hp: 3.4, armor: 1.3, passThrough: 0.66, points: 400 },
  egg: { name: '温泉たまご', density: 1.1, friction: 0.45, restitution: 0.2, hp: 4.5, armor: 1.9, passThrough: 0.7, points: 1500 },
  // 雲はふわふわで、いちばん軽い
  cloud: { name: '雲', density: 0.14, friction: 0.9, restitution: 0.25, hp: 1.3, armor: 0.8, passThrough: 0.93, points: 200 },
  crystal: { name: '月の水晶', density: 0.8, friction: 0.45, restitution: 0.1, hp: 4.2, armor: 1.4, passThrough: 0.62, points: 600 },
};
