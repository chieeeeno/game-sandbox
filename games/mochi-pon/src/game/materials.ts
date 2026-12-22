/** 積み木の素材。 */

/** 素材の種類。 */
export type MaterialId = 'wood' | 'ice' | 'stone' | 'snow' | 'sand' | 'melon';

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
};
