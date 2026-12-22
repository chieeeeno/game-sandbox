/** タイトル・出撃前・結果などの画面。 */
import type { Progress, Rank, Settings, StageId } from '../core/storage';
import type { StageResult } from '../game/scoring';
import { formatNumber, formatTime, h } from './dom';

/** 一覧に出すステージの情報。 */
export interface StageSummary {
  /** 番号。 */
  readonly id: StageId;
  /** 表示名。 */
  readonly title: string;
  /** 作戦名。 */
  readonly codename: string;
  /** 出撃前の説明。 */
  readonly briefing: string;
}

/** 選べる項目のボタン。 */
interface MenuItem {
  /** 表示する文字。 */
  readonly label: string;
  /** 選んだときの処理。 */
  readonly action: () => void;
  /** 目立たせるか。 */
  readonly primary?: boolean;
}

/**
 * 縦に並んだ選択肢を作る。
 * @param items 選択肢
 * @returns 部品
 */
function menu(items: readonly MenuItem[]): HTMLElement {
  return h(
    'nav',
    { class: 'menu' },
    ...items.map((item) =>
      h('button', { type: 'button', class: item.primary ? 'primary' : '', onclick: item.action }, item.label),
    ),
  );
}

/** タイトル画面で選べること。 */
export interface TitleActions {
  /** 出撃する。 */
  readonly start: () => void;
  /** ミッションを選ぶ。 */
  readonly select: () => void;
  /** 操作説明を見る。 */
  readonly help: () => void;
  /** 設定を変える。 */
  readonly settings: () => void;
}

/**
 * タイトル画面を作る。
 * @param progress 進み具合
 * @param actions 選べること
 * @returns 画面
 */
export function titleScreen(progress: Progress, actions: TitleActions): HTMLElement {
  const resume = progress.unlocked > 1 && !progress.completed;
  return h(
    'div',
    { class: 'screen title' },
    h('header', {}, h('h1', {}, h('span', {}, 'ASTRA'), h('span', {}, 'LANCE')), h('p', {}, 'アストラ・ランス')),
    menu([
      { label: resume ? `ミッション ${progress.unlocked} から出撃` : '出撃', action: actions.start, primary: true },
      { label: 'ミッション選択', action: actions.select },
      { label: '操作説明', action: actions.help },
      { label: '設定', action: actions.settings },
    ]),
  );
}

/**
 * ミッションを選ぶ画面を作る。
 * @param stages ステージの一覧
 * @param progress 進み具合
 * @param choose 選んだときの処理
 * @param back 戻る処理
 * @returns 画面
 */
export function selectScreen(
  stages: readonly StageSummary[],
  progress: Progress,
  choose: (id: StageId) => void,
  back: () => void,
): HTMLElement {
  return h(
    'div',
    { class: 'screen select' },
    h('h2', {}, 'ミッション選択'),
    h(
      'div',
      { class: 'cards' },
      ...stages.map((stage) => {
        const open = stage.id <= progress.unlocked || progress.completed;
        const best = progress.best[stage.id];
        return h(
          'button',
          { type: 'button', class: `card s${stage.id}`, disabled: !open, onclick: () => choose(stage.id) },
          h('small', {}, `MISSION ${stage.id}`),
          h('strong', {}, stage.title),
          h('span', { class: 'best' }, open ? (best ? `最高 ${formatNumber(best.score)}　評価 ${best.rank}` : '未クリア') : '前のミッションをクリアすると選べます'),
        );
      }),
    ),
    menu([{ label: '戻る', action: back }]),
  );
}

/** 出撃前の画面。読み込みが終わると出撃できるようになる。 */
export interface BriefingScreen {
  /** 画面。 */
  readonly element: HTMLElement;
  /**
   * 読み込みの進み具合を伝える。
   * @param ratio 0〜1
   */
  progress(ratio: number): void;
  /**
   * 出撃できるようにする。
   * @param launch 出撃する処理
   */
  ready(launch: () => void): void;
}

/**
 * 出撃前の画面を作る。
 * @param stage ステージの情報
 * @returns 画面と操作
 */
export function briefingScreen(stage: StageSummary): BriefingScreen {
  const bar = h('i');
  const button = h('button', { type: 'button', class: 'primary', disabled: true }, '準備中');
  const element = h(
    'div',
    { class: `screen briefing s${stage.id}` },
    h('small', {}, `MISSION ${stage.id}　${stage.codename}`),
    h('h2', {}, stage.title),
    h('p', {}, stage.briefing),
    h('div', { class: 'loading' }, bar),
    h('nav', { class: 'menu' }, button),
  );
  return {
    element,
    progress: (ratio) => (bar.style.transform = `scaleX(${ratio})`),
    ready: (launch) => {
      bar.style.transform = 'scaleX(1)';
      button.disabled = false;
      button.textContent = '出撃';
      button.addEventListener('click', launch, { once: true });
      button.focus();
    },
  };
}

