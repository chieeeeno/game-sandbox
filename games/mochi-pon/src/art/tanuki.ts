/** まめだぬきの絵。 */
import { TANUKI } from '../game/tanuki';
import type { TanukiKind } from '../game/tanuki';
import type { TanukiFace, TanukiRig } from './characters';
import { INK } from './svg';
import type { Art } from './svg';

/** 1 種類ぶんの部品をまとめて描く。 */
export function tanukiRig(kind: TanukiKind): TanukiRig {
  const unit = 100 / TANUKI[kind].radius;
  const art = (body: string): Art => ({ body, box: { x: -150, y: -170, w: 300, h: 290 }, unit });
  const eyes: Record<TanukiFace, string> = {
    idle: '<g fill="#3b2a24" stroke="none"><circle cx="-34" cy="-18" r="10"/><circle cx="34" cy="-18" r="10"/></g>', blink: '<path d="M-46 -18h24M22 -18h24"/>',
    scared: '<circle cx="-34" cy="-18" r="14" fill="#fff"/><circle cx="34" cy="-18" r="14" fill="#fff"/>', hurt: '<path d="M-46 -28l20 10l-20 10M46 -28l-20 10l20 10"/>', laugh: '<path d="M-48 -12q14 -18 28 0M20 -12q14 -18 28 0"/>',
  };
  const face = (f: TanukiFace): Art => art(`<g fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round">${eyes[f]}<path d="M-12 12q12 12 24 0"/></g>`);
  return {
    tail: { body: `<ellipse cx="30" cy="-20" rx="40" ry="26" fill="#8a5a3c" stroke="${INK}" stroke-width="8"/>`, box: { x: -20, y: -60, w: 100, h: 80 }, unit },
    tailAt: { x: 60, y: 60 },
    body: art(`<circle cx="-62" cy="-70" r="24" fill="#8a5a3c" stroke="${INK}" stroke-width="8"/><circle cx="62" cy="-70" r="24" fill="#8a5a3c" stroke="${INK}" stroke-width="8"/><circle r="96" fill="#b98357" stroke="${INK}" stroke-width="8"/><ellipse cy="42" rx="58" ry="46" fill="#f5e2c4"/>`),
    faces: { idle: face('idle'), blink: face('blink'), scared: face('scared'), hurt: face('hurt'), laugh: face('laugh') },
    hat: art(`<path d="M0 -92q-34 -34 6 -58q40 24 -6 58z" fill="#7cc653" stroke="${INK}" stroke-width="7"/>`),
  };
}
