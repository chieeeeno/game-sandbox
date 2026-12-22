/** 「おめかし」の画面。もちうさを選んで、もらった帽子や小物を着せる。 */
import { icon } from '../art/icons';
import { mochiImage } from '../art/portrait';
import type { SaveStore } from '../core/storage';
import { MOCHI } from '../game/mochi';
import type { MochiKind } from '../game/mochi';
import { STAGES } from '../game/stages/index';
import { describeNeed, isOwned, nextStarOutfit, OUTFITS } from '../rewards/outfits';
import type { Outfit, OutfitId } from '../rewards/outfits';
import { h } from './dom';
import { lookOf, picture } from './look';
import { iconButton, starCounter } from './screens';
import type { ScreenActions } from './screens';

/** 着せ替えて、よろこんでいる時間（ミリ秒）。 */
const JOY = 1100;

/**
 * おめかしの画面。
 * @param onDress 着せ替えたときに呼ぶ
 */
export function dressScreen(save: SaveStore, actions: Pick<ScreenActions, 'click' | 'denied' | 'openTitle'>, onDress: () => void): HTMLElement {
  const look = lookOf(save);
  const fresh = new Set(save.newOutfits);
  save.markOutfitsSeen();
  // まだ会っていないもちうさは選べない
  const met = new Set(STAGES.filter((stage) => save.isReached(stage.id)).flatMap((stage) => stage.mochi));
  const kinds = Object.keys(MOCHI) as MochiKind[];
  let chosen: MochiKind = 'shiro';
  let calming = 0;

  const model = picture('', 'dress-model');
  const name = h('b', {});
  const title = h('small', {});
  const tabs = h('div', { class: 'dress-tabs' });
  const rack = h('div', { class: 'dress-rack' });

  const showModel = (joy: boolean): void => {
    clearTimeout(calming);
    model.src = look(chosen, joy ? 'happy' : 'idle');
    model.classList.toggle('is-joy', joy);
    if (joy) calming = window.setTimeout(() => showModel(false), JOY);
  };

  const wear = (id: OutfitId | null): void => {
    save.dress(chosen, id);
    onDress();
    showModel(true);
    showTabs();
    showRack();
  };

  const peg = (outfit: Outfit | null): HTMLElement => {
    const owned = !outfit || isOwned(outfit, save.progress);
    const isOn = save.outfitOf(chosen) === (outfit?.id ?? null);
    const label = outfit ? outfit.name : 'もとの すがた';
    const button = h('button', {
      class: `peg${isOn ? ' is-on' : ''}${owned ? '' : ' is-locked'}`,
      label: owned ? label : `${label}（${describeNeed(outfit!)}で もらえるよ）`,
      onClick: () => {
        if (owned) wear(outfit?.id ?? null);
        else actions.denied();
      },
    }, picture(mochiImage(chosen, 'idle', outfit?.id ?? null)), h('span', {}, owned ? label : describeNeed(outfit!)));
    if (!owned) button.append(h('i', { class: 'peg-lock', html: icon('lock') }));
    if (outfit && fresh.has(outfit.id)) button.append(h('i', { class: 'tile-badge' }, 'NEW'));
    return button;
  };

  const showRack = (): void => {
    name.textContent = MOCHI[chosen].name;
    title.textContent = MOCHI[chosen].title;
    rack.replaceChildren(peg(null), ...OUTFITS.map(peg));
  };

  const showTabs = (): void => {
    tabs.replaceChildren(...kinds.map((kind) => {
      const known = met.has(kind);
      return h('button', {
        class: `dress-tab${kind === chosen ? ' is-on' : ''}${known ? '' : ' is-unknown'}`,
        label: known ? MOCHI[kind].name : 'まだ あっていない もちうさ',
        onClick: () => {
          if (!known) {
            actions.denied();
            return;
          }
          actions.click();
          chosen = kind;
          showModel(false);
          showTabs();
          showRack();
        },
      }, picture(look(kind)));
    }));
  };

  showModel(false);
  showTabs();
  showRack();
  const next = nextStarOutfit(save.totalStars);
  return h('section', { class: 'screen dress-screen' },
    h('header', { class: 'map-head' }, iconButton('back', 'もどる', 'pink', () => { actions.click(); actions.openTitle(); }), h('h1', { class: 'sign' }, 'おめかし'), starCounter(save)),
    h('div', { class: 'dress-body' },
      h('div', { class: 'dress-stage' }, h('div', { class: 'podium' }, model), h('p', { class: 'dress-name' }, name, title), tabs),
      h('div', { class: 'dress-side' },
        next && h('p', { class: 'dress-next' }, `あと ほし ${next.left}こで 「${next.outfit.name}」`),
        rack)));
}
