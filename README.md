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

プルリクエストと `main` への変更のたびに、GitHub Actions が、API キーやパスワード、秘密鍵、`.env` が紛れていないかを調べます。途中のコミットで消した物も見つけます。

見つかったら、次の順で対応します。

1. **その鍵を無効にして、作り直す。** このリポジトリは公開なので、プッシュした時点で漏れたものとして扱います。コードから消すだけでは足りません。
2. コミットの履歴からも取り除く。消すコミットを足しただけでは、チェックは通りません。
3. 本物の鍵ではないときは、その行の終わりに `gitleaks:allow` とコメントを書く。コミット済みなら、ログに出る `Fingerprint` を `.gitleaksignore` に書く。

検査の決まりは [.gitleaks.toml](.gitleaks.toml)、動かし方は [secret-scan.yml](.github/workflows/secret-scan.yml) にあります。手元でも、[gitleaks](https://github.com/gitleaks/gitleaks) を入れれば `gitleaks git --redact .` で調べられます。

## 決まりごと

- ゲームは `games/` に、複数のゲームで使うコードは `packages/` に置きます。
- 複数のゲームで使う道具のバージョンは、`pnpm-workspace.yaml` の `catalog` で決めます。
- 公開先の URL は、各ゲームの `package.json` の `name` で決まります。`name` を変えると別の URL になり、セーブデータも引き継がれません。
