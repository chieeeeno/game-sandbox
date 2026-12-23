/** ゲーム中の文字に使うフォント。読み込めなかったら、端末の丸い書体で表示する。 */
export const FONT = '"Mochiy Pop One", "Hiragino Maru Gothic ProN", "BIZ UDPGothic", sans-serif';

/** フォントの読み込みを待つ。長くかかるようなら、待たずに始める。 */
export async function loadFont(timeoutMs = 3000): Promise<void> {
  const load = document.fonts?.load('32px "Mochiy Pop One"', 'つなパン！').catch(() => undefined);
  await Promise.race([load, new Promise((resolve) => setTimeout(resolve, timeoutMs))]);
}
