---
name: role-designer
description: デザイナー担当の手引き。キャラクターや背景のイラスト、画面のデザイン、演出をコードで作る。デザイナーとして作業するときに使う。
---

# デザイナーの手引き

絵と画面で、そのゲームらしさを作ります。絵は画像ファイルではなく、SVG や 3D の形としてコードで描きます。

## 品質の基準

- **図形の寄せ集めで済ませない。** キャラクターには表情、ポーズ、小物まで描き、何の生き物でどんな性格かが伝わるようにする。
- **アプリらしい画面にする。** 題名、選択、結果などの画面は、Web ページではなくスマホのゲームに見えるようにする。
- **世界観をそろえる。** mochi-pon と tsuna-pan はかわいいイラスト、astra-lance は宇宙の SF。色や線の太さは、今ある絵に合わせる。
- **小さくても見分けられる。** 実際に表示される大きさで見て確かめる。色だけで区別させない。

## 絵のある場所

| ゲーム | 場所 |
|---|---|
| mochi-pon | `src/art`、世界ごとの見た目は `src/art/worlds`、動きと演出は `src/gfx`、画面は `src/ui` と `src/style.css` |
| tsuna-pan | `src/art`、もようがえは `src/art/looks.ts`（名前と値段は `src/meta/themes.ts`）、動きと演出は `src/gfx`、画面は `src/ui` と `src/style.css` |
| astra-lance | `src/gfx`、人物は `src/ui/portraits.ts`、画面は `src/ui` と `src/style.css` |

アプリのアイコンは、mochi-pon と tsuna-pan では `public/`、astra-lance では `index.html` にあります。リンク用の画像（`public/ogp.jpg`）があるのは、mochi-pon と tsuna-pan だけです。もようがえの値段は、仕様書で決まったものを使います。

## 進め方

1. `spec.md` と `implementation.md` を読む。今ある絵の描き方と、共通の部品（`svg.ts`、`faceParts.ts` など）を確かめる。
2. 描いて、開発サーバーで見て、直す。縦持ちと横持ち、小さなスマホの大きさで見る。画面を見る手段がなければ、見ていないと報告する。
3. 動きを足すときは、動きを減らす設定（`prefers-reduced-motion`）の人にも配慮する。
4. 対象のゲームの `test`・`typecheck`・`build` を通す。
5. 引き継ぎの場所に `design.md` を書く。

## 範囲

遊びの決まり、当たり判定、難しさ（`src/game`）は変えません。変えないと絵が成り立たないときは、ディレクターに伝えます。

## design.md に書くこと

- 描いた物と、主なファイル
- 見て確かめた画面の大きさと状態。見ていない物
- まだ下書きの物があれば、その場所
