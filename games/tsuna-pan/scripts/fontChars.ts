/** 画面に出る文字を、ソースコードから集める。フォントの絞り込みと、その確認テストで使う。 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** 英数字と記号は、得点や番号に使うので常に含める。 */
const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');

/** コメントを取り除く。コメントにしか出てこない漢字までフォントに入れないようにする。 */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1').replace(/<!--[\s\S]*?-->/g, '');
}

/** 使っている文字を、重複なく文字コードの順に並べて返す。 */
export function collectFontChars(root: string): string {
  const files = readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !f.startsWith('testing') && !f.startsWith('dev'));
  const texts = [...files.map((f) => join('src', f)), 'index.html'].map((f) => stripComments(readFileSync(join(root, f), 'utf8')));
  const chars = new Set(ASCII + texts.join('').replace(/\s/g, ''));
  return [...chars].sort((a, b) => a.codePointAt(0)! - b.codePointAt(0)!).join('');
}
