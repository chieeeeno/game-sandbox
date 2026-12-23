// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { MATERIALS } from '../game/materials';
import type { MaterialId } from '../game/materials';
import { MOCHI } from '../game/mochi';
import type { MochiKind } from '../game/mochi';
import { STAGES, worldOf, WORLDS } from '../game/stages/index';
import { TANUKI } from '../game/tanuki';
import type { TanukiKind } from '../game/tanuki';
import { celestialArt, cloudArt, sceneryArt } from './backdrop';
import { blockArt } from './blocks';
import { PARTICLE_KINDS, particleArt } from './effects';
import { icon } from './icons';
import { gliderArt, mochiRig } from './mochi';
import { mochiPortrait, tanukiPortrait } from './portrait';
import { postcardArt } from './postcard';
import { EMOTE_KINDS, emoteArt } from './emotes';
import { BALLOON_COLORS, balloonArt, bellArt, dangoPileArt, drumArt, fireworkArt, geyserArt, kinokoArt, kurageArt, lastAimArt, orbitArt, planetArt, slingArt, spoutArt, stemArt, swirlArt, thunderArt, toriiArt } from './props';
import { toDataUrl, toSvg } from './svg';
import type { Art } from './svg';
import { tanukiRig } from './tanuki';
import { deepGroundArt, groundArt, groundDecorArt, terrainArt } from './terrain';

/** SVG として正しく読めて、壊れた数値が混ざっていないこと。 */
function expectDrawable(art: Art, name: string): void {
  const svg = toSvg(art, 200);
  expect(svg, name).not.toMatch(/NaN|undefined|Infinity|\[object/);
  const document = new DOMParser().parseFromString(svg, 'image/svg+xml');
  expect(document.querySelector('parsererror'), name).toBeNull();
  // 開いたタグと閉じたタグの数が合っているか。合わないとブラウザは何も描かない
  const opened = svg.match(/<[a-zA-Z](?:[^>]*[^/>])?>/g)?.length ?? 0;
  const closed = svg.match(/<\/[a-zA-Z]+>/g)?.length ?? 0;
  expect(opened, name).toBe(closed);
  // 同じ名前のグラデーションがあると、色が入れ替わってしまう
  const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  expect(new Set(ids).size, name).toBe(ids.length);
  // 部品ごとに別の画像になるので、使う色や形は、同じ絵の中に用意してあること
  const used = [...svg.matchAll(/(?:url\(#|href="#)([^)"]+)/g)].map((m) => m[1]);
  expect(used.filter((id) => !ids.includes(id)), name).toEqual([]);
}

describe('キャラクター', () => {
  it.each(Object.keys(MOCHI) as MochiKind[])('もちうさ %s の部品がすべて描ける', (kind) => {
    const rig = mochiRig(kind);
    expectDrawable(rig.body, 'body');
    expectDrawable(rig.ears.left, 'left');
    expectDrawable(rig.ears.right, 'right');
    for (const [face, art] of Object.entries(rig.faces)) expectDrawable(art, face);
    expectDrawable(mochiPortrait(kind), 'portrait');
  });

  it.each(Object.keys(TANUKI) as TanukiKind[])('まめだぬき %s の部品がすべて描ける', (kind) => {
    const rig = tanukiRig(kind);
    for (const art of [rig.body, rig.tail, rig.hat, tanukiPortrait(kind)]) expectDrawable(art, 'parts');
    for (const [face, art] of Object.entries(rig.faces)) expectDrawable(art, face);
  });

  it('体の大きさが違っても、当たり判定と同じ大きさで描かれる', () => {
    for (const [kind, spec] of Object.entries(MOCHI)) expect(100 / mochiRig(kind as MochiKind).body.unit).toBeCloseTo(spec.radius);
    for (const [kind, spec] of Object.entries(TANUKI)) expect(100 / tanukiRig(kind as TanukiKind).body.unit).toBeCloseTo(spec.radius);
  });
});

describe('積み木と小道具', () => {
  it.each(Object.keys(MATERIALS) as MaterialId[])('%s は、どの形・傷み具合でも描ける', (material) => {
    for (const damage of [0, 1, 2] as const) {
      expectDrawable(blockArt(material, { form: 'box', w: 3, h: 0.5 }, damage), 'beam');
      expectDrawable(blockArt(material, { form: 'box', w: 0.5, h: 3 }, damage), 'post');
      expectDrawable(blockArt(material, { form: 'roof', w: 3, h: 1.2 }, damage), 'roof');
      expectDrawable(blockArt(material, { form: 'ball', r: 0.9 }, damage), 'ball');
    }
  });

  it('同じ積み木は、いつ描いても同じ模様になる', () => {
    const plain = (art: Art): string => art.body.replace(/(id="|url\(#)[a-z0-9]+/gi, '$1');
    const shape = { form: 'box', w: 2, h: 0.5 } as const;
    expect(plain(blockArt('stone', shape, 1))).toBe(plain(blockArt('stone', shape, 1)));
  });

  it('小道具と粒が描ける', () => {
    for (const art of [fireworkArt(), bellArt(), drumArt(), slingArt('front'), slingArt('back'), dangoPileArt(), lastAimArt(), ...BALLOON_COLORS.map((_, hue) => balloonArt(hue))]) expectDrawable(art, 'prop');
    for (const art of [kinokoArt(), stemArt(1.2), kurageArt(), toriiArt(0), toriiArt(1), swirlArt(), geyserArt(), spoutArt(), thunderArt(), planetArt(1, 0), planetArt(0.7, 5), orbitArt(4), gliderArt()]) expectDrawable(art, 'gimmick');
    for (const kind of EMOTE_KINDS) expectDrawable(emoteArt(kind), kind);
    for (const kind of PARTICLE_KINDS) expectDrawable(particleArt(kind), kind);
  });
});

describe('景色', () => {
  it.each(WORLDS.map((w) => w.id))('世界 %i の背景と地面が描ける', (world) => {
    expectDrawable(postcardArt(world), 'postcard');
    for (const depth of ['far', 'middle', 'near'] as const) expectDrawable(sceneryArt(world, depth), depth);
    for (const i of [0, 1, 2, 3]) expectDrawable(groundDecorArt(world, i), `decor${i}`);
    for (const art of [celestialArt(world), cloudArt(world, 1), groundArt(world), deepGroundArt(world)]) expectDrawable(art, 'scenery');
  });

  it('すべてのステージの足場が描ける', () => {
    for (const stage of STAGES) for (const terrain of stage.layout.terrain) expectDrawable(terrainArt(terrain, worldOf(stage.id)), stage.id);
  });
});

describe('画像の URL', () => {
  it('記号が混ざっていても、そのまま img に渡せる', () => {
    const url = toDataUrl(fireworkArt());
    expect(url.startsWith('data:image/svg+xml,')).toBe(true);
    expect(url).not.toMatch(/[#<>"\s]/);
    expect(decodeURIComponent(url)).toContain('<svg');
  });

  it('アイコンは読み上げの邪魔をしない', () => {
    expect(icon('pause')).toContain('aria-hidden="true"');
  });
});
