/**
 * 絵の部品。
 *
 * このゲームの絵は、すべて SVG として描いている。ゲーム中は画面の細かさに合わせて
 * テクスチャにし、メニュー画面ではそのまま画像として使う。
 */

/** 1 枚の絵。原点は物の中心で、下が正。 */
export interface Art {
  /** SVG の中身。 */
  readonly body: string;
  /** 描く範囲。 */
  readonly box: ArtBox;
  /** 1 メートルが何目盛りか。 */
  readonly unit: number;
}

/** 描く範囲。x と y は左上。 */
export interface ArtBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** 輪郭線の色。黒ではなく焦げ茶にして、やわらかく見せる。 */
export const INK = '#5b3a2e';

/** 絵を、指定した幅の SVG にする。 */
export function toSvg({ body, box }: Art, width: number): string {
  const height = (width * box.h) / box.w;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${round(width)}" height="${round(height)}" viewBox="${box.x} ${box.y} ${box.w} ${box.h}">${body}</svg>`;
}

/** 絵を、画像の URL として使える形にする。 */
export function toDataUrl(art: Art, width = art.box.w): string {
  return `data:image/svg+xml,${encodeURIComponent(toSvg(art, width))}`;
}

/** 中心が原点の、縦横の大きさから範囲を作る。pad は輪郭線や影のための余白。 */
export function centered(w: number, h: number, pad: number): ArtBox {
  return { x: -w / 2 - pad, y: -h / 2 - pad, w: w + pad * 2, h: h + pad * 2 };
}

/** 小数点以下 2 桁までにする。SVG の文字列が長くなりすぎないようにする。 */
export function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** 点をつないだ、閉じた線。 */
export function polygonPath(points: readonly (readonly [number, number])[]): string {
  return `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}Z`;
}

/** 頂点を丸めた、閉じた線。r は角の丸み。 */
export function roundedPath(points: readonly (readonly [number, number])[], r: number): string {
  const parts = points.map((p, i) => {
    const prev = points[(i + points.length - 1) % points.length]!;
    const next = points[(i + 1) % points.length]!;
    const from = toward(p, prev, r);
    const to = toward(p, next, r);
    return `${i === 0 ? 'M' : 'L'}${round(from[0])} ${round(from[1])}Q${round(p[0])} ${round(p[1])} ${round(to[0])} ${round(to[1])}`;
  });
  return `${parts.join('')}Z`;
}

function toward(from: readonly [number, number], to: readonly [number, number], r: number): [number, number] {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy) || 1;
  const d = Math.min(r, len / 2);
  return [from[0] + (dx / len) * d, from[1] + (dy / len) * d];
}

let nextId = 0;

/** 同じページに並べても重ならない、グラデーションなどの名前。 */
export function uid(prefix: string): string {
  return `${prefix}${(nextId++).toString(36)}`;
}

/** 上から下へのグラデーション。stops は [位置, 色] または [位置, 色, 濃さ]。 */
export function linear(id: string, stops: readonly (readonly [number, string, number?])[], vector = 'x1="0" y1="0" x2="0" y2="1"'): string {
  return `<linearGradient id="${id}" ${vector}>${stopTags(stops)}</linearGradient>`;
}

/** 中心から外へのグラデーション。 */
export function radial(id: string, stops: readonly (readonly [number, string, number?])[], shape = 'cx="0.5" cy="0.5" r="0.5"'): string {
  return `<radialGradient id="${id}" ${shape}>${stopTags(stops)}</radialGradient>`;
}

function stopTags(stops: readonly (readonly [number, string, number?])[]): string {
  return stops.map(([at, color, opacity]) => `<stop offset="${at}" stop-color="${color}"${opacity === undefined ? '' : ` stop-opacity="${opacity}"`}/>`).join('');
}
