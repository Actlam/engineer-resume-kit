# engineer-resume-kit

**1つの YAML ファイルから、履歴書（PDF & Word `.docx`）と職務経歴書（PDF & Word `.docx`）計4ファイルを同じ版番号で同時生成し、自動検品から AI エージェントによる PNG 画像目視確認まで回せるエンジニア転職ビルドキット** です。

企業への直接応募で求められる **PDF** と、転職エージェントのシステム登録・添削で求められる **Word（`.docx`）** の二重管理・転記ズレをなくします。**経験者エンジニア転職（`mode: "experienced"`）** と **未経験・異業種からのエンジニア転職（`mode: "career-change"`）** の両方に対応しており、Claude Code / Cursor / Codex / GitHub Copilot / Antigravity などの AI エージェントと一緒に使うことを前提に設計しています。

---

## 完成イメージ（サンプル出力）

以下は付属の架空サンプル YAML（`data/profile.*.example.yaml`）からそのままビルドした実際の出力見本です。画像をクリックすると拡大表示できます（PDF もそのまま開けます）。

### 経験者エンジニア向けサンプル（架空人物：佐藤 花子）

- **職務経歴書（純モノクロ・全3ページ）**: [経験者サンプル職務経歴書 PDF を開く](./docs/examples/pdf/experienced-cv.pdf)

| 1ページ目：職務概要・職務経歴概略・スキル表 | 2ページ目：開発経歴・部門運営 | 3ページ目：開発経歴・得意分野・自己PR・記事 |
| :---: | :---: | :---: |
| [![経験者 職務経歴書 1ページ目](./docs/examples/images/experienced-cv-p1.png)](./docs/examples/images/experienced-cv-p1.png) | [![経験者 職務経歴書 2ページ目](./docs/examples/images/experienced-cv-p2.png)](./docs/examples/images/experienced-cv-p2.png) | [![経験者 職務経歴書 3ページ目](./docs/examples/images/experienced-cv-p3.png)](./docs/examples/images/experienced-cv-p3.png) |

### 未経験・異業種 → Webエンジニア転職サンプル（架空人物：山田 太郎）

- **職務経歴書（純モノクロ・全3ページ）**: [未経験転職サンプル職務経歴書 PDF を開く](./docs/examples/pdf/career-change-cv.pdf)

<details>
<summary>未経験転職向け 職務経歴書プレビュー（1〜3ページ目）を開く</summary>

| 1ページ目：職務概要・職務経歴概略・スキル表 | 2ページ目：個人開発・業務改善実績 | 3ページ目：職務経歴・得意分野・自己PR・記事 |
| :---: | :---: | :---: |
| [![未経験転職 職務経歴書 1ページ目](./docs/examples/images/career-change-cv-p1.png)](./docs/examples/images/career-change-cv-p1.png) | [![未経験転職 職務経歴書 2ページ目](./docs/examples/images/career-change-cv-p2.png)](./docs/examples/images/career-change-cv-p2.png) | [![未経験転職 職務経歴書 3ページ目](./docs/examples/images/career-change-cv-p3.png)](./docs/examples/images/career-change-cv-p3.png) |

</details>

- **履歴書（A4 1ページ完結・転職実務フォーマット）**: [サンプル履歴書 PDF を開く](./docs/examples/pdf/career-change-resume.pdf)

<a href="./docs/examples/images/career-change-resume-p1.png"><img src="./docs/examples/images/career-change-resume-p1.png" alt="転職実務フォーマット 履歴書（A4 1ページ）" width="460" /></a>

> 掲載している見本はすべて架空のデータです。`resume.salary` を省略した場合は履歴書の「年収」ブロックごと非表示になるため、現職年収を伏せたい直接応募にもそのまま利用できます。テンプレートを変更した際は `pnpm build:examples` で `docs/examples/` 内の見本 PDF / プレビュー PNG を一括再生成できます（個人の出力先である `output/` は `.gitignore` で保護されます）。

---

## 3ステップで使い始める

### Step 1: リポジトリを用意してセットアップする
GitHub 上で **Use this template** を押す際は、個人情報の誤公開を防ぐため **必ず Private リポジトリ** を選んで作成してください（ローカルだけで使う場合は `git clone` のみでもOKです）。

```sh
git clone <あなたのリポジトリURL>
cd engineer-resume-kit
pnpm install
pnpm run setup:browser
```

> 必要環境: Node.js 20 以上、`pnpm`

### Step 2: 初期プロフィールを作る・素材を置く（任意）
以下のコマンドで初期ファイル（`data/profile.yaml`）を作成できます（省略して AI エージェントに作らせてもOKです）。過去のレジュメや面談メモ、文字起こしがあれば `inputs/` フォルダに入れておきます。

