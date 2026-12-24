/** 画面の部品を組み立てるための、小さな道具。 */

/** 部品の中に入れられる物。null や false は無視する。 */
export type Child = Node | string | null | false | undefined;

/** 部品の設定。 */
export interface Props {
  readonly class?: string;
  readonly style?: string;
  readonly label?: string;
  readonly disabled?: boolean;
  readonly onClick?: () => void;
  /** SVG などを、そのまま中身にする。遊ぶ人が入力した文字は決して渡さない。 */
  readonly html?: string;
}

/** 部品を作る。 */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (props.class) element.className = props.class;
  if (props.style) element.setAttribute('style', props.style);
  if (props.label) element.setAttribute('aria-label', props.label);
  if (props.html !== undefined) element.innerHTML = props.html;
  if (element instanceof HTMLButtonElement) {
    element.type = 'button';
    element.disabled = props.disabled ?? false;
  }
  if (props.onClick) element.addEventListener('click', props.onClick);
  element.append(...children.filter((c): c is Node | string => c !== null && c !== undefined && c !== false));
  return element;
}

/** 得点を 3 桁ごとに区切る。 */
export function formatScore(score: number): string {
  return Math.round(score).toLocaleString('en-US');
}
