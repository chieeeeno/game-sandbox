/**
 * Vite と Vitest の設定。
 *
 * 本番ビルドでは JavaScript・CSS・フォントをすべて 1 つの HTML に埋め込む。
 * 外部との通信が一切ないので、どこに置いても、オフラインでも動く。
 */
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: {
    // iPhone / Android / PC の主要ブラウザで動く構文まで変換する
    target: ['chrome100', 'edge100', 'firefox100', 'safari15.4'],
    chunkSizeWarningLimit: 4096,
  },
  test: {
    include: ['src/**/*.test.ts'],
    // 画面部品のテストだけは、各ファイルの先頭で happy-dom を指定する
    environment: 'node',
    coverage: {
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/main.ts', 'src/dev/**', 'src/testing/**'],
    },
  },
});
