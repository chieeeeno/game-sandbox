/** コマ落ちを見張り、続くようなら描く細かさを下げる。 */

/** 1 回の判断に使うコマ数。 */
const WINDOW = 60;

/** これより時間がかかるコマは「遅い」とみなす（毎秒 40 コマ未満）。 */
const SLOW_FRAME = 1 / 40;

/** 細かさの段階。 */
const STEPS: readonly number[] = [1, 0.8, 0.6];

/** コマ落ちの見張り役。 */
export class FrameWatch {
  private frames = 0;
  private slow = 0;

  /**
   * 1 コマごとに呼び、使うべき細かさを返す。
   *
   * 省電力モードで毎秒 30 コマに制限されている端末は、軽くしても速くならない。
   * 1 段下げても変わらなければ、制限だとみなして画質を戻す。
   * @param frameTime 前のコマからの秒数
   * @param quality 今の細かさ
   */
  judge(frameTime: number, quality: number): number {
    // 別のタブを見ていた間の、極端に長いコマは数えない
    if (frameTime > 0.25) return quality;
    this.frames++;
    if (frameTime > SLOW_FRAME) this.slow++;
    if (this.frames < WINDOW) return quality;

    const isSlow = this.slow > WINDOW * 0.6;
    this.frames = 0;
    this.slow = 0;
    if (!isSlow || this.givenUp) return quality;
    const next = STEPS[STEPS.indexOf(quality) + 1];
    if (next === undefined) {
      this.givenUp = true;
      return 1;
    }
    return next;
  }

  /** 下げても速くならなかったので、もう下げない。 */
  private givenUp = false;
}
