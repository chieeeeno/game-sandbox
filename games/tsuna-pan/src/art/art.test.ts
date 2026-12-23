// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { SHAPES } from '../game/board';
import { BREAD_KINDS } from '../game/breads';
import { GUEST_IDS } from '../game/guests';
import { logoSvg } from '../ui/logo';
import { bombArt } from './bombs';
import { BOARD_FACES, BREAD_FACES, breadArt } from './breads';
import { PARTICLE_KINDS, particleArt } from './effects';
import { GUEST_MOODS, guestArt, guestImage } from './guests';
import { icon } from './icons';
import { breadImage, chefArt, chefImage } from './portrait';
import { awningArt, clothArt, lampArt, raysArt, rimArt, shelfArt, windowArt } from './scene';
import { toDataUrl, toSvg } from './svg';
import type { Art } from './svg';

/** SVG として正しく読めて、壊れた数値が混ざっていないこと。 */
function expectDrawable(art: Art, name: string): void {
  const svg = toSvg(art, 200);
  expect(svg, name).not.toMatch(/NaN|undefined|Infinity|\[object/);
  const document = new DOMParser().parseFromString(svg, 'image/svg+xml');
  expect(document.querySelector('parsererror'), name).toBeNull();
  // 開いたタグと閉じたタグの数が合っているか。合わないとブラウザは何も描かない
  const opened = svg.match(/<[a-zA-Z][^>]*[^/]>/g)?.length ?? 0;
  const closed = svg.match(/<\/[a-zA-Z]+>/g)?.length ?? 0;
  expect(opened, name).toBe(closed);
  // 同じ名前のグラデーションがあると、色が入れ替わってしまう
  const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  expect(new Set(ids).size, name).toBe(ids.length);
}

describe('どうぶつパン', () => {
  it.each(BREAD_KINDS)('%s の、すべての表情が描ける', (kind) => {
    for (const face of BREAD_FACES) expectDrawable(breadArt(kind, face), face);
    // 表情を変えたら、絵も変わる
    expect(new Set(BREAD_FACES.map((face) => breadArt(kind, face).body)).size).toBe(BREAD_FACES.length);
  });

  it('かごの中で使う表情は、すべての表情にふくまれる', () => {
    expect(BREAD_FACES).toEqual(expect.arrayContaining([...BOARD_FACES]));
    expect(BREAD_FACES.length).toBeGreaterThan(BOARD_FACES.length);
  });

  it('当たり判定と同じ大きさで描かれる', () => {
    expect(100 / breadArt('tsuna', 'idle', 0.6).unit).toBeCloseTo(0.6);
    expect(100 / breadArt('kon', 'idle', 1.02).unit).toBeCloseTo(1.02);
  });

  it('画像の URL は使い回し、表情ごとに違う', () => {
    expect(breadImage('moka')).toBe(breadImage('moka'));
    expect(breadImage('moka')).not.toBe(breadImage('moka', 'happy'));
    expect(chefImage()).toMatch(/^data:image\/svg\+xml,/);
    expectDrawable(chefArt(), 'chef');
  });
});

describe('お客さん', () => {
  it.each(GUEST_IDS)('%s の、すべての気持ちが描ける', (id) => {
    for (const mood of GUEST_MOODS) expectDrawable(guestArt(id, mood), mood);
    expect(new Set(GUEST_MOODS.map((mood) => guestImage(id, mood))).size).toBe(GUEST_MOODS.length);
    expect(guestImage(id, 'wait')).toBe(guestImage(id, 'wait'));
  });
});

describe('ボムとお店', () => {
  it('ボムは 4 種類とも描ける', () => {
    for (const kind of ['corn', 'clock', 'coin', 'star'] as const) expectDrawable(bombArt(kind), kind);
  });

  it('かごは、どちらの形でも描けて、ふちが布の外側を囲む', () => {
    for (const shape of Object.values(SHAPES)) {
      const [cloth, rim] = [clothArt(shape, shape.height + 1.6), rimArt(shape, shape.height + 1.6)];
      expectDrawable(cloth, 'cloth');
      expectDrawable(rim, 'rim');
      expect(rim.box.w).toBeGreaterThan(cloth.box.w);
    }
  });

  it('背景・粒・アイコン・ロゴが描ける', () => {
    for (const art of [awningArt('red'), awningArt('white'), windowArt(), lampArt(), raysArt(), ...[0, 1, 2].map(shelfArt)]) expectDrawable(art, 'shop');
    for (const kind of PARTICLE_KINDS) expectDrawable(particleArt(kind), kind);
    for (const name of ['pause', 'shake', 'coin', 'order', 'clock', 'expand', 'shrink', 'musicOff', 'crown', 'help'] as const) expect(icon(name)).toMatch(/^<svg.*<\/svg>$/s);
    expect(logoSvg()).toContain('つなパン！');
  });

  it('SVG を画像の URL にしても、中身は変わらない', () => {
    const art = particleArt('star');
    expect(decodeURIComponent(toDataUrl(art, 100).split(',').slice(1).join(','))).toBe(toSvg(art, 100));
  });
});
