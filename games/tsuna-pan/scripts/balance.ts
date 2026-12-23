/**
 * 遊び心地の測定。初めての人と慣れた人が、それぞれどれくらいの点になるかを調べる。
 *
 * 使い方: pnpm balance [パンの種類...] [--plays=20] [--level=1]
 */
import { BREAD_KINDS, BREADS, STARTERS } from '../src/game/breads';
import type { BreadKind } from '../src/game/breads';
import { BOTS, playThrough } from '../src/game/bot';

const mean = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0) / values.length;
const at = (values: readonly number[], rate: number): number => [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) * rate)]!;

/** 入口。 */
export function main(args: readonly string[]): void {
  const option = (name: string, fallback: number): number => Number(args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback);
  const [plays, level] = [option('plays', 20), option('level', 1)];
  const wanted = args.filter((a): a is BreadKind => a in BREADS);
  const kinds = wanted.length > 0 ? wanted : BREAD_KINDS;
  console.log(`${plays} 回ずつ、レベル ${level}。得点は 10%・真ん中・90% の順`);
  for (const [who, style] of Object.entries(BOTS)) {
    console.log(`\n${who}`);
    for (const lead of kinds) {
      const others = STARTERS.filter((k) => k !== lead).slice(0, 4);
      const games = Array.from({ length: plays }, (_, i) => playThrough({ lead, others, seed: i + 1, shape: i % 2 === 0 ? 'tall' : 'wide', levelOf: () => level }, style));
      const scores = games.map((g) => g.score);
      const stat = (read: (g: (typeof games)[number]) => number): string => mean(games.map(read)).toFixed(1).padStart(6);
      console.log(`${BREADS[lead].name.padEnd(5, '　')} ${[0.1, 0.5, 0.9].map((r) => at(scores, r).toLocaleString('en-US').padStart(9)).join('')}  コイン${stat((g) => g.coins)} 最長${stat((g) => g.stats.chain)} コンボ${stat((g) => g.stats.combo)} フィーバー${stat((g) => g.stats.fevers)} スキル${stat((g) => g.stats.skills)} ボム${stat((g) => g.stats.bombs)} お客さん${stat((g) => g.stats.guests)} 消した数${stat((g) => Object.values(g.stats.popped).reduce((a, b) => a + b, 0))}`);
    }
  }
}