```sh
# 対話またはモード指定（experienced / career-change）で data/profile.yaml を作成
pnpm init:profile
```

（`data/profile.yaml` と `inputs/` 内は初期設定で `.gitignore` 除外されているため安全です。）

### Step 3: AI エージェントに話しかける
Claude Code / Cursor / Codex / GitHub Copilot などでこのフォルダを開き、次のように話しかけてください。

> 「Webエンジニア転職に向けて履歴書と職務経歴書を作りたいです。`inputs/` のメモを読み込んで、不足している点はヒアリングしながら進めてください。」

AI エージェントが同梱スキル `resume-craft`（`.agents/skills/resume-craft/SKILL.md` / `.claude/skills/resume-craft/SKILL.md`）に沿って、以下を一気通貫で進めます:
1. 素材の読み込みと対話ヒアリング（1回3〜5問ずつ深掘り）
2. `data/profile.yaml` の作成と推敲（数値の捏造禁止・括弧書きの二重説明排除・能動表現への統一）
3. `pnpm build` で **履歴書・職務経歴書の PDF & Word（`.docx`）** を同時出力
4. `pnpm verify` でページ数・空白ページ・メタデータ・リンク・サンプル名残り・個人情報保護設定を機械検品し、生成された全ページの PNG 画像をエージェント自身が目視確認して仕上げ

---

## サンプルで今すぐ動かしてみる

セットアップ直後に、付属の架空サンプルデータで出力イメージを確認できます。

```sh
# 経験者エンジニアサンプルをビルド & 検品
pnpm build --input data/profile.experienced.example.yaml --note "経験者サンプル確認"
pnpm verify --allow-example

# 未経験 → エンジニア転職サンプルを試す場合
pnpm build --input data/profile.career-change.example.yaml --bump --note "未経験サンプル確認"
pnpm verify --allow-example
```

生成物は `output/` に出力され、検品用のページ画像が `output/renders/` に生成されます。

---

## 主な機能

- **単一ソース（YAML）で PDF & Word 計4ファイルを同時生成**
  - `output/履歴書_<氏名>_v0.01.pdf` / `.docx`
  - `output/職務経歴書_<氏名>_v0.01.pdf` / `.docx`
  - `output/HISTORY.md`（Git 除外）に版一覧表を新しい順で自動記録
  - Windows 版 / macOS 版の Microsoft Word 双方で行高崩れが起きにくいフォント・グリッド設定（`Yu Gothic` / `snapToGrid: false`）を採用
- **経験者（`experienced`）と未経験転職（`career-change`）の2モード最適化**
  - 純モノクローム（`#000000`＋グレー見出し＋実線外枠×点線縦仕切り）の引き締まった実務ビジネス組版
  - 1ページ目に「職務概要」「職務経歴 概略（2列）」「スキルレベル・経験年数（3列）」と右上の公開リンク（GitHub / Zenn 等）を集約
  - 2ページ目から `experienced` では「開発経歴・部門運営」中心、`career-change` では「個人開発・業務改善実績 → 職務経歴」の順で5列テーブルを展開
- **エージェント提出・直接応募の両方に対応する A4 1ページ履歴書**
  - 基本情報・証明写真枠（縦40mm×横30mm、満年齢自動計算）・最寄り駅・希望勤務地・学歴/職歴・年収（任意）・資格/免許・備考欄を A4 1枚に集約
  - `resume.salary` を省略すると年収ブロックを非表示にでき、学歴・職歴が多い場合も余白と空行を自動圧縮して A4 1ページを維持
- **自動検品 CLI (`pnpm verify`) と AI 画像目視ループ**
  - 実生成 PDF を解析し、ページ数・空白ページ・PDF Title・サンプル名消し忘れ（`山田太郎` 等）・リンク形式・対応 `.docx` 存在・`.gitignore` 保護を自動検証
  - 実生成 PDF の全ページを PNG 画像（`output/renders/`）へレンダリングし、エージェントおよび本人が目視確認可能

---

## コマンド一覧

