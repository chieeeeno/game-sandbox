/** もちうさの絵。 */
import { MOCHI } from '../game/mochi';
import type { MochiKind } from '../game/mochi';
import type { MochiFace, MochiRig } from './characters';
import { INK } from './svg';
import type { Art } from './svg';

const COLORS: Readonly<Record<MochiKind, string>> = { shiro: '#fffaf2', sakura: '#ffc4d2', yomogi: '#b9dc9a', yaki: '#f6dcae', anko: '#a5747e' };

/** 1 種類ぶんの部品をまとめて描く。 */
export function mochiRig(kind: MochiKind): MochiRig {
  const unit = 100 / MOCHI[kind].radius;
  const art = (body: string): Art => ({ body, box: { x: -115, y: -115, w: 230, h: 230 }, unit });
  const ear = (): Art => ({ body: `<ellipse cx="0" cy="-42" rx="20" ry="46" fill="${COLORS[kind]}" stroke="${INK}" stroke-width="8"/><ellipse cx="0" cy="-42" rx="9" ry="30" fill="#ffb3c7"/>`, box: { x: -40, y: -100, w: 80, h: 110 }, unit });
  const eyes: Record<MochiFace, string> = {
    idle: dots(9, 12), blink: '<path d="M-48 4h26M22 4h26"/>', strain: '<path d="M-48 -4l24 8M48 -4l-24 8"/>', fly: dots(11, 14),
    power: dots(10, 9), ouch: '<path d="M-48 -8l20 10l-20 10M48 -8l-20 10l20 10"/>', happy: '<path d="M-50 8q14 -18 28 0M22 8q14 -18 28 0"/>',
  };
  const face = (f: MochiFace): Art => art(`<g fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round">${eyes[f]}<path d="M-14 22q7 9 14 0q7 9 14 0"/></g>`);
  return {
    ears: { left: ear(), right: ear() },
    earAt: { left: { x: -34, y: -72 }, right: { x: 34, y: -72 } },
    body: art(`<circle r="96" fill="${COLORS[kind]}" stroke="${INK}" stroke-width="8"/>`),
    faces: { idle: face('idle'), blink: face('blink'), strain: face('strain'), fly: face('fly'), power: face('power'), ouch: face('ouch'), happy: face('happy') },
  };
}

function dots(rx: number, ry: number): string {
  return `<g fill="${INK}" stroke="none"><ellipse cx="-36" cy="2" rx="${rx}" ry="${ry}"/><ellipse cx="36" cy="2" rx="${rx}" ry="${ry}"/></g>`;
}
