/** 題名・ステージ選択・図鑑の画面と、ほかの画面でも使う部品。 */
import { icon } from '../art/icons';
import type { IconName } from '../art/icons';
import { tanukiImage } from '../art/portrait';
import type { SaveStore, ToggleKey } from '../core/storage';
import { MOCHI } from '../game/mochi';
import type { MochiKind } from '../game/mochi';
import { STAGES, WORLDS } from '../game/stages/index';
import type { StageId, WorldId } from '../game/stages/types';
import { TANUKI } from '../game/tanuki';
import type { TanukiKind } from '../game/tanuki';
import { h } from './dom';
import { logoSvg } from './logo';
import { lookOf } from './look';

/** 画面から呼び出す操作。 */
export interface ScreenActions {
  readonly openTitle: () => void;
  /** 題名の「あそぶ」。初めてなら、お話を見せてから最初のステージへ進む。 */
  readonly start: () => void;
  readonly openMap: (world?: WorldId) => void;
  /** 世界の一覧。 */
  readonly openWorlds: () => void;
  readonly openBook: () => void;
  /** もちうさを着せ替える画面。 */
  readonly openDress: () => void;
  /** 「きょうの おだい」の画面。 */
  readonly openDaily: () => void;
  readonly openSettings: () => void;
  /** 「きょうの おだい」に挑戦する。 */
  readonly playDaily: () => void;
  readonly play: (id: StageId) => void;
  readonly toggle: (key: ToggleKey) => boolean;
  /** 振動できる端末か。 */
  readonly canVibrate: boolean;
  /** 画面を広げる・戻す。広げる方法がない端末や、初めから広い端末では null。 */
  readonly widen: (() => void) | null;
  /** 押したときの音。 */
  readonly click: () => void;
  /** まだ選べないものを押したときの音。 */
  readonly denied: () => void;
}

/** 丸いアイコンのボタン。 */
export function iconButton(name: IconName, label: string, color: string, onClick: () => void): HTMLButtonElement {
  return h('button', { class: `round ${color}`, label, html: icon(name), onClick });
}

/** 文字のボタン。 */
export function textButton(name: IconName, text: string, color: string, onClick: () => void): HTMLButtonElement {
  const button = h('button', { class: `pill ${color}`, html: icon(name), onClick });
  button.append(h('span', {}, text));
  return button;
}

/** 画面を広げるボタン。広げている間は、戻すボタンに変わる。どちらの絵を見せるかは style.css で決める。 */
export function wideButton({ widen, click }: Pick<ScreenActions, 'widen' | 'click'>): HTMLButtonElement | null {
  return widen && h('button', { class: 'round blue wide-button', label: 'がめんの ひろさを かえる', html: icon('expand') + icon('shrink'), onClick: () => { click(); widen(); } });
}

/** 音楽・効果音・振動・画面の広さの切り替えボタン。その端末でできないもののボタンは出さない。 */
export function quickButtons(save: SaveStore, actions: Pick<ScreenActions, 'toggle' | 'click' | 'canVibrate' | 'widen'>): HTMLElement {
  const make = (key: ToggleKey, on: IconName, off: IconName, label: string): HTMLButtonElement => {
    const button = iconButton(save.data[key] ? on : off, '', 'blue', () => {
      show(actions.toggle(key));
      actions.click();
    });
    const show = (enabled: boolean): void => {
      button.innerHTML = icon(enabled ? on : off);
      button.setAttribute('aria-label', `${label}を${enabled ? 'きる' : 'いれる'}`);
      button.classList.toggle('is-off', !enabled);
    };
    show(save.data[key]);
    return button;
  };
  return h('div', { class: 'quick-buttons' }, make('music', 'music', 'musicOff', 'おんがく'), make('sound', 'sound', 'soundOff', 'こうかおん'), actions.canVibrate && make('vibration', 'vibration', 'vibrationOff', 'しんどう'), wideButton(actions));
}

/** 絵と名前を縦に並べたボタン。badge があれば、右上に印をつける。 */
function tile(name: IconName, text: string, color: string, badge: string | null, onClick: () => void): HTMLButtonElement {
  const face = h('span', { class: `tile-face ${color}`, html: icon(name) });
  const button = h('button', { class: 'tile', onClick }, face, h('span', { class: 'tile-name' }, text));
  if (badge) button.append(h('i', { class: 'tile-badge' }, badge));
  return button;
}