| コマンド | 説明 |
| --- | --- |
| `pnpm run setup:browser` | PDF 生成用の Playwright Chromium をインストール |
| `pnpm init:profile [--mode experienced\|career-change] [--force]` | サンプルから自分用の `data/profile.yaml` を初期作成 |
| `pnpm build [--input <yaml>] [--bump] [--note "<変更内容>"]` | YAML を検証し、履歴書・職務経歴書の PDF / Word を生成して `output/HISTORY.md` を更新 |
| `pnpm build:examples` | `docs/examples/` 内の公式サンプル PDF と README 掲載用プレビュー PNG を再生成 |
| `pnpm verify [--version v0.01] [--allow-example] [--privacy-only] [--strict-public]` | 生成された PDF / Word を自動検品して `output/renders/` に PNG を出力（`--privacy-only` 指定時は個人情報保護設定のみ検査） |
| `pnpm test` | スキーマ・HTML/DOCX 生成・Word ページ割り・版管理・保護設定の自動テスト（Vitest）を実行 |
| `pnpm typecheck` | TypeScript の型チェックを実行 |

---

## プライバシーと Git 運用について

### デフォルト設定（うっかり公開防止の3重ガード）
1. **初期 `.gitignore` による全面除外**: 以下の個人情報・出力物をすべて Git 追跡対象外にしています。ビルドを実行しても既存の追跡ファイル（`output/README.md` 等）は書き換わりません。
   - `inputs/*`（`inputs/README.md` と `inputs/.gitkeep` を除く）
   - `data/profile.yaml`、`data/profile.*.local.yaml`
   - `data/photos/*`（`.gitkeep` を除く）
   - `output/*.pdf`、`output/*.docx`、`output/HISTORY.md`、`output/renders/*`
2. **`pnpm verify` での追跡チェック**: 個人データや出力物が Git の追跡対象に含まれている場合、検品時に警告を表示します。
3. **Public リポジトリ CI ガード**: 万が一 Public リポジトリのまま個人データや出力物をコミットして push した場合、GitHub Actions CI が即座にエラーで失敗して警告します。

### 自分の Private リポジトリで版履歴も Git 管理したい場合
リポジトリが **Private であることを必ず確認したうえで**、`.gitignore` から管理したい行をコメントアウトまたは削除してください。

```gitignore
# 例: Private リポジトリで自分のプロフィールと生成PDF/Wordも履歴管理する場合
# data/profile.yaml
# output/*.pdf
# output/*.docx
# output/HISTORY.md
```

> **注意**: 一度でも実データや PDF をコミットしたリポジトリを後から Public に変更すると、過去のコミット履歴から個人情報が露出します。Private 運用のリポジトリは絶対に Public へ変更しないでください。

---

## ディレクトリ構成

```text
.
├── AGENTS.md                              # Codex / Cursor / Antigravity / Orca 共通ガイド
├── CLAUDE.md                              # Claude Code 用エントリポイント
├── .cursor/rules/resume-craft.mdc         # Cursor 用ルール
├── .github/copilot-instructions.md        # GitHub Copilot 用ガイド
├── LICENSE                                # MIT License
├── README.md                              # クイックスタート
├── .agents/skills/resume-craft/
│   ├── SKILL.md                           # ヒアリング → 構造化 → ビルド → 画像検品手順
│   └── references/
│       ├── writing-rules.md               # 推敲ルール集（経験者・未経験転職）
│       └── interview-prompts.md           # 強み引き出し用質問集
├── .claude/skills/resume-craft/           # Claude Code 向け実体スキル（Windows非symlink互換）
├── inputs/                                # 旧レジュメ・文字起こし置き場（Git除外）
├── data/
│   ├── profile.experienced.example.yaml   # 経験者Webエンジニアの架空サンプル
│   ├── profile.career-change.example.yaml # 未経験→エンジニア転職の架空サンプル
│   └── photos/                            # 証明写真置き場（Git除外）
├── docs/examples/                         # README 掲載用の架空サンプル見本（PDF / PNG）
├── src/
│   ├── schema.ts                          # Zod スキーマ・時系列/URL検証・年齢計算
│   ├── init-profile.ts                    # data/profile.yaml 初期化 CLI
│   ├── html-utils.ts                      # HTMLエスケープ・画像読み込み
│   ├── versioning.ts                      # 版番号採番・output/HISTORY.md 自動更新
│   ├── render-resume-html.ts              # 履歴書 A4 HTML/CSS（年収欄任意・自動密度圧縮）
│   ├── render-cv-html.ts                  # 職務経歴書 A4 HTML/CSS
│   ├── render-resume-docx.ts              # 履歴書 Word (.docx) 生成
│   ├── render-cv-docx.ts                  # 職務経歴書 Word (.docx) 生成
│   ├── build.ts                           # ビルド CLI
│   ├── build-examples.ts                  # 公式サンプル見本（docs/examples/）再生成 CLI
│   └── verify.ts                          # 自動検品 & PDF→PNG レンダリング CLI
├── tests/                                 # Vitest 自動テスト
└── output/                                # 出力先（PDF / Word / HISTORY.md / 検品PNG）
```
