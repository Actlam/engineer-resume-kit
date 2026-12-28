# engineer-resume-kit

**1つの YAML ファイルから、履歴書（PDF & Word `.docx`）と職務経歴書（PDF & Word `.docx`）を同じ版番号で同時生成し、自動検品と画像目視確認まで回せるエンジニア転職向けビルドキット** です。

Claude Code / Cursor / Codex / Antigravity / Orca などの AI エージェントと一緒に使うことを前提に設計しており、**未経験からのエンジニア転職** と **経験者エンジニア転職** の両方に対応しています。

---

## 完成イメージ（サンプル出力）

以下は付属の架空サンプル YAML（`data/profile.*.example.yaml`）からそのままビルドした実際の出力見本です。画像をクリックすると拡大表示できます（PDF もそのまま開けます）。

### 未経験 → Webエンジニア転職サンプル（架空人物：山田 太郎）

- **職務経歴書（全3ページ）**: [サンプル職務経歴書 PDF を開く](./docs/examples/pdf/career-change-cv.pdf)

| 1ページ目：職務要約・技術スキル表・個人開発 | 2ページ目：業務自動化・前職の実務経験 | 3ページ目：自己PR・技術アウトプット |
| :---: | :---: | :---: |
| [![未経験転職 職務経歴書 1ページ目](./docs/examples/images/career-change-cv-p1.png)](./docs/examples/images/career-change-cv-p1.png) | [![未経験転職 職務経歴書 2ページ目](./docs/examples/images/career-change-cv-p2.png)](./docs/examples/images/career-change-cv-p2.png) | [![未経験転職 職務経歴書 3ページ目](./docs/examples/images/career-change-cv-p3.png)](./docs/examples/images/career-change-cv-p3.png) |

- **履歴書（JIS / 転職標準 A4・全2ページ）**: [サンプル履歴書 PDF を開く](./docs/examples/pdf/career-change-resume.pdf)

| 1ページ目：基本情報・顔写真枠・学歴/職歴 | 2ページ目：免許・資格・志望動機・本人希望欄 |
| :---: | :---: |
| [![未経験転職 履歴書 1ページ目](./docs/examples/images/career-change-resume-p1.png)](./docs/examples/images/career-change-resume-p1.png) | [![未経験転職 履歴書 2ページ目](./docs/examples/images/career-change-resume-p2.png)](./docs/examples/images/career-change-resume-p2.png) |

### 経験者エンジニア向けサンプル（架空人物：佐藤 花子）

- **職務経歴書（全3ページ）**: [経験者サンプル職務経歴書 PDF を開く](./docs/examples/pdf/experienced-cv.pdf)

<details>
<summary>経験者エンジニア向け 職務経歴書プレビュー（1〜3ページ目）を開く</summary>

| 1ページ目：職務要約・スキル表・直近経歴 | 2ページ目：開発経歴・自己PR | 3ページ目：技術アウトプット |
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
  - `output/README.md` の版一覧表（新しい順）を自動更新
- **未経験→エンジニア転職の第一級サポート（`mode: "career-change"`）**
  - 1ページ目前半に「技術スキル・開発環境表」を配置
  - 5列テーブルで **個人開発・ポートフォリオ・業務自動化プロジェクト** を「課題 → 設計・技術選定の判断 → 品質担保・成果」で構造化（クリック可能な GitHub / デモ URL 付き）
  - 異業種の実務経験も「課題 → 行動 → 成果」で再現性が伝わる構成
  - `mode: "experienced"` に切り替えれば、経験者エンジニアの開発経歴中心レイアウトに自動最適化
- **JIS / 転職標準 A4 履歴書**
  - 作成基準日から満年齢を自動計算
  - 顔写真（`personal.photoPath`）があれば縦40mm×横30mmで埋め込み、未指定なら貼付枠を描画
  - 学歴・職歴の「学歴」「職歴」中央見出し、「現在に至る」、右寄せ「以上」を自動整形
- **自動検品 CLI (`pnpm verify`)**
  - 実生成 PDF を解析し、ページ数・空白ページ・PDF Title メタデータ・サンプル名消し忘れ・リンク形式・対応 `.docx` 存在・`.gitignore` 保護を自動検証
  - 実生成 PDF の全ページを PNG 画像（`output/renders/`）へレンダリングし、エージェントおよび本人が目視確認可能

---

## コマンド一覧

| コマンド | 説明 |
| --- | --- |
| `pnpm run setup:browser` | PDF 生成用の Playwright Chromium をインストール |
| `pnpm build [--input <yaml>] [--bump] [--note "<変更内容>"]` | YAML を検証し、履歴書・職務経歴書の PDF / Word を生成して `output/README.md` を更新 |
| `pnpm build:examples` | `docs/examples/` 内の公式サンプル PDF と README 掲載用プレビュー PNG を再生成 |
| `pnpm verify [--version v0.01] [--allow-example]` | 生成された PDF / Word を自動検品し、`output/renders/` に各ページの PNG を出力 |
| `pnpm test` | スキーマ・HTML/DOCX 生成・版管理ロジックの自動テスト（Vitest）を実行 |
| `pnpm typecheck` | TypeScript の型チェックを実行 |

---

## プライバシーと Git 運用について

### デフォルト設定（うっかり公開防止）
初期状態の `.gitignore` では、以下の個人情報・出力物を **すべて Git 追跡対象外** にしています。

- `inputs/*`（`inputs/README.md` と `inputs/.gitkeep` を除く）
- `data/profile.yaml`、`data/profile.*.local.yaml`
- `data/photos/*`（`.gitkeep` を除く）
- `output/*.pdf`、`output/*.docx`、`output/renders/*`

### 自分の Private リポジトリで版履歴も Git 管理したい場合
リポジトリが **Private であることを必ず確認したうえで**、`.gitignore` から管理したい行をコメントアウトまたは削除してください。

```gitignore
# 例: Private リポジトリで自分のプロフィールと生成PDF/Wordも履歴管理する場合
# data/profile.yaml
# output/*.pdf
# output/*.docx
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
├── .claude/skills/resume-craft            # Claude Code 向けスキルリンク
├── inputs/                                # 旧レジュメ・文字起こし置き場（Git除外）
├── data/
│   ├── profile.career-change.example.yaml # 【主役】未経験→エンジニア転職の架空サンプル
│   ├── profile.experienced.example.yaml   # 経験者Webエンジニアの架空サンプル
│   └── photos/                            # 証明写真置き場（Git除外）
├── docs/examples/                         # README 掲載用の架空サンプル見本（PDF / PNG）
├── src/
│   ├── schema.ts                          # Zod スキーマ・時系列/URL検証・年齢計算
│   ├── html-utils.ts                      # HTMLエスケープ・画像読み込み
│   ├── versioning.ts                      # 版番号採番・output/README.md 自動更新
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
