/** TypeScript のスクリプトを、ゲーム本体と同じ設定で動かす。使い方: node scripts/run.mjs scripts/solve.ts [引数...] */
import { runnerImport } from 'vite';

const [entry, ...args] = process.argv.slice(2);
const { module } = await runnerImport(entry, { configFile: false, logLevel: 'error' });
await module.main(args);
