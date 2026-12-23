/** 世界の一覧。10 の世界を絵はがきのように並べ、好きな所へすぐに行けるようにする。 */
import { icon } from '../art/icons';
import { postcardImage } from '../art/postcard';
import type { SaveStore } from '../core/storage';
import { worldOf, WORLDS } from '../game/stages/index';
import type { WorldInfo } from '../game/stages/index';
import type { WorldId } from '../game/stages/types';
import { h } from './dom';
import { picture } from './look';
import { iconButton, starCounter } from './screens';
import type { ScreenActions } from './screens';

/**
 * 世界の一覧の画面。
 * @param from どの世界から開いたか。「もどる」で、そこへ帰る
 */
export function worldsScreen(save: SaveStore, from: WorldId, actions: Pick<ScreenActions, 'click' | 'openMap'>): HTMLElement {
  const next = worldOf(save.nextToPlay);
  const card = ({ id, name, stages }: WorldInfo): HTMLElement => {
    const open = save.isUnlocked(stages[0]!.id);
    const stars = stages.reduce((sum, stage) => sum + (save.data.best[stage.id]?.stars ?? 0), 0);
    const most = stages.length * 3;
    const button = h('button', {
      class: `world-card world-${id}${open ? '' : ' is-locked'}${stars === most ? ' is-perfect' : ''}`,
      label: `せかい ${id} ${name}${open ? '' : '（まだ あそべません）'}`,
      onClick: () => { actions.click(); actions.openMap(id); },
    }, picture(postcardImage(id), 'world-picture'), h('b', { class: 'world-number' }, String(id)), h('span', { class: 'world-name' }, name));
    button.append(open ? h('span', { class: 'world-stars', html: icon('star') }) : h('span', { class: 'world-lock', html: icon('lock') }));
    if (open) button.querySelector('.world-stars')!.append(h('i', {}, `${stars}/${most}`));
    if (open && id === next && stars < most) button.append(h('i', { class: 'tile-badge' }, 'つぎは ここ'));
    return button;
  };
  const list = h('div', { class: 'worlds' }, ...WORLDS.map(card));
  // 今いる世界が、初めから見えているようにする
  requestAnimationFrame(() => list.children[from - 1]?.scrollIntoView?.({ block: 'center' }));
  return h('section', { class: 'screen worlds-screen' },
    h('header', { class: 'map-head' }, iconButton('back', 'もどる', 'pink', () => { actions.click(); actions.openMap(from); }), h('h1', { class: 'sign' }, 'せかいを えらぶ'), starCounter(save)),
    list);
}
