/** 起動。 */
import './style.css';
import { App } from './app/app';
import { registerOffline } from './app/offline';
import { Renderer } from './gfx/renderer';
import { h } from './ui/dom';
import { loadFont } from './ui/font';

async function start(root: HTMLElement): Promise<void> {
  const canvas = h('canvas', {});
  canvas.id = 'view';
  const ui = h('div', {}, h('div', { class: 'loading' }, h('i'), 'じゅんびちゅう…'));
  ui.id = 'ui';
  root.replaceChildren(canvas, ui);

  const [renderer] = await Promise.all([Renderer.create(canvas), loadFont()]);
  renderer.resize(root.clientWidth, root.clientHeight);
  const app = new App(renderer, canvas, ui);
  if (import.meta.env.DEV) {
    const { openFromUrl } = await import('./dev/shortcuts');
    if (await openFromUrl(app)) return;
  }
  await app.openTitle();
}

registerOffline();
const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('#app が見つかりません');
start(root).catch((error: unknown) => {
  console.error(error);
  root.replaceChildren(h('div', { class: 'loading' }, 'ごめんなさい、このブラウザでは うごきませんでした'));
});
