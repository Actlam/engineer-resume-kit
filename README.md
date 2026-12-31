# engineer-resume-kit

**1つの YAML ファイルから、履歴書（PDF & Word `.docx`）と職務経歴書（PDF & Word `.docx`）を同じ版番号で同時生成し、自動検品と画像目視確認まで回せるエンジニア転職向けビルドキット** です。

Claude Code / Cursor / Codex / Antigravity / Orca などの AI エージェントと一緒に使うことを前提に設計しており、**未経験からのエンジニア転職** と **経験者エンジニア転職** の両方に対応しています。

---

## 完成イメージ（サンプル出力）

以下は付属の架空サンプル YAML（`data/profile.*.example.yaml`）からそのままビルドした実際の出力見本です。画像をクリックすると拡大表示できます（PDF もそのまま開けます）。

### 未経験 → Webエンジニア転職サンプル（架空人物：山田 太郎）

- **職務経歴書（純モノクロ・全3ページ）**: [サンプル職務経歴書 PDF を開く](./docs/examples/pdf/career-change-cv.pdf)

| 1ページ目：職務概要・職務経歴概略・スキル表 | 2ページ目：個人開発・業務改善・職務経歴 | 3ページ目：職務経歴・得意分野・自己PR・記事 |
| :---: | :---: | :---: |
| [![未経験転職 職務経歴書 1ページ目](./docs/examples/images/career-change-cv-p1.png)](./docs/examples/images/career-change-cv-p1.png) | [![未経験転職 職務経歴書 2ページ目](./docs/examples/images/career-change-cv-p2.png)](./docs/examples/images/career-change-cv-p2.png) | [![未経験転職 職務経歴書 3ページ目](./docs/examples/images/career-change-cv-p3.png)](./docs/examples/images/career-change-cv-p3.png) |

- **履歴書（A4 1ページ完結・転職実務フォーマット）**: [サンプル履歴書 PDF を開く](./docs/examples/pdf/career-change-resume.pdf)

<a href="./docs/examples/images/career-change-resume-p1.png"><img src="./docs/examples/images/career-change-resume-p1.png" alt="未経験転職 履歴書（A4 1ページ）" width="460" /></a>

### 経験者エンジニア向けサンプル（架空人物：佐藤 花子）

- **職務経歴書（純モノクロ・全3ページ）**: [経験者サンプル職務経歴書 PDF を開く](./docs/examples/pdf/experienced-cv.pdf)

<details>
<summary>経験者エンジニア向け 職務経歴書プレビュー（1〜3ページ目）を開く</summary>

| 1ページ目：職務概要・職務経歴概略・スキル表 | 2ページ目：開発経歴・部門運営 | 3ページ目：開発経歴・得意分野・自己PR・記事 |
| :---: | :---: | :---: |
| [![経験者 職務経歴書 1ページ目](./docs/examples/images/experienced-cv-p1.png)](./docs/examples/images/experienced-cv-p1.png) | [![経験者 職務経歴書 2ページ目](./docs/examples/images/experienced-cv-p2.png)](./docs/examples/images/experienced-cv-p2.png) | [![経験者 職務経歴書 3ページ目](./docs/examples/images/experienced-cv-p3.png)](./docs/examples/images/experienced-cv-p3.png) |

</details>

> 掲載している見本はすべて架空のデータです。テンプレートや組版を変更した際は `pnpm build:examples` で `docs/examples/` 内の見本 PDF / プレビュー PNG を一括再生成できます（あなた個人の実出力先である `output/` は `.gitignore` で保護されたまま変わりません）。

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

### Step 2: 素材を置く（任意）
過去の履歴書・職務経歴書、面談メモ、文字起こしなどがあれば `inputs/` フォルダに入れます。
（`inputs/` 内は初期設定で `.gitignore` 除外されているため安全です。）

### Step 3: AI エージェントに話しかける
Claude Code / Cursor / Codex などでこのフォルダを開き、次のように話しかけてください。

> 「未経験からWebエンジニアへの転職を目指して、履歴書と職務経歴書を作りたいです。ヒアリングしながら進めてください。」

AI エージェントが `.agents/skills/resume-craft/SKILL.md`（Claude Code では `.claude/skills/resume-craft/SKILL.md`）に沿って、以下を一気通貫で進めます:
1. 素材の読み込みと対話ヒアリング
2. `data/profile.yaml` の作成と推敲
3. `pnpm build` で **履歴書・職務経歴書の PDF & Word（`.docx`）** を同時出力
4. `pnpm verify` でページ数・メタデータ・リンク・サンプル名残り・PNG画像化を検品し、エージェント自身が PNG 画像を目視確認して仕上げ

---

## サンプルで今すぐ動かしてみる

セットアップ直後に、付属の架空サンプルデータで出力イメージを確認できます。

```sh
# 未経験 → エンジニア転職サンプルをビルド & 検品
pnpm build --input data/profile.career-change.example.yaml --note "未経験サンプル確認"
pnpm verify --allow-example

# 経験者エンジニアサンプルを試す場合
pnpm build --input data/profile.experienced.example.yaml --bump --note "経験者サンプル確認"
pnpm verify --allow-example
```

