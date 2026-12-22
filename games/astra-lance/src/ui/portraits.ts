/** 無線の話し手の絵。小さな図形だけで描く。 */
import type { Speaker } from '../game/radio';
import { SPEAKERS } from '../game/radio';

/**
 * ヘルメット姿の絵を作る。
 * @param color 話し手の色
 * @param detail 話し手ごとの飾り
 * @returns SVG の中身
 */
function helmet(color: string, detail: string): string {
  return `
    <path d="M8 58c0-9 8-14 24-14s24 5 24 14v6H8z" fill="#25303c"/>
    <path d="M20 46l12 9 12-9-3 18H23z" fill="${color}" opacity=".55"/>
    <path d="M32 6c14 0 22 10 22 23 0 9-4 16-9 20H19c-5-4-9-11-9-20C10 16 18 6 32 6z" fill="#dfe5ea"/>
    <path d="M32 6c14 0 22 10 22 23 0 9-4 16-9 20h-7c5-6 8-13 8-21 0-10-6-18-18-21.500z" fill="#a9b4bf"/>
    <path d="M14 25c4-5 11-7 18-7s14 2 18 7c0 8-3 14-7 17H21c-4-3-7-9-7-17z" fill="#0c1622"/>
    <path d="M17 26c4-4 9-5 15-5s11 1 15 5c-1 3-2 6-3 8-7-4-17-4-24 0-1-2-2-5-3-8z" fill="${color}" opacity=".8"/>
    <path d="M20 25c3-2 6-2.600 9-2.800l-6 9c-1.500-2-2.500-4-3-6.200z" fill="#fff" opacity=".6"/>
    ${detail}`;
}

/** 話し手ごとの絵の中身。 */
const DRAWINGS: Readonly<Record<Speaker, (color: string) => string>> = {
  // 管制官：ヘッドセットを着けた横顔
  iris: (color) => `
    <path d="M8 64c1-11 9-16 24-16s23 5 24 16z" fill="#23364a"/>
    <path d="M27 42h11v9l-5.500 5-5.500-5z" fill="#e3b79a"/>
    <path d="M32 9c12 0 18 9 18 20 0 8-3 13-3 19H17c0-6-3-11-3-19C14 18 20 9 32 9z" fill="#2c2a3d"/>
    <path d="M32 16c8 0 12 6 12 14 0 9-6 16-12 16s-12-7-12-16c0-8 4-14 12-14z" fill="#f0cbb0"/>
    <path d="M19 29c2-10 8-14 14-14 7 0 11 4 12 13-6-2-9-5-11-8-3 5-8 8-15 9z" fill="#3b3852"/>
    <path d="M26 32h3M35 32h3" stroke="#2a2433" stroke-width="2" stroke-linecap="round"/>
    <path d="M29 40c2 1.200 4 1.200 6 0" stroke="#b56a5c" stroke-width="1.400" fill="none" stroke-linecap="round"/>
    <path d="M15 30C15 16 22 8 32 8s17 8 17 22" stroke="${color}" stroke-width="2.600" fill="none"/>
    <rect x="12" y="27" width="6" height="11" rx="2.500" fill="${color}"/>
    <rect x="46" y="27" width="6" height="11" rx="2.500" fill="${color}"/>
    <path d="M15 38c1 6 6 8 12 7" stroke="${color}" stroke-width="1.800" fill="none"/>`,
  sena: (color) => helmet(color, `<path d="M32 6l4 12h-8z" fill="${color}"/><path d="M10 30l-4 3 5 7z" fill="${color}"/>`),
  gald: (color) => helmet(color, `<path d="M13 15l38 0-3-4H16z" fill="${color}"/><path d="M44 40l6-3-2 7z" fill="#7a3b2a"/>`),
  // 敵の中枢：赤い一つ目
  nyx: (color) => `
    <path d="M32 6l24 14v24L32 58 8 44V20z" fill="#15060a" stroke="${color}" stroke-width="2"/>
    <path d="M12 32c8-11 32-11 40 0-8 11-32 11-40 0z" fill="#2c0a10" stroke="${color}" stroke-width="1.600"/>
    <circle cx="32" cy="32" r="7.500" fill="${color}"/><circle cx="32" cy="32" r="3" fill="#fff"/>
    <path d="M32 6v14M32 44v14M8 20l12 6M56 20l-12 6M8 44l12-6M56 44l-12-6" stroke="${color}" stroke-width="1.200" opacity=".7"/>`,
  system: (color) => `<path d="M32 6l5 28 19 14-19-3-5 13-5-13-19 3 19-14z" fill="${color}"/>`,
};

/**
 * 話し手の絵を作る。
 * @param speaker 話し手
 * @returns SVG の文字列
 */
export function portraitSvg(speaker: Speaker): string {
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${DRAWINGS[speaker](SPEAKERS[speaker].color)}</svg>`;
}