/** 題名の画面。dailyDone は、今日のおだいをもうクリアしたか。 */
export function titleScreen(save: SaveStore, actions: ScreenActions, dailyDone = false): HTMLElement {
  const started = Object.keys(save.data.best).length > 0;
  const go = (open: () => void) => (): void => { actions.click(); open(); };
  return h('section', { class: 'screen title-screen' },
    h('div', { class: 'title-logo', html: logoSvg() }),
    h('p', { class: 'title-tagline' }, 'とばせ！ もちうさ だいさくせん'),
    h('div', { class: 'title-menu' }, textButton('play', started ? 'つづきから' : 'あそぶ', 'pink big', go(actions.start))),
    h('nav', { class: 'title-tiles' },
      tile('calendar', 'きょうの おだい', 'yellow', dailyDone ? null : '！', go(actions.openDaily)),
      tile('dress', 'おめかし', 'pink', save.newOutfits.length > 0 ? 'NEW' : null, go(actions.openDress)),
      tile('book', 'ずかん', 'green', null, go(actions.openBook))),
    h('div', { class: 'corner top-right' }, wideButton(actions), iconButton('gear', 'せってい', 'blue', go(actions.openSettings))),
    started && h('div', { class: 'corner top-left' }, starCounter(save)));
}

/** 集めた星の数。 */
export function starCounter(save: SaveStore): HTMLElement {
  const chip = h('div', { class: 'chip', html: icon('star') });
  chip.append(h('span', {}, `${save.totalStars}/${STAGES.length * 3}`));
  return chip;
}

/** 道の上の、ステージの印の位置（％）。横長の画面と縦長の画面で並べ方を変える。 */
const SPOTS = {
  wide: [[9, 70], [29, 36], [50, 66], [71, 34], [91, 60]],
  tall: [[25, 88], [72, 73], [27, 56], [72, 39], [38, 22]],
} as const;

/** ステージを選ぶ画面。 */
export function mapScreen(save: SaveStore, world: WorldId, actions: ScreenActions): HTMLElement {
  const info = WORLDS[world - 1]!;
  const next = save.nextToPlay;
  const node = (index: number): HTMLElement => {
    const stage = info.stages[index]!;
    const open = save.isUnlocked(stage.id);
    const record = save.data.best[stage.id];
    const isNext = open && stage.id === next;
    const [wide, tall] = [SPOTS.wide[index]!, SPOTS.tall[index]!];
    const button = h('button', {
      class: `spot${open ? '' : ' is-locked'}${isNext ? ' is-next' : ''}${index === 4 ? ' is-boss' : ''}`,
      style: `--wx:${wide[0]}%;--wy:${wide[1]}%;--tx:${tall[0]}%;--ty:${tall[1]}%;--delay:${index * 60}ms`,
      label: `${stage.id} ${stage.name}${open ? '' : '（まだ あそべません）'}`,
      onClick: () => {
        if (open) {
          actions.click();
          actions.play(stage.id);
        } else actions.denied();
      },
    });
    button.append(
      h('span', { class: 'spot-plate' }, open ? h('b', {}, String(index + 1)) : h('span', { html: icon('lock') })),
      h('span', { class: 'spot-stars', html: open ? [1, 2, 3].map((n) => icon(n <= (record?.stars ?? 0) ? 'star' : 'starEmpty')).join('') : '' }));
    if (isNext) button.append(h('img', { class: 'spot-guide' }));
    const guide = button.querySelector<HTMLImageElement>('.spot-guide');
    if (guide) {
      guide.src = lookOf(save)(stage.mochi[0]!, 'happy');
      guide.alt = '';
    }
    return button;
  };
  const path = (kind: 'wide' | 'tall'): string => {
    const [first, ...rest] = SPOTS[kind];
    let d = `M${first[0]} ${first[1]}`;
    let prev: readonly [number, number] = first;
    for (const p of rest) {
      d += kind === 'wide' ? `C${(prev[0] + p[0]) / 2} ${prev[1]} ${(prev[0] + p[0]) / 2} ${p[1]} ${p[0]} ${p[1]}` : `C${prev[0]} ${(prev[1] + p[1]) / 2} ${p[0]} ${(prev[1] + p[1]) / 2} ${p[0]} ${p[1]}`;
      prev = p;
    }
    return `<svg class="road ${kind}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/><path d="${d}"/><path d="${d}"/></svg>`;
  };
  const turn = (to: number, name: IconName, label: string): HTMLButtonElement => {
    const button = iconButton(name, label, 'yellow', () => { actions.click(); actions.openMap(to as WorldId); });
    if (to < 1 || to > WORLDS.length) button.classList.add('is-hidden');
    return button;
  };
  const board = h('div', { class: 'map-board', html: path('wide') + path('tall') });
  board.append(...info.stages.map((_, i) => node(i)));
  return h('section', { class: `screen map-screen world-${world}` },
    h('header', { class: 'map-head' },
      iconButton('home', 'タイトルへ', 'pink', () => { actions.click(); actions.openTitle(); }),
      h('h1', { class: 'sign' }, h('small', {}, `せかい ${world}`), info.name),
      starCounter(save)),
    board,
    h('footer', { class: 'map-foot' },
      turn(world - 1, 'back', 'まえの せかい'),
      textButton('list', 'せかいを えらぶ', 'green', () => { actions.click(); actions.openWorlds(); }),
      turn(world + 1, 'next', 'つぎの せかい')));
}

