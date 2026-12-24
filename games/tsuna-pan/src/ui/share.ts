/** 結果を友だちに伝える。端末の「共有」が使えなければ、文を写し取る。 */

/** 伝え方の結果。 */
export type ShareOutcome = 'shared' | 'copied' | 'canceled' | 'failed';

/** 共有に使う、ブラウザの機能。 */
export type ShareDevice = Partial<Pick<Navigator, 'share' | 'clipboard'>>;

/** この端末で、結果を伝えられるか。 */
export function canShare(device: ShareDevice = navigator): boolean {
  return typeof device.share === 'function' || typeof device.clipboard?.writeText === 'function';
}

/** 結果を伝える。 */
export async function share(text: string, url: string, device: ShareDevice = navigator): Promise<ShareOutcome> {
  if (typeof device.share === 'function') {
    try {
      await device.share({ text, url });
      return 'shared';
    } catch (error) {
      // 相手を選ばずに閉じただけなら、何もしない
      if (error instanceof DOMException && error.name === 'AbortError') return 'canceled';
    }
  }
  try {
    await device.clipboard!.writeText(`${text}\n${url}`);
    return 'copied';
  } catch {
    return 'failed';
  }
}
