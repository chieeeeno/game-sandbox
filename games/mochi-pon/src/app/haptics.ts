/** スマホの振動。対応している端末（おもに Android）でだけ、当たった手ごたえを手に伝える。 */
import type { GameEvent } from '../game/events';

/** 振動の長さ（ミリ秒）。配列は、振動と休みの繰り返し。 */
type Pattern = number | readonly number[];

/** 端末を振動させる命令。使えない端末では null。 */
export type Vibrate = ((pattern: Pattern) => unknown) | null;

/** この端末で使える振動の命令を探す。 */
export function deviceVibrate(): Vibrate {
  // パソコンのブラウザにも命令だけはあるので、指で操作する端末に限る
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function' || !(navigator.maxTouchPoints > 0)) return null;
  return (pattern) => navigator.vibrate(pattern as VibratePattern);
}

/** 振動の係。 */
export class Haptics {
  constructor(private readonly settings: { readonly vibration: boolean }, private readonly device: Vibrate = deviceVibrate()) {}

  /** この端末で使えるか。使えなければ、設定のボタンも出さない。 */
  get supported(): boolean {
    return this.device !== null;
  }

  /** 振動させる。 */
  buzz(pattern: Pattern): void {
    if (this.settings.vibration) this.device?.(pattern);
  }

  /** 起きたことに合わせて振動させる。 */
  handle(event: GameEvent): void {
    switch (event.type) {
      case 'launch':
        this.buzz(12);
        break;
      case 'impact':
        if (event.mochi && event.strength > 0.45) this.buzz(16);
        break;
      case 'gone':
        this.buzz(24);
        break;
      case 'blast':
        this.buzz(event.cause === 'firework' ? 45 : 30);
        break;
      case 'drum':
        this.buzz(28);
        break;
      case 'zap':
        this.buzz([50, 30, 30]);
        break;
      case 'erupt':
        this.buzz(40);
        break;
      case 'victory':
        this.buzz([40, 50, 70]);
        break;
      default:
        break;
    }
  }
}
