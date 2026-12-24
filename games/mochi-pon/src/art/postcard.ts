/** 世界の景色を 1 枚にまとめた、絵はがきのような絵。世界の一覧と、お話の背景に使う。 */
import { createRandom, range } from '../core/random';
import type { WorldId } from '../game/stages/types';
import { linear, round, toDataUrl, uid } from './svg';
import type { Art } from './svg';
import { WORLD_LOOKS } from './worlds/index';

/** 絵の大きさと、地面の高さ（目盛り）。 */
const SIZE = { w: 800, h: 500, ground: 400 } as const;

/** 景色のどこを切り取るか。それぞれの世界の、名物が入る所。左端の位置。 */
const VIEWS: Readonly<Record<WorldId, number>> = { 1: 580, 2: 230, 3: 680, 4: 480, 5: 860, 6: 740, 7: 800, 8: 710, 9: 900, 10: 740 };

/** 山のてっぺんまで入るように、景色を少し縮める割合。 */
const SHRINK = 0.8;

/** 絵はがき。 */
export function postcardArt(world: WorldId): Art {
  const { sky, stars, celestial, cloud, cloudAlpha = 1, scenery, soil } = WORLD_LOOKS[world];
  const random = createRandom(world * 19);
  const id = uid('p');
  const { w, h, ground } = SIZE;
  const twinkles = Array.from({ length: stars }, () => `<circle cx="${round(range(random, 0, w))}" cy="${round(range(random, 0, ground * 0.6))}" r="${round(range(random, 1, 3))}"/>`).join('');
  const layers = (['far', 'middle', 'near'] as const).map((depth) => `<g transform="translate(${-VIEWS[world] * SHRINK} ${ground}) scale(${SHRINK})">${scenery[depth]()}</g>`).join('');
  const body = `<defs>${linear(id, sky)}</defs><rect width="${w}" height="${h}" fill="url(#${id})"/><g fill="#fff" opacity="0.8">${twinkles}</g>
<g transform="translate(610 120) scale(0.72)">${celestial().body}</g><g opacity="${cloudAlpha}"><g transform="translate(160 96) scale(0.72)">${cloud(0).body}</g><g transform="translate(410 66) scale(0.5)">${cloud(1).body}</g></g>${layers}
<rect y="${ground}" width="${w}" height="${h - ground}" fill="${soil.soil}"/><rect y="${ground}" width="${w}" height="26" fill="${soil.cap}"/><path d="M0 ${ground + 3}H${w}" stroke="${soil.capLight}" stroke-width="8"/><path d="M0 ${ground + 27}H${w}" stroke="${soil.capInk}" stroke-width="4"/>`;
  return { body, box: { x: 0, y: 0, w, h }, unit: 100 };
}

const cache = new Map<WorldId, string>();

/** 絵はがきを、img や背景に渡せる URL にする。 */
export function postcardImage(world: WorldId): string {
  let url = cache.get(world);
  if (!url) cache.set(world, (url = toDataUrl(postcardArt(world), 640)));
  return url;
}
