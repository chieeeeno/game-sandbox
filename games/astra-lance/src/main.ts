/** ゲームの入口。 */
import '@fontsource/chakra-petch/latin-500.css';
import '@fontsource/chakra-petch/latin-700.css';
import './style.css';
import { createApp } from './app/app';
import { GameAudio } from './audio/audio';
import { browserStorage, SaveStore } from './core/storage';
import { find, h } from './ui/dom';

/**
 * 動かせないことを画面に伝える。
 * @param title 見出し
 * @param detail 説明
 */
function showProblem(title: string, detail: string): void {
  find(document, '#screens').replaceChildren(h('div', { class: 'screen dim' }, h('h2', {}, title), h('p', {}, detail)));
}

/** ゲームを組み立てて始める。 */
function boot(): void {
  if (import.meta.env.DEV && window.location.hash.startsWith('#viewer-')) {
    const name = window.location.hash.replace('#viewer-', '');
    find(document, '#screens').replaceChildren();
    void import('./dev/viewer').then(({ startViewer }) => startViewer(find<HTMLCanvasElement>(document, '#view'), name));
    return;
  }
  const mobile = window.matchMedia('(pointer: coarse)').matches;
  const audio = new GameAudio(mobile ? 32000 : 44100);
  const app = createApp(find(document, '#app'), new SaveStore(browserStorage()), audio);
  if (!app) {
    showProblem('このブラウザでは遊べません', '3D 描画（WebGL 2）が使えません。Chrome・Safari・Edge・Firefox の最新版でお試しください。');
    return;
  }
  app.start();
  void audio.prepareEffects();
  if (import.meta.env.DEV) void import('./dev/tools').then(({ installDevTools }) => installDevTools(app));
}

// 最初の「読み込んでいます」の表示が画面に出てから、重い準備を始める
requestAnimationFrame(() =>
  setTimeout(() => {
    try {
      boot();
    } catch (error) {
      console.error(error);
      showProblem('起動できませんでした', 'ページを読み込み直してください。続く場合は、別のブラウザでお試しください。');
    }
  }, 0),
);
