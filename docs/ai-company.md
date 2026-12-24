# AI の会社のしくみ

職種の違う AI が、企画・開発・デザイン・QA を分担してゲームを作るしくみです。頼み方と、しくみを直すときの決まりをまとめています。

## 方針

**今は Claude Code で動かします。Codex（ChatGPT）や Antigravity（Gemini）も併用する、または乗り換える可能性があります。**

そのため、仕事の中身はどのツールでも読める場所に 1 つだけ置き、ツールごとの定義は「どの手引きを読むか」だけの薄いファイルにします。

## 頼み方

Claude Code で、`/studio` のあとに依頼を書きます。

```
/studio もちぽんに、雨の日のステージを足して
```

仕様書ができたときと、公開の前に、承認を求められます。1 人だけに頼むこともできます。

```
QA に、つなパンを小さなスマホの大きさで確かめてもらって
```

プルリクエストは `/create-pr` で作ります。分岐元を自動で探し、差分の要約をひな形に沿って書いて、ドラフトで出します。分岐元を決めきれないときは、候補を見せて質問します。

画面を見て確かめる仕事には、Claude Code の Chrome 連携が必要です。`claude --chrome` で起動するか、`/chrome` でいつもオンにしておきます。オフのままだと、画面の確認は「未確認」になります。

## ファイルの役割

| 場所 | 内容 | 使うツール |
|---|---|---|
| `AGENTS.md` | 全員が守る社内ルール | 共通 |
| `.agents/skills/studio/` | ディレクターの手引き。仕事の流れ | 共通 |
| `.agents/skills/role-*/` | 職種ごとの手引きと、書類のひな形 | 共通 |
| `.agents/skills/create-pr/` | プルリクエストの作り方と、分岐元を探すスクリプト | 共通 |
| `.github/pull_request_template.md` | プルリクエストのひな形。GitHub の画面から作るときにも使われる | 共通 |
| `docs/work/` | 仕様書や QA の報告。担当どうしの引き継ぎに使う | 共通 |
| `.claude/agents/*.md` | 社員の薄い定義。使える道具もここで絞る | Claude Code |
| `.claude/skills/*` | `.agents/skills/` へのリンク | Claude Code |

## 直すときの決まり

- 仕事の中身を変えるときは、`.agents/skills/` だけを直す。`.claude/` には書き写さない。
- 共通のファイルには、特定のツールにしかない機能や道具の名前を書かない。「ブラウザで見る」のように、することを書く。
- 手引きの先頭の設定は、共通の規格にある `name` と `description` だけにする。`name` はフォルダーの名前とそろえる。
- `CLAUDE.md` は作らない。Claude Code は、`CLAUDE.md` があると、初めの設定では `AGENTS.md` を読まなくなる。

## 職種を増やす

1. `.agents/skills/role-<職種>/SKILL.md` を書く
2. `.claude/agents/<職種>.md` を、ほかの社員にならって作る
3. リンクを張る: `ln -s ../../.agents/skills/role-<職種> .claude/skills/role-<職種>`
4. `AGENTS.md` の社員の表に足し、`studio` の流れのどこで働くかを書く

## ほかのツールを足す

`AGENTS.md` と `.agents/skills/` は、どちらのツールもそのまま読みます。社員の定義がなくても、「`role-qa` の手引きを読んで、QA として作業して」と頼めば働けます。

専用の社員として呼びたくなったら、次の場所に薄い定義を足します。**まだ作っていません。**

| ツール | 場所 | 形式 | 必須の項目 |
|---|---|---|---|
| Codex | `.codex/agents/<職種>.toml` | TOML | `name`、`description`、`developer_instructions` |
| Antigravity | `.agents/agents/<職種>.md` | 先頭に設定を書いた Markdown | `name`、`description` |

気をつけること:

- Codex は、信頼済みに登録したフォルダーでだけ `.codex/` の設定を読む。
- Antigravity は、起動したフォルダーより下の `AGENTS.md` を読まない。ゲームごとの決まりは各ゲームの README に書き、直下の `AGENTS.md` から案内する。
- ツールによって、使える道具の絞り方が違う。QA がコードを直さないことなどの大事な決まりは、手引きにも書いておく。
- 同じファイルを、2 つのツールで同時に触らない。

### 確かめたこと（2026-12-24）

Claude Code 2.1.358 では、このリポジトリで、`AGENTS.md` と手引きが読み込まれること、社員 4 人を呼び出せること、QA が `qa.md` を書けることを確かめました。`/studio` で依頼を最後まで流したことは、まだありません。

Codex と Antigravity は、仮のプロジェクトで試した結果です。このリポジトリの手引きを動かしたことは、まだありません。

| | Codex 0.178.0-alpha.5 | Antigravity CLI 1.5.25 |
|---|---|---|
| `AGENTS.md` を読む | できた | できた |
| `.agents/skills/` を使う | できた | できた |
| 社員の定義を使う | 未確認（公式の説明では対応） | できた |

参考: [AGENTS.md](https://agents.md/)、[Agent Skills の規格](https://agentskills.io/specification)、[Codex の社員の定義](https://learn.chatgpt.com/docs/agent-configuration/subagents)、[Antigravity の社員の定義](https://antigravity.google/docs/subagents/)、[Claude Code の社員の定義](https://code.claude.com/docs/en/sub-agents)