/** 図鑑。まだ会っていないキャラクターは影だけにする。 */
export function bookScreen(save: SaveStore, actions: ScreenActions): HTMLElement {
  const visible = STAGES.filter((stage) => save.isReached(stage.id));
  const metTanuki = new Set(visible.flatMap((stage) => stage.layout.pieces.flatMap((p) => (p.type === 'tanuki' ? [p.kind] : []))));
  const card = (met: boolean, image: string, name: string, title: string, text: string): HTMLElement => {
    const picture = h('img', {});
    picture.src = image;
    picture.alt = '';
    return h('article', { class: `card${met ? '' : ' is-unknown'}` }, picture, h('h3', {}, met ? name : '？？？'), h('small', {}, met ? title : 'まだ あっていないよ'), met && h('p', {}, text));
  };
  const notes: Readonly<Record<TanukiKind, string>> = {
    chibi: 'ちいさくて やんちゃ。すぐ はっぱに もどる',
    mame: 'おだんごを もっていった はんにん。くいしんぼう',
    kasa: 'ふろしきに おだんごを どっさり かくしている',
    kabuto: 'かぶとで あたまを まもる。いちどでは たおれない',
    oyabun: 'おだんごの かんむりを かぶった みんなの おやぶん',
    ukiwa: 'うきわで ぽよんと はずむ。じつは およげない',
    okami: 'おやぶんも あたまが あがらない はまの おかみさん',
    mino: 'おちばの ふくろで ゆらゆら。じつは たかい ところが こわい',
    kinoko: 'きのこの かさで ぽよんと はねかえす。あめのひが だいすき',
    obake: 'ふわふわ ういて うらめしや〜。あしは ちゃんと あるよ',
    karakasa: 'かさに ばけた たけやぶの ぬし。おどろかせるのが いきがい',
    sakana: 'さかなの ふくが おきにいり。でも およぐと しずんじゃう',
    otohime: 'うみの そこの おひめさま。たまてばこは あけちゃ だめ！',
    oke: 'ゆおけに はいった がんじょうもの。いつも ほかほか',
    oni: 'かざんで いちばんの ちからもち。まめまきだけは にがて',
    raijin: 'ちいさな くもに のって たいこを どんどこ ならす',
    tengu: 'うちわで おおきな かぜを おこす。はなは ちょっと じまん',
    uchu: 'うちゅうふくで ふわふわ。ちきゅうの おだんごが こいしい',
    daio: 'おつきさまを おおきな おだんごだと おもっている だいおう',
  };
  return h('section', { class: 'screen book-screen' },
    h('header', { class: 'map-head' }, iconButton('back', 'もどる', 'pink', () => { actions.click(); actions.openTitle(); }), h('h1', { class: 'sign' }, 'なかま ずかん'), h('span', { class: 'spacer' })),
    h('div', { class: 'book-pages' },
      h('h2', {}, 'もちうさ'),
      h('div', { class: 'cards' }, ...(Object.keys(MOCHI) as MochiKind[]).map((kind) => card(save.metMochi.has(kind), lookOf(save)(kind), MOCHI[kind].name, MOCHI[kind].title, MOCHI[kind].description))),
      h('h2', {}, 'まめだぬき'),
      h('div', { class: 'cards' }, ...(Object.keys(TANUKI) as TanukiKind[]).map((kind) => card(metTanuki.has(kind), tanukiImage(kind), TANUKI[kind].name, `${TANUKI[kind].points.toLocaleString('en-US')} てん`, notes[kind])))));
}
