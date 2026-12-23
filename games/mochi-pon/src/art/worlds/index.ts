/** 世界ごとの見た目の一覧。 */
import type { WorldId } from '../../game/stages/types';
import type { WorldLook } from './look';
import { MOON } from './moon';
import { SNOW } from './snow';
import { SPRING } from './spring';
import { SUMMER } from './summer';

/** 世界の番号から、見た目を引く。 */
export const WORLD_LOOKS: Readonly<Record<WorldId, WorldLook>> = { 1: SPRING, 2: MOON, 3: SNOW, 4: SUMMER };
