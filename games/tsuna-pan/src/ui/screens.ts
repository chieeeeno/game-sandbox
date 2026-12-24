/** 題名・遊ぶ準備・パンずかんの画面。 */
import { icon } from '../art/icons';
import type { IconName } from '../art/icons';
import { medalImage } from '../art/medals';
import { breadImage, chefImage, themeImage } from '../art/portrait';
import type { DateKey } from '../core/calendar';
import type { SaveStore } from '../core/storage';
import { BOOST_IDS, BOOSTS } from '../game/boosts';
import type { BoostId } from '../game/boosts';
import { BREAD_KINDS, BREADS } from '../game/breads';
import type { BreadKind } from '../game/breads';
import { describe, MAX_LEVEL } from '../game/skills';
import { VOICES } from '../game/voices';
import { growthOf } from '../meta/levels';
import { rankOf, RANKS } from '../meta/ranks';
import { isComplete } from '../meta/stamps';
import { choiceOn, seasonOf, THEME_IDS, THEMES } from '../meta/themes';
import type { ThemeChoice, ThemeId } from '../meta/themes';
import { formatScore, h } from './dom';
import { logoSvg } from './logo';
import { coinChip, dialog, iconButton, meter, picture, speech, textButton, wideButton } from './parts';
import type { ScreenActions } from './parts';

/** 絵と名前を縦に並べたボタン。badge があれば、右上に印をつける。 */
function tile(name: IconName, text: string, color: string, badge: string | null, onClick: () => void): HTMLButtonElement {
  const button = h('button', { class: 'tile', onClick }, h('span', { class: `tile-face ${color}`, html: icon(name) }), h('span', { class: 'tile-name' }, text));
  if (badge) button.append(h('i', { class: 'tile-badge' }, badge));
  return button;
}

/** 題名の画面。 */
export function titleScreen(save: SaveStore, actions: ScreenActions, today: DateKey): HTMLElement {
  const go = (open: () => void) => (): void => { actions.click(); open(); };
  const { best, plays } = save.data;
  const isOrderLeft = save.ordersOn(today).some(({ order, progress }) => progress < order.goal);
  return h('section', { class: 'screen title-screen' },
    h('div', { class: 'title-logo' }, h('div', { html: logoSvg() }), picture(chefImage(), 'title-chef')),
    best.score > 0
      ? h('p', { class: 'title-tagline has-medal' }, picture(medalImage(rankOf(best.score)), 'medal'), h('span', {}, h('small', {}, RANKS[rankOf(best.score)]!.name), h('span', {}, 'ベスト ', h('b', {}, formatScore(best.score)), 'てん')))
      : h('p', { class: 'title-tagline' }, 'おなじ パンを なぞって つなげよう！'),
    h('div', { class: 'title-menu' }, textButton('play', 'あそぶ', 'pink big', go(actions.start))),
    h('nav', { class: 'title-tiles' },
      tile('order', 'ちゅうもん', 'yellow', plays > 0 && isOrderLeft ? '！' : null, go(actions.openOrders)),
      tile('stamp', 'スタンプ', 'violet', isComplete(save.data.stamps) ? 'そろった' : null, go(actions.openStamps)),
      tile('book', 'パンずかん', 'green', save.canBuy ? 'かえる' : null, go(actions.openBook)),
      tile('paint', 'もようがえ', 'orange', null, go(actions.openThemes))),
    h('div', { class: 'corner top-right' }, wideButton(actions), iconButton('help', 'あそびかた', 'blue', go(actions.openHelp)), iconButton('gear', 'せってい', 'blue', go(actions.openSettings))),
    plays > 0 && h('div', { class: 'corner top-left' }, coinChip(save.data.coins)));
}

/** レベルと、次のレベルまでの棒。 */
function levelRow(exp: number): HTMLElement {
  const { level, into, need } = growthOf(exp);
  return h('div', { class: 'level' }, h('b', {}, `レベル ${level}`), meter(level === MAX_LEVEL ? 1 : into / need), h('small', {}, level === MAX_LEVEL ? 'さいこう！' : `あと ${need - into}こ`));
}

/** スキルの説明。 */
function skillCard(kind: BreadKind, level: number): HTMLElement {
  const { skill } = BREADS[kind];
  return h('div', { class: 'skill-card' }, h('small', {}, 'スキル'), h('b', {}, skill.name), h('p', {}, skill.text), h('em', {}, describe(skill.id, level)));
}

