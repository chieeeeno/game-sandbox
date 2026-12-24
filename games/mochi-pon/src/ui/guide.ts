/** iPhone と iPad で画面を広く使うための、「ホーム画面に追加」の案内。 */
import { icon } from '../art/icons';
import { mochiImage } from '../art/portrait';
import { dialog } from './dialogs';
import { h } from './dom';
import { picture } from './look';
import { textButton } from './screens';

/**
 * 案内の小窓。かぎかっこの中の文字は、iPhone の画面に出るものとそろえる。
 * @param insideApp LINE など、ほかのアプリの中で開いているか
 * @param onClose 閉じるときに呼ぶ
 */
export function homeScreenDialog(insideApp: boolean, onClose: () => void): HTMLElement {
  const step = (image: HTMLElement, text: string, note: string): HTMLElement =>
    h('li', { class: 'guide-step' }, h('span', { class: 'guide-picture' }, image), h('p', {}, text, h('small', {}, note)));
  const mark = (name: 'share' | 'addHome'): HTMLElement => h('i', { html: icon(name) });

  return dialog('guide-panel', 'ひろい がめん',
    h('div', { class: 'guide-lead' },
      picture(mochiImage('shiro', 'happy')),
      h('p', {}, insideApp
        ? 'さきに この ページを Safariで ひらいてから やってみてね'
        : 'ホーム画面に 追加すると がめん いっぱいで あそべるよ')),
    h('ol', { class: 'guide-steps' },
      step(mark('share'), '「共有」を おす', 'なければ「…」の なかに あるよ'),
      step(mark('addHome'), '「ホーム画面に追加」を えらぶ', 'したの ほうに あるよ'),
      step(picture(mochiImage('shiro'), 'guide-app'), 'ふえた アイコンから ひらく', 'たてむきで ひらいて よこに してね')),
    h('div', { class: 'panel-buttons' }, textButton('check', 'わかった！', 'pink', onClose)));
}
