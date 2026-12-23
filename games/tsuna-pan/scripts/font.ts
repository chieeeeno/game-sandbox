/**
 * フォントを、画面に出る文字だけに絞って小さくする。
 *
 * 画面の文言を変えて新しい文字を使ったら実行する。足りない文字があるとテストが知らせる。
 * 使い方: pnpm font
 */
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import subsetFont from 'subset-font';
import { collectFontChars } from './fontChars';

const PACKAGE = 'node_modules/@fontsource/mochiy-pop-one';

/** 入口。 */
export async function main(): Promise<void> {
  const chars = collectFontChars('.');
  const source = readFileSync(`${PACKAGE}/files/mochiy-pop-one-japanese-400-normal.woff2`);
  const font = await subsetFont(source, chars, { targetFormat: 'woff2' });
  writeFileSync('src/assets/mochiy-pop-one.woff2', font);
  writeFileSync('src/assets/mochiy-pop-one.chars.txt', chars);
  // SIL Open Font License は、フォントと一緒に許諾文を置くことを求めている
  copyFileSync(`${PACKAGE}/LICENSE`, 'src/assets/mochiy-pop-one.LICENSE.txt');
  console.log(`${[...chars].length} 文字、${(font.length / 1024).toFixed(1)} KB`);
}