/** 遊ぶ準備の画面。自分のパンと、おたすけを選ぶ。 */
export function prepScreen(save: SaveStore, actions: ScreenActions): HTMLElement {
  const chosen = new Set<BoostId>();
  const coins = h('div', { class: 'coins' });
  const hero = h('div', { class: 'prep-hero' });
  const info = h('div', { class: 'prep-info' });
  const cost = (): number => [...chosen].reduce((sum, id) => sum + BOOSTS[id].price, 0);

  const show = (): void => {
    const { lead } = save.data;
    const { name, animal, bread } = BREADS[lead];
    hero.replaceChildren(picture(breadImage(lead, 'happy'), 'hero-bread'), speech(VOICES[lead].hello));
    info.replaceChildren(h('h2', {}, name, h('small', {}, `${bread}の ${animal}`)), levelRow(save.data.breads[lead] ?? 0), skillCard(lead, save.levelOf(lead)));
    tabs.forEach((tab, i) => tab.classList.toggle('is-on', save.owned[i] === lead));
    showCoins();
  };
  const showCoins = (): void => {
    coins.replaceChildren(coinChip(save.data.coins - cost()));
    boosts.forEach((button, i) => {
      const id = BOOST_IDS[i]!;
      button.classList.toggle('is-on', chosen.has(id));
      button.classList.toggle('is-poor', !chosen.has(id) && save.data.coins - cost() < BOOSTS[id].price);
      button.setAttribute('aria-pressed', String(chosen.has(id)));
    });
  };

  const tabs = save.owned.map((kind) => h('button', {
    class: 'bread-tab', label: BREADS[kind].name, onClick: () => { actions.click(); actions.choose(kind); show(); },
  }, picture(breadImage(kind))));
  const boosts = BOOST_IDS.map((id) => {
    const { name, text, price } = BOOSTS[id];
    const symbol = { time: 'clock', bombs: 'star', four: 'list' } as const;
    return h('button', {
      class: 'boost', onClick: () => {
        if (chosen.has(id)) chosen.delete(id);
        else if (save.data.coins - cost() >= price) chosen.add(id);
        else return actions.denied();
        actions.click();
        showCoins();
      },
    }, h('span', { class: 'boost-icon', html: icon(symbol[id]) }), h('span', { class: 'boost-text' }, h('b', {}, name), h('small', {}, text)), h('span', { class: 'boost-price', html: icon('coin') }, h('b', {}, String(price))));
  });

  const root = h('section', { class: 'screen prep-screen' },
    h('header', { class: 'head' }, iconButton('back', 'もどる', 'pink', () => { actions.click(); actions.openTitle(); }), h('h1', { class: 'sign' }, 'パンを えらぼう'), coins),
    h('div', { class: 'prep-body' },
      h('div', { class: 'prep-left' }, hero, info),
      h('div', { class: 'prep-right' },
        h('div', { class: 'bread-tabs' }, ...tabs),
        h('div', { class: 'boosts' }, h('h3', {}, 'おたすけ'), ...boosts),
        textButton('play', 'スタート！', 'pink big', () => { actions.click(); actions.play([...chosen]); }))));
  show();
  return root;
}

/** パンずかん。持っていないパンは影だけにして、レシピの値段を見せる。 */
export function bookScreen(save: SaveStore, actions: ScreenActions): HTMLElement {
  const coins = h('div', { class: 'coins' });
  const grid = h('div', { class: 'cards' });
  const root = h('section', { class: 'screen book-screen' });

  const open = (kind: BreadKind): void => {
    const { name, animal, bread, text, price } = BREADS[kind];
    const owned = save.owns(kind);
    const close = (): void => detail.remove();
    const isPoor = price > save.data.coins;
    const detail = dialog('bread-panel', name,
      h('div', { class: 'bread-photo' }, picture(breadImage(kind, owned ? 'happy' : 'idle'), 'hero-bread')),
      h('p', { class: 'panel-note' }, `${bread}の ${animal}`),
      h('p', { class: 'bread-text' }, text),
      owned && levelRow(save.data.breads[kind] ?? 0),
      skillCard(kind, save.levelOf(kind)),
      h('div', { class: 'panel-buttons row' },
        textButton('back', 'もどる', 'blue', () => { actions.click(); close(); }),
        owned
          ? textButton('play', 'これで あそぶ', 'pink', () => { actions.click(); actions.choose(kind); actions.openPrep(); })
          : textButton('coin', isPoor ? `あと ${formatScore(price - save.data.coins)}` : `${formatScore(price)}で かう`, isPoor ? 'gray' : 'pink', () => {
            if (!actions.buy(kind)) return actions.denied();
            show();
            close();
            open(kind);
          })));
    root.append(detail);
  };

  const show = (): void => {
    coins.replaceChildren(coinChip(save.data.coins));
    grid.replaceChildren(...BREAD_KINDS.map((kind) => {
      const { name, price } = BREADS[kind];
      const owned = save.owns(kind);
      const button = h('button', { class: `card${owned ? '' : ' is-unknown'}`, label: name, onClick: () => { actions.click(); open(kind); } },
        picture(breadImage(kind)), h('b', {}, name));
      if (owned) button.append(h('small', {}, `レベル ${save.levelOf(kind)}`));
      else button.append(h('span', { class: `price${price <= save.data.coins ? ' is-ready' : ''}`, html: icon('coin') }, h('b', {}, formatScore(price))));
      return button;
    }));
  };
  root.append(
    h('header', { class: 'head' }, iconButton('back', 'もどる', 'pink', () => { actions.click(); actions.openTitle(); }), h('h1', { class: 'sign' }, 'パンずかん'), coins),
    h('div', { class: 'book-pages' }, grid));
  show();
  return root;
}