/** 一時停止の画面で選べること。 */
export interface PauseActions {
  /** 再開する。 */
  readonly resume: () => void;
  /** 確認地点からやり直す。 */
  readonly retry: () => void;
  /** 操作説明を見る。 */
  readonly help: () => void;
  /** 設定を変える。 */
  readonly settings: () => void;
  /** タイトルへ戻る。 */
  readonly quit: () => void;
}

/**
 * 一時停止の画面を作る。
 * @param actions 選べること
 * @returns 画面
 */
export function pauseScreen(actions: PauseActions): HTMLElement {
  return h(
    'div',
    { class: 'screen dim pause' },
    h('h2', {}, '一時停止'),
    menu([
      { label: '再開', action: actions.resume, primary: true },
      { label: '確認地点からやり直す', action: actions.retry },
      { label: '操作説明', action: actions.help },
      { label: '設定', action: actions.settings },
      { label: 'タイトルへ戻る', action: actions.quit },
    ]),
  );
}

/**
 * 撃墜されたときの画面を作る。
 * @param retry 続ける処理
 * @param quit タイトルへ戻る処理
 * @returns 画面
 */
export function defeatScreen(retry: () => void, quit: () => void): HTMLElement {
  return h(
    'div',
    { class: 'screen dim defeat' },
    h('h2', {}, '撃墜されました'),
    h('p', {}, '最後に通過した確認地点から再出撃できます。'),
    menu([
      { label: '再出撃', action: retry, primary: true },
      { label: 'タイトルへ戻る', action: quit },
    ]),
  );
}

/**
 * 評価に添える言葉を選ぶ。
 * @param rank 評価
 * @returns 言葉
 */
export function rankComment(rank: Rank): string {
  return { S: '完璧な飛行', A: '見事な戦果', B: '確かな腕前', C: '任務達成', D: '辛くも生還' }[rank];
}

/**
 * 結果の画面を作る。
 * @param stage ステージの情報
 * @param result 結果
 * @param record 最高記録を更新したか
 * @param next 次へ進む処理
 * @param again もう一度遊ぶ処理
 * @param quit タイトルへ戻る処理
 * @returns 画面
 */
export function resultScreen(
  stage: StageSummary,
  result: StageResult,
  record: boolean,
  next: () => void,
  again: () => void,
  quit: () => void,
): HTMLElement {
  const rows: [string, string][] = [
    ['撃墜', `${result.kills} / ${result.spawned}`],
    ['最大連続撃墜', String(result.maxChain)],
    ['受けたダメージ', String(result.damageTaken)],
    ['再出撃', `${result.retries} 回`],
    ['所要時間', formatTime(result.time)],
    ['撃墜率ボーナス', `+${formatNumber(result.killBonus)}`],
    ['生還ボーナス', `+${formatNumber(result.safetyBonus)}`],
  ];
  return h(
    'div',
    { class: 'screen dim result' },
    h('small', {}, `MISSION ${stage.id}　${stage.codename}`),
    h('h2', {}, stage.title),
    h(
      'div',
      { class: 'report' },
      h('dl', {}, ...rows.flatMap(([name, value]) => [h('dt', {}, name), h('dd', {}, value)])),
      h(
        'div',
        { class: 'grade' },
        h('span', { class: `rank ${result.rank}` }, result.rank),
        h('p', {}, rankComment(result.rank)),
        h('strong', {}, formatNumber(result.score)),
        record ? h('em', {}, '最高記録を更新') : null,
      ),
    ),
    menu([
      { label: stage.id === 3 ? '結末へ' : '次のミッションへ', action: next, primary: true },
      { label: 'もう一度', action: again },
      { label: 'タイトルへ戻る', action: quit },
    ]),
  );
}

/** 結末の文章。 */
const EPILOGUE = [
  '要塞タルタロスは、黒い星へ沈んでいった。',
  '中枢を失った無人艦隊は、次々と灯を落としていく。',
  '閉ざされていた航路に、もう一度、人の声が戻ってきた。',
];

/**
 * 結末の画面を作る。
 * @param total 3 つのミッションの最高得点の合計
 * @param quit タイトルへ戻る処理
 * @returns 画面
 */
export function endingScreen(total: number, quit: () => void): HTMLElement {
  return h(
    'div',
    { class: 'screen ending' },
    ...EPILOGUE.map((text) => h('p', {}, text)),
    h('h2', {}, 'おかえり、ランス隊。'),
    h('p', { class: 'total' }, `総合得点　${formatNumber(total)}`),
    menu([{ label: 'タイトルへ戻る', action: quit, primary: true }]),
  );
}