生成物は `output/` に出力され、検品用のページ画像が `output/renders/` に生成されます。

---

## 主な機能

- **単一ソース（YAML）で 4 ファイル同時生成**
  - `output/履歴書_<氏名>_v0.01.pdf` / `.docx`
  - `output/職務経歴書_<氏名>_v0.01.pdf` / `.docx`
  - `output/HISTORY.md` の版一覧表（新しい順）を自動更新
- **未経験→エンジニア転職の第一級サポート（`mode: "career-change"`）**
  - 純モノクローム（`#000000`＋ニュートラルグレー見出し＋実線外枠×点線縦仕切り）の引き締まった実務ビジネス組版
  - 1ページ目に「職務概要」「職務経歴 概略（2列）」「スキルレベル・経験年数（3列）」をまとめ、2ページ目から「個人開発・業務改善実績」「職務経歴」の5列テーブルと「得意分野・経験」「自己PR」「技術記事・アウトプット」を配置
  - `mode: "experienced"` に切り替えれば、経験者エンジニアの「開発経歴・部門運営」中心レイアウトに自動最適化
- **A4 1ページ完結の転職実務 履歴書**
  - 基本情報・顔写真枠（縦40mm×横30mm、満年齢自動計算）・最寄り駅・希望勤務地・学歴/職歴（期間5列）・年収（任意）・資格/免許・備考欄の全6ブロックを A4 1枚に綺麗に集約
- **自動検品 CLI (`pnpm verify`)**
  - 実生成 PDF を解析し、ページ数・空白ページ・PDF Title メタデータ・サンプル名消し忘れ・リンク形式・対応 `.docx` 存在・`.gitignore` 保護を自動検証
  - 実生成 PDF の全ページを PNG 画像（`output/renders/`）へレンダリングし、エージェントおよび本人が目視確認可能

---

## コマンド一覧

| コマンド | 説明 |
| --- | --- |
| `pnpm run setup:browser` | PDF 生成用の Playwright Chromium をインストール |
| `pnpm build [--input <yaml>] [--bump] [--note "<変更内容>"]` | YAML を検証し、履歴書・職務経歴書の PDF / Word を生成して `output/HISTORY.md` を更新 |
| `pnpm build:examples` | `docs/examples/` 内の公式サンプル PDF と README 掲載用プレビュー PNG を再生成 |
| `pnpm verify [--version v0.01] [--allow-example] [--privacy-only] [--strict-public]` | 生成された PDF / Word を自動検品して `output/renders/` に PNG を出力（`--privacy-only` 指定時は個人情報保護設定のみ検査） |
| `pnpm test` | スキーマ・HTML/DOCX 生成・版管理ロジックの自動テスト（Vitest）を実行 |
| `pnpm typecheck` | TypeScript の型チェックを実行 |

---

## プライバシーと Git 運用について

### デフォルト設定（うっかり公開防止）
初期状態の `.gitignore` では、以下の個人情報・出力物を **すべて Git 追跡対象外** にしています。

- `inputs/*`（`inputs/README.md` と `inputs/.gitkeep` を除く）
- `data/profile.yaml`、`data/profile.*.local.yaml`
- `data/photos/*`（`.gitkeep` を除く）
- `output/*.pdf`、`output/*.docx`、`output/HISTORY.md`、`output/renders/*`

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
├── README.md                              # クイックスタート
├── .agents/skills/resume-craft/
│   ├── SKILL.md                           # ヒアリング → 構造化 → ビルド → 画像検品手順
│   └── references/
│       ├── writing-rules.md               # 推敲ルール集（未経験・経験者）
│       └── interview-prompts.md           # 強み引き出し用質問集
├── .claude/skills/resume-craft/
│   └── SKILL.md                           # Claude Code 向けエントリポイント（非symlink）
├── inputs/                                # 旧レジュメ・文字起こし置き場（Git除外）
├── data/
│   ├── profile.career-change.example.yaml # 【主役】未経験→エンジニア転職の架空サンプル
│   ├── profile.experienced.example.yaml   # 経験者Webエンジニアの架空サンプル
│   └── photos/                            # 証明写真置き場（Git除外）
├── docs/examples/                         # README 掲載用の架空サンプル見本（PDF / PNG）
├── src/
│   ├── schema.ts                          # Zod スキーマ・時系列/URL検証・年齢計算
│   ├── html-utils.ts                      # HTMLエスケープ・画像読み込み
│   ├── versioning.ts                      # 版番号採番・output/HISTORY.md 自動更新
│   ├── render-resume-html.ts              # 履歴書 A4 HTML/CSS
│   ├── render-cv-html.ts                  # 職務経歴書 A4 HTML/CSS
│   ├── render-resume-docx.ts              # 履歴書 Word (.docx) 生成
│   ├── render-cv-docx.ts                  # 職務経歴書 Word (.docx) 生成
│   ├── build.ts                           # ビルド CLI
│   ├── build-examples.ts                  # 公式サンプル見本（docs/examples/）再生成 CLI
│   └── verify.ts                          # 自動検品 & PDF→PNG レンダリング CLI
├── tests/                                 # Vitest 自動テスト
└── output/                                # 出力先（PDF / Word / 版一覧 / 検品PNG）
```
