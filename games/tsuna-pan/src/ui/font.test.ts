import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { collectFontChars } from '../../scripts/fontChars';

describe('フォント', () => {
  it('画面に出る文字がすべて入っている（足りなければ pnpm font を実行する）', () => {
    const included = new Set(readFileSync('src/assets/mochiy-pop-one.chars.txt', 'utf8'));
    const missing = [...collectFontChars('.')].filter((c) => !included.has(c));
    expect(missing.join('')).toBe('');
  });
});
