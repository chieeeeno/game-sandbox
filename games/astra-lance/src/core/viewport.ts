/**
 * 画面の向きと大きさの扱い。
 *
 * このゲームは横長の画面を前提にする。スマホを縦に持っているときは
 * ゲーム画面そのものを 90 度回して表示するので、端末の回転ロックがかかっていても遊べる。
 */

/** ゲーム画面の大きさと向き。 */
export interface Viewport {
  /** ゲームから見た横幅。 */
  readonly width: number;
  /** ゲームから見た高さ。 */
  readonly height: number;
  /** 画面を 90 度回して表示しているか。 */
  readonly rotated: boolean;
  /** 実際のウィンドウの横幅。 */
  readonly clientWidth: number;
}

/**
 * ウィンドウの大きさから、ゲーム画面の大きさと向きを決める。
 * @param clientWidth ウィンドウの横幅
 * @param clientHeight ウィンドウの高さ
 * @param touch タッチ操作の端末か
 * @returns ゲーム画面の大きさと向き
 */
export function computeViewport(clientWidth: number, clientHeight: number, touch: boolean): Viewport {
  const rotated = touch && clientHeight > clientWidth;
  return {
    width: Math.max(1, rotated ? clientHeight : clientWidth),
    height: Math.max(1, rotated ? clientWidth : clientHeight),
    rotated,
    clientWidth,
  };
}

/**
 * ブラウザ上の座標を、ゲーム画面の座標に変換する。
 * @param clientX ブラウザ上の X
 * @param clientY ブラウザ上の Y
 * @param view ゲーム画面の大きさと向き
 * @returns ゲーム画面の左上を原点とする座標
 */
export function toStagePoint(clientX: number, clientY: number, view: Viewport): { x: number; y: number } {
  return view.rotated ? { x: clientY, y: view.clientWidth - clientX } : { x: clientX, y: clientY };
}

/**
 * ゲーム画面の座標を、中央が 0、右端と上端が 1 の座標に変換する。
 * @param x ゲーム画面の X
 * @param y ゲーム画面の Y
 * @param view ゲーム画面の大きさ
 * @returns -1〜1 の座標
 */
export function toNormalized(x: number, y: number, view: Viewport): { x: number; y: number } {
  return { x: (x / view.width) * 2 - 1, y: 1 - (y / view.height) * 2 };
}