/** '12-25' を「12がつ 25にち」にする。 */
const dayName = (day: string): string => day.split('-').map(Number).map((n, i) => `${n}${i === 0 ? 'がつ' : 'にち'}`).join(' ');

/** おみせの もようがえ。うしろのお店が、選んだとおりにすぐ変わる。 */
export function themeScreen(save: SaveStore, actions: ScreenActions, today: DateKey): HTMLElement {
  const coins = h('div', { class: 'coins' });
  const grid = h('div', { class: 'cards themes' });
  const root = h('section', { class: 'screen book-screen theme-screen' });
  const isOwned = (id: ThemeId): boolean => THEMES[id].price === 0 || save.data.themes.includes(id);

  const open = (choice: ThemeChoice): void => {
    // おまかせなら、今日の季節の模様を見本にする
    const id = choice === 'auto' ? seasonOf(today) ?? 'asa' : choice;
    const { name, text, price, season } = THEMES[id];
    const usable = choice === 'auto' || save.canUseTheme(id, today);
    const isPoor = price > save.data.coins;
    const close = (): void => detail.remove();
    const buy = (): void => {
      if (!actions.buyTheme(id)) return actions.denied();
      show();
      close();
    };
    const detail = dialog('theme-panel', choice === 'auto' ? 'きせつ まかせ' : name,
      picture(themeImage(id), 'theme-photo'),
      h('p', { class: 'bread-text' }, choice === 'auto' ? 'きせつが くると おみせが ひとりでに かわるよ。いまは この もよう' : text),
      season !== undefined && choice !== 'auto' && !isOwned(id) && h('p', { class: 'panel-note' }, usable ? `${dayName(season[1])}までは むりょう！` : `${dayName(season[0])}から ${dayName(season[1])}までは むりょう`),
      h('div', { class: 'panel-buttons row' },
        textButton('back', 'もどる', 'blue', () => { actions.click(); close(); }),
        usable
          ? textButton('check', 'これに する', 'pink', () => { actions.click(); actions.decorate(choice); show(); close(); })
          : textButton('coin', isPoor ? `あと ${formatScore(price - save.data.coins)}` : `${formatScore(price)}で かう`, isPoor ? 'gray' : 'pink', buy)),
      // 季節の間は買わなくても使えるけれど、ずっと使いたい人のために
      choice !== 'auto' && usable && !isOwned(id) && h('button', { class: 'quiet', onClick: buy }, `コイン ${formatScore(price)}で ずっと つかえるように する`));
    root.append(detail);
  };

  const card = (choice: ThemeChoice): HTMLElement => {
    const id = choice === 'auto' ? seasonOf(today) ?? 'asa' : choice;
    const { name, price } = THEMES[id];
    const isOn = choiceOn(save.data.theme, save.data.themes, today) === choice;
    const title = choice === 'auto' ? 'きせつ まかせ' : name;
    const button = h('button', { class: `card theme-card${isOn ? ' is-on' : ''}`, label: title, onClick: () => { actions.click(); open(choice); } }, picture(themeImage(id)), h('b', {}, title));
    if (isOn) button.append(h('small', { class: 'theme-now' }, 'つかってるよ'));
    else if (choice === 'auto') button.append(h('small', {}, 'じどうで かわる'));
    else if (isOwned(id)) button.append(h('small', {}, 'もってる'));
    else if (save.canUseTheme(id, today)) button.append(h('small', { class: 'theme-free' }, 'いまだけ むりょう'));
    else button.append(h('span', { class: `price${price <= save.data.coins ? ' is-ready' : ''}`, html: icon('coin') }, h('b', {}, formatScore(price))));
    return button;
  };
  const show = (): void => {
    coins.replaceChildren(coinChip(save.data.coins));
    grid.replaceChildren(...(['auto', ...THEME_IDS] as const).map(card));
  };
  root.append(
    h('header', { class: 'head' }, iconButton('back', 'もどる', 'pink', () => { actions.click(); actions.openTitle(); }), h('h1', { class: 'sign' }, 'もようがえ'), coins),
    h('div', { class: 'book-pages' }, grid));
  show();
  return root;
}
