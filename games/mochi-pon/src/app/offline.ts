/** オフラインで遊ぶための準備。本番の、http で配られているページでだけ行う。 */

/** ページを写しておく係を登録する。使えない環境では何もしない。 */
export function registerOffline(isProduction = import.meta.env.PROD): void {
  if (!isProduction || !('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  const register = (): void => void navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  // 最初の表示を遅らせないように、読み込みが終わってから登録する
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
