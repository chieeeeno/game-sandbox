/** 世界ごとの見た目の一覧。 */
import type { WorldId } from '../../game/stages/types';
import { AUTUMN } from './autumn';
import { BAMBOO } from './bamboo';
import { HEAVEN } from './heaven';
import type { WorldLook } from './look';
import { LUNAR } from './lunar';
import { MOON } from './moon';
import { OCEAN } from './ocean';
import { SNOW } from './snow';
import { SPRING } from './spring';
import { SUMMER } from './summer';
import { VOLCANO } from './volcano';

/** 世界の番号から、見た目を引く。 */
export const WORLD_LOOKS: Readonly<Record<WorldId, WorldLook>> = {
  1: SPRING, 2: MOON, 3: SNOW, 4: SUMMER, 5: AUTUMN, 6: BAMBOO, 7: OCEAN, 8: VOLCANO, 9: HEAVEN, 10: LUNAR,
};
