# game-sandbox

ブラウザで遊べるゲームをまとめて管理するモノレポです。pnpm workspace で、依存パッケージとバージョンを 1 か所にまとめています。

| ゲーム | 内容 |
|---|---|
| [astra-lance](games/astra-lance/README.md) | 3D スペースシューティング「アストラ・ランス」 |
| [mochi-pon](games/mochi-pon/README.md) | うさぎのおもちを飛ばす 2D 物理アクション「もちぽん！」 |
| [tsuna-pan](games/tsuna-pan/README.md) | どうぶつパンをつなげる 60 秒パズル「つなパン！」 |

## 使い方

```bash
pnpm install                        # 最初に 1 回。全部のゲームの分が入る
pnpm --filter mochi-pon dev         # 1 つのゲームを動かす
pnpm --filter mochi-pon cf:deploy   # 1 つのゲームを本番に公開する
```

`games/mochi-pon` の中に移動すれば、`pnpm dev` のように短く書けます。

```bash
pnpm test                                  # 全部のゲームをテストする
pnpm build                                 # 全部のゲームをビルドする
pnpm cf:check                              # 全部のゲームの公開を、アップロードせずに確認する
pnpm --filter "...[origin/main]" test      # main から変わったゲームだけテストする
```

## AI の社員と作る

企画・開発・デザイン・QA の AI が分担して作ります。Claude Code で `/studio` のあとに依頼を書くと始まります。頼み方と、Codex や Antigravity を併用するときの考え方は [docs/ai-company.md](docs/ai-company.md)、全員が守るルールは [AGENTS.md](AGENTS.md) にあります。

## 秘匿情報のチェック

プルリクエストと `main` への変更のたびに、GitHub Actions が、API キー、トークン、秘密鍵、`.env` が紛れていないかを調べます。途中のコミットで消した物も見つけます。

見つけるのは、決まった形の鍵が中心です。パスワードは見つからないことがあるので、チェックが通っても、書いてよいわけではありません。

見つかったら、次の順で対応します。

1. **その鍵を無効にして、作り直す。** このリポジトリは公開なので、プッシュした時点で漏れたものとして扱います。コードから消すだけでは足りません。
2. コードから消し、コミットの履歴からも取り除く。消すコミットを足しただけでは、チェックは通りません。
3. `main` に入ったあとで見つかったときは、強制プッシュを禁じているので、履歴は書き換えません。1 で無効にしたことを確かめ、コードから消して、下の書き方で除外します。

本物の鍵ではない物と、3 の物は、`.gitleaksignore` に 1 行ずつ書いて除外します。ログの `Fingerprint` から**先頭のコミットの番号を除いた、`ファイル:決まり:行` の形**で書きます。番号を付けると、リベースで取り込んだときに効かなくなります。同じ場所にあとから本物の鍵が入っても見つからなくなるので、除外は必要な分だけにします。

手元でも、[gitleaks](https://github.com/gitleaks/gitleaks) を入れれば、CI と同じ検査ができます。

```bash
python3 .github/scripts/secret_scan.py                  # 秘匿情報を探す
python3 -m unittest discover -s .github/scripts         # 検査が働くことを確かめる
```

検査の決まりは [.gitleaks.toml](.gitleaks.toml) にあります。

## 決まりごと

- ゲームは `games/` に、複数のゲームで使うコードは `packages/` に置きます。
- 複数のゲームで使う道具のバージョンは、`pnpm-workspace.yaml` の `catalog` で決めます。
- 公開先の URL は、各ゲームの `package.json` の `name` で決まります。`name` を変えると別の URL になり、セーブデータも引き継がれません。
