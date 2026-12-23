/** 相棒。スキルのボタンの中で、遊びの様子に合わせて表情を変える。 */
import type { BreadFace } from '../art/breads';
import { icon } from '../art/icons';
import type { IconName } from '../art/icons';
import { breadImage } from '../art/portrait';
import type { BreadKind } from '../game/breads';
import type { GameEvent } from '../game/events';
import { h } from './dom';
import { picture } from './parts';

/** 相棒が見せる表情。 */
const FACES: readonly BreadFace[] = ['idle', 'blink', 'happy', 'wow', 'kiri', 'star', 'sad'];

/** 長くつないだと、おどろいて喜ぶ数。 */
const LONG = 7;

/** しばらく続く気持ち。weight の大きい気持ちは、小さい気持ちに消されない。 */
interface Feeling {
  readonly face: BreadFace;
  readonly weight: number;
  left: number;
}

/** 今の様子。 */
export interface Situation {
  /** 残り時間が少ない。 */
  readonly rush: boolean;
  readonly fever: boolean;
  /** スキルが使える。 */
  readonly ready: boolean;
}

/** 相棒。 */
export class Partner {
  readonly root = h('span', { class: 'skill-face' });
  private readonly faces = new Map<BreadFace, HTMLImageElement>();
  private feeling: Feeling | null = null;
  private shown: BreadFace | null = null;
  private blinkIn = 2;

  constructor(private readonly kind: BreadKind) {
    // 顔を変えるときにちらつかないように、すべて重ねておき、1 枚だけ見せる
    for (const face of FACES) {
      const image = picture(breadImage(kind, face));
      this.faces.set(face, image);
      this.root.append(image);
    }
    this.wear('idle');
  }

  /** 今の表情。 */
  get face(): BreadFace {
    return this.shown!;
  }

  /** 起きたことに、気持ちが動く。 */
  handle(event: GameEvent): void {
    switch (event.type) {
      case 'pop':
        if (event.piece.kind === this.kind) this.feel('happy', 0.7, 1);
        break;
      case 'cleared':
        if (event.source === 'chain' && event.count >= LONG) this.feel('star', 1.5, 3, 'heart');
        break;
      case 'refuse':
        this.feel('sad', 0.8, 1, 'sweat');
        break;
      case 'shake':
      case 'blast':
        this.feel('wow', 0.7, 2);
        break;
      case 'thanks':
        this.feel('happy', 1.4, 2, 'heart');
        break;
      case 'goodbye':
        this.feel('sad', 1.2, 1, 'sweat');
        break;
      case 'ready':
        this.feel('star', 1, 3, 'bang');
        break;
      case 'fever':
        this.feel('star', 1.8, 4, 'heart');
        break;
      case 'timeUp':
        this.feel('happy', 60, 9);
        break;
      default:
        break;
    }
  }

  /** 1 コマ進める。 */
  update(dt: number, { rush, fever, ready }: Situation): void {
    this.blinkIn -= dt;
    if (this.blinkIn < 0) this.blinkIn = 2 + Math.random() * 3.5;
    if (this.feeling && (this.feeling.left -= dt) <= 0) this.feeling = null;
    const blink = this.blinkIn < 0.13;
    this.wear(this.feeling?.face ?? (fever ? 'happy' : rush || ready ? 'kiri' : blink ? 'blink' : 'idle'));
  }

  private feel(face: BreadFace, seconds: number, weight: number, mark?: IconName): void {
    if (this.feeling && this.feeling.weight > weight) return;
    this.feeling = { face, weight, left: seconds };
    if (!mark) return;
    // 気持ちの印が、頭の上にぽんっと出る
    this.root.querySelector('.emote')?.remove();
    this.root.append(h('i', { class: 'emote', html: icon(mark) }));
  }

  private wear(face: BreadFace): void {
    if (this.shown === face) return;
    this.shown = face;
    for (const [name, image] of this.faces) image.classList.toggle('is-on', name === face);
  }
}
