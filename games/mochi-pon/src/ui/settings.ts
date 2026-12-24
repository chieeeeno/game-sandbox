/** 設定の小窓。 */
import type { SaveStore, ToggleKey } from '../core/storage';
import { dialog } from './dialogs';
import { h } from './dom';
import { textButton } from './screens';
import type { ScreenActions } from './screens';

/** 入り切りの札。 */
const ROWS: readonly { readonly key: ToggleKey; readonly name: string; readonly note?: string }[] = [
  { key: 'music', name: 'おんがく' },
  { key: 'sound', name: 'こうかおん' },
  { key: 'vibration', name: 'しんどう' },
  { key: 'openAll', name: 'ぜんぶの ステージを あける', note: 'クリアしていなくても えらべるよ' },
];

/**
 * 設定の小窓。
 * @param onClose 閉じるときに呼ぶ
 * @param onReset 記録を消したあとに呼ぶ
 */
export function settingsDialog(save: SaveStore, actions: Pick<ScreenActions, 'toggle' | 'click' | 'canVibrate'>, onClose: () => void, onReset: () => void): HTMLElement {
  const row = ({ key, name, note }: (typeof ROWS)[number]): HTMLElement => {
    const knob = h('i', { class: 'switch' });
    const button = h('button', { class: 'setting' }, h('span', {}, name, note && h('small', {}, note)), knob);
    button.setAttribute('role', 'switch');
    const show = (on: boolean): void => {
      button.setAttribute('aria-checked', String(on));
      knob.classList.toggle('is-on', on);
    };
    button.addEventListener('click', () => {
      show(actions.toggle(key));
      actions.click();
    });
    show(save.data[key]);
    return button;
  };

  // 記録を消すのは取り返しがつかないので、もう一度たしかめる
  const eraser = h('div', { class: 'eraser' });
  const close = h('div', { class: 'panel-buttons' }, textButton('check', 'とじる', 'pink', () => { actions.click(); onClose(); }));
  const show = (question: boolean, ...children: HTMLElement[]): void => {
    // たしかめている間は、間違えて押さないように「とじる」を隠す
    close.hidden = question;
    eraser.replaceChildren(...children);
  };
  const ask = (): void => show(false, h('button', { class: 'quiet', onClick: () => { actions.click(); confirm(); } }, 'きろくを けして さいしょから'));
  const confirm = (): void => show(true,
    h('p', { class: 'panel-note' }, 'ほしも おめかしも ぜんぶ きえるよ。ほんとうに けす？'),
    h('div', { class: 'panel-buttons row' },
      textButton('back', 'やめる', 'blue', () => { actions.click(); ask(); }),
      textButton('close', 'けす', 'pink', () => { actions.click(); save.reset(); onReset(); })));
  ask();

  return dialog('settings-panel', 'せってい',
    ...ROWS.filter(({ key }) => key !== 'vibration' || actions.canVibrate).map(row),
    close, eraser);
}
