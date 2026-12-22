/** 開発用の道具。開発サーバーでだけ読み込まれ、本番ビルドには含まれない。 */
import type { App } from '../app/app';
import type { StageId } from '../core/storage';
import { Autopilot } from './autopilot';

/**
 * 開発用の道具を使えるようにする。
 *
 * URL に `?stage=1` を付けるとすぐにそのステージを読み込み、`&auto` で自動操縦になる。
 * 自動テストからは `window.__app` を通して操作する。
 * @param app ゲーム
 */
export function installDevTools(app: App): void {
  Object.assign(window, { __app: app });
  const query = new URLSearchParams(window.location.search);
  if (query.has('auto')) {
    const pilot = new Autopilot();
    app.pilot = (dt, session) => pilot.decide(dt, session);
  }
  const stage = Number(query.get('stage'));
  if (stage >= 1 && stage <= 3) {
    void app.launch(stage as StageId).then(() => {
      document.querySelector<HTMLButtonElement>('.briefing .primary')?.click();
      document.body.dataset.ready = '1';
    });
  } else {
    document.body.dataset.ready = '1';
  }
}
