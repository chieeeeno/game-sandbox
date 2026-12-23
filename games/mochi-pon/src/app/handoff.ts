/**
 * iPhone のホーム画面への、記録の引き継ぎ。
 *
 * iPhone では、Safari で開いたページと、ホーム画面に追加したゲームとで、記録の置き場所が別になる。
 * そのままでは、集めた星がなくなったように見えてしまう。追加するときのアドレスがそのまま
 * アイコンに残るので、そこへ記録を書いておき、アイコンから初めて開いたときに読み込む。
 */
import { STORAGE_KEY } from '../core/storage';
import type { StorageLike } from '../core/storage';

/** 記録を書いておく、アドレスの中の名前。 */
const PARAM = 'save';

/** 記録の文字列を、アドレスに書ける文字だけに直す。 */
function pack(text: string): string {
  return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function unpack(packed: string): string {
  return atob(packed.replaceAll('-', '+').replaceAll('_', '/'));
}

/** 見えているアドレスだけを書き換える。ページは読み込み直さない。 */
function rewrite(change: (params: URLSearchParams) => void): void {
  const url = new URL(location.href);
  change(url.searchParams);
  history.replaceState(history.state, '', url);
}

/**
 * アイコンに、開いているページのアドレスが残るようにする。起動したらすぐに呼ぶ。
 *
 * manifest があると、そこに書いてある決まったアドレスが使われ、記録を渡せない。
 * 名前とアイコンとアプリらしい開き方は、index.html の別の行でも伝えてある。
 */
export function keepAddress(): void {
  document.querySelector('link[rel="manifest"]')?.remove();
}

/**
 * 今の記録を、アドレスに書いておく。「ホーム画面に追加」を案内している間だけ使う。
 * @returns アドレスを元に戻す
 */
export function offerSave(storage: StorageLike | null): () => void {
  const text = storage?.getItem(STORAGE_KEY);
  if (text) rewrite((params) => params.set(PARAM, pack(text)));
  return () => rewrite((params) => params.delete(PARAM));
}

/**
 * アドレスに書いてある記録を受け取る。起動のときに、記録を読むより先に呼ぶ。
 * @param installed ホーム画面から開いたか。人からもらったリンクの記録は受け取らない
 */
export function receiveSave(storage: StorageLike | null, installed: boolean): void {
  const packed = new URLSearchParams(location.search).get(PARAM);
  if (packed === null) return;
  rewrite((params) => params.delete(PARAM));
  try {
    // もう遊んだ記録があれば、そちらが新しい。中身がおかしくないかは、読むときに調べる
    if (installed && storage && !storage.getItem(STORAGE_KEY)) storage.setItem(STORAGE_KEY, unpack(packed));
  } catch {
    // 途中で切れているなど、読めない記録は使わずに、最初から始める
  }
}
