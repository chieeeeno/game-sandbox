/** 操作の説明。使っている機器に合わせた文を選ぶ。 */
import type { ControlScheme } from '../core/input';
import type { HintId } from '../game/hudModel';

/** 説明を出し分ける機器の種類。 */
type HintDevice = 'pc' | 'touch' | 'gamepad';

/** 操作の説明の文。 */
const HINTS: Readonly<Record<HintId, Readonly<Record<HintDevice, string>>>> = {
  move: {
    pc: 'WASD・矢印キー、またはマウスで移動',
    touch: '画面の左側をなぞって移動',
    gamepad: '左スティックで移動',
  },
  fire: {
    pc: 'Space または左クリックで機銃',
    touch: '敵が照準に入ると、機銃は自動で撃ちます',
    gamepad: 'A ボタンまたは RT で機銃',
  },
  missile: {
    pc: 'K または右クリックを押し続けてロックオン、離して発射',
    touch: '「ミサイル」を押し続けてロックオン、離して発射',
    gamepad: 'X ボタンまたは LT を押し続けてロックオン、離して発射',
  },
  roll: {
    pc: 'Q・E、または左右キーを 2 回押して回避。敵の弾を弾きます',
    touch: '「回避」で敵の弾を弾きます',
    gamepad: 'B ボタンで回避。敵の弾を弾きます',
  },
  boost: {
    pc: 'Shift で加速、C で減速',
    touch: '「加速」と「減速」で速さを調整',
    gamepad: 'RB で加速、LB で減速',
  },
};

/**
 * 操作の説明を選ぶ。
 * @param id 説明の種類
 * @param scheme 使っている機器
 * @returns 説明の文
 */
export function hintText(id: HintId, scheme: ControlScheme): string {
  const device: HintDevice = scheme === 'touch' ? 'touch' : scheme === 'gamepad' ? 'gamepad' : 'pc';
  return HINTS[id][device];
}