/** 操作説明の表。 */
const CONTROLS: readonly (readonly [string, string, string, string])[] = [
  ['移動', 'WASD・矢印・マウス', '画面の左側をなぞる', '左スティック'],
  ['機銃', 'Space・左クリック', '自動（ボタンでも可）', 'A・RT'],
  ['ミサイル', 'K・右クリックを長押しして離す', '「ミサイル」を長押しして離す', 'X・LT を長押しして離す'],
  ['回避', 'Q・E・左右キーを 2 回', '「回避」', 'B'],
  ['加速・減速', 'Shift・C', '「加速」「減速」', 'RB・LB'],
  ['一時停止', 'Esc', '右上のボタン', 'START'],
];

/**
 * 操作説明の画面を作る。
 * @param back 戻る処理
 * @returns 画面
 */
export function helpScreen(back: () => void): HTMLElement {
  return h(
    'div',
    { class: 'screen dim help' },
    h('h2', {}, '操作説明'),
    h(
      'table',
      {},
      h('thead', {}, h('tr', {}, ...['', 'PC', 'スマホ', 'ゲームパッド'].map((text) => h('th', {}, text)))),
      h('tbody', {}, ...CONTROLS.map(([name, ...cells]) => h('tr', {}, h('th', {}, name), ...cells.map((text) => h('td', {}, text))))),
    ),
    h(
      'p',
      {},
      '道中は自動で前へ進みます。ボス戦では自由に飛び回れます。減速すると小回りが利き、回避中は敵の弾を弾きます。',
    ),
    menu([{ label: '戻る', action: back, primary: true }]),
  );
}

/** 設定で選べる値。 */
type Choice<T> = readonly [value: T, label: string];

/**
 * いくつかの値から 1 つを選ぶ行を作る。
 * @param name 項目の名前
 * @param choices 選べる値
 * @param current 現在の値
 * @param change 変えたときの処理
 * @returns 行
 */
function choiceRow<T>(name: string, choices: readonly Choice<T>[], current: T, change: (value: T) => void): HTMLElement {
  const buttons = choices.map(([value, label]) => {
    const button = h('button', { type: 'button', role: 'radio', 'aria-checked': String(value === current) }, label);
    button.addEventListener('click', () => {
      for (const other of buttons) other.setAttribute('aria-checked', String(other === button));
      change(value);
    });
    return button;
  });
  return h('div', { class: 'row' }, h('span', {}, name), h('div', { class: 'choices', role: 'radiogroup', 'aria-label': name }, ...buttons));
}

/**
 * 音量を変える行を作る。
 * @param name 項目の名前
 * @param id 部品の名前
 * @param current 現在の値（0〜1）
 * @param change 変えたときの処理
 * @returns 行
 */
function volumeRow(name: string, id: string, current: number, change: (value: number) => void): HTMLElement {
  const slider = h('input', { type: 'range', id, min: '0', max: '10', step: '1', value: String(Math.round(current * 10)) });
  slider.addEventListener('input', () => change(Number(slider.value) / 10));
  return h('div', { class: 'row' }, h('label', { for: id }, name), slider);
}

/**
 * 設定の画面を作る。
 * @param settings 現在の設定。変更はこの値に直接書き込む
 * @param changed 変えたときの処理
 * @param back 戻る処理
 * @returns 画面
 */
export function settingsScreen(settings: Settings, changed: () => void, back: () => void): HTMLElement {
  const assign = <K extends keyof Settings>(key: K) => {
    return (value: Settings[K]): void => {
      settings[key] = value;
      changed();
    };
  };
  const automatic = [
    ['auto', '自動'],
    ['on', '使う'],
    ['off', '使わない'],
  ] as const;
  return h(
    'div',
    { class: 'screen dim settings' },
    h('h2', {}, '設定'),
    h(
      'div',
      { class: 'rows' },
      choiceRow('難易度', [['easy', 'やさしい'], ['normal', 'ふつう'], ['hard', 'むずかしい']], settings.difficulty, assign('difficulty')),
      choiceRow('画質', [['auto', '自動'], ['low', '軽い'], ['medium', '標準'], ['high', '高い'], ['ultra', '最高']], settings.quality, assign('quality')),
      volumeRow('音楽', 'music', settings.music, assign('music')),
      volumeRow('効果音', 'effects', settings.effects, assign('effects')),
      choiceRow('上下の操作', [[false, 'そのまま'], [true, '逆にする']], settings.invertY, assign('invertY')),
      choiceRow('機銃の自動射撃', automatic, settings.autoFire, assign('autoFire')),
      choiceRow('ボス戦の旋回補助', automatic, settings.turnAssist, assign('turnAssist')),
    ),
    h('p', {}, '難易度の変更は、次の出撃から反映されます。「自動」の補助は、スマホで遊ぶときだけ働きます。'),
    menu([{ label: '戻る', action: back, primary: true }]),
  );
}
