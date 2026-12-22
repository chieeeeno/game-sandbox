/** 画面の部品を作る小さな道具。 */

/** 部品に付ける属性。on で始まる名前は、出来事への反応として扱う。 */
export type Attributes = Readonly<Record<string, string | boolean | ((event: Event) => void) | undefined>>;

/**
 * 画面の部品を作る。文字はそのまま文字として入るので、タグとして解釈されることはない。
 * @param tag 部品の種類
 * @param attributes 属性
 * @param children 中に入れる物
 * @returns 作った部品
 */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Attributes = {},
  ...children: readonly (Node | string | null)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === false) continue;
    if (typeof value === 'function') element.addEventListener(name.replace(/^on/, ''), value);
    else element.setAttribute(name, value === true ? '' : value);
  }
  element.append(...children.filter((child): child is Node | string => child !== null));
  return element;
}

/**
 * 画面の部品を探す。見つからないのは作り間違いなので、すぐに分かるようエラーにする。
 * @param root 探す範囲
 * @param selector 探す条件
 * @returns 見つかった部品
 */
export function find<T extends HTMLElement = HTMLElement>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`画面の部品が見つかりません: ${selector}`);
  return element;
}

/**
 * 数値を 3 桁ごとに区切る。
 * @param value 数値
 * @returns 区切った文字
 */
export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

/**
 * 秒数を「分:秒」の形にする。
 * @param seconds 秒数
 * @returns 文字
 */
export function formatTime(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
