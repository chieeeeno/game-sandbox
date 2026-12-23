/**
 * 開発用の近道。配布用のファイルには入らない。
 *
 * - `?play` … すぐに遊び始める。`?play=moka` で、自分のパンも選べる
 * - `?play&seed=7` … 並び方を決めて始める
 * - `?open=prep` … その画面を開く（prep / book / themes）
 */
import type { App } from '../app/app';
import { BREADS } from '../game/breads';
import type { BreadKind } from '../game/breads';

/**
 * アドレスの指定に従って画面を開く。
 * @returns 開いたか
 */
export async function openFromUrl(app: App): Promise<boolean> {
  Object.assign(window, { tsunapan: app });
  const params = new URLSearchParams(location.search);
  const screen = params.get('open');
  const open = { prep: () => app.openPrep(), book: () => app.openBook(), themes: () => app.openThemes() }[screen ?? ''];
  if (open) {
    await open();
    return true;
  }
  const lead = params.get('play');
  if (lead === null) return false;
  await app.play([], Number(params.get('seed') ?? 1), lead in BREADS ? (lead as BreadKind) : undefined);
  return true;
}
