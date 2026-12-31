# AGENTS.md — エンジニア転職向け 履歴書・職務経歴書ビルドキット

このリポジトリは、1つの構造化プロフィールデータ（`data/profile.yaml`）から **履歴書（PDF / Word `.docx`）** と **職務経歴書（PDF / Word `.docx`）** を同じ版番号で同時ビルドし、自動検品と目視確認まで一貫して進めるためのテンプレートキットです。

## 最初に必ず読むスキル
利用者から「履歴書・職務経歴書を作りたい」「ブラッシュアップしたい」「素材から整理したい」と依頼されたら、必ず以下のスキル手順に従って進めてください。

- `.agents/skills/resume-craft/SKILL.md`
  - 推敲ルール: `.agents/skills/resume-craft/references/writing-rules.md`
  - 深掘り質問集: `.agents/skills/resume-craft/references/interview-prompts.md`

## 絶対に守るルール
1. **個人情報・プライバシー保護**
   - `data/profile.yaml`、`data/photos/*`、`inputs/*`（`README.md` と `.gitkeep` を除く）、`output/*.pdf`、`output/*.docx`、`output/HISTORY.md`、`output/renders/*` は初期設定で `.gitignore` 除外されています。
   - 利用者が明示的に「自分の Private リポジトリで版管理したい」と希望しない限り、実在の個人情報を Git にコミットしないでください。
   - テンプレート本体（コード・ドキュメント・テスト・サンプル YAML）には実在の個人情報を一切含めないでください。
2. **事実の捏造禁止**
   - 実績の数値・期間・担当範囲・技術経験を利用者の裏付けなく創作しないでください。
   - 数字が曖昧な場合は、推測で埋めずに対話で一次事実を確認してください。
3. **ビルド後の自動検品＋PNG目視確認を必須にする**
   - `pnpm build` だけで完了扱いにしてはいけません。
   - 必ず `pnpm verify` を実行し、`output/renders/` に出力された **全ページの PNG 画像を自分自身で読み込んで目視確認** してください（文字切れ・改ページ崩れ・不自然な空白ページ・狭い列の字間伸びがないか確認）。

## 主要コマンド
- 初回ブラウザ準備: `pnpm run setup:browser`
- プロフィール初期作成: `pnpm init:profile --mode experienced`（または `--mode career-change`）
- ビルド（PDF + Word 同時出力 & `output/HISTORY.md` 更新）:
  - 初回 / 同じ版の再生成: `pnpm build --note "初版作成"`
  - 版番号を1つ上げて生成（`v0.01` -> `v0.02`）: `pnpm build --bump --note "個人開発欄を追記"`
  - サンプルで試す: `pnpm build --input data/profile.career-change.example.yaml --note "サンプル確認"`
- サンプル見本（`docs/examples/`）の一括再生成:
  - `pnpm build:examples`
- 自動検品（ページ数・PDF Title・サンプル名残り・リンク・`.gitignore`・PNGレンダリング）:
  - 本番検品: `pnpm verify`
  - サンプルデータ検品時: `pnpm verify --allow-example`
- 自動テスト / 型チェック:
  - `pnpm test`
  - `pnpm typecheck`

## 主要ディレクトリ構成
- `inputs/`: 旧レジュメ、面談文字起こし、メモなどの素材置き場（Git 除外）
- `data/profile.yaml`: 利用者本人の構造化データ（Git 除外）
- `data/profile.career-change.example.yaml`: 未経験→エンジニア転職の架空サンプル
- `data/profile.experienced.example.yaml`: 経験者エンジニアの架空サンプル
- `src/`: スキーマ検証・HTML/DOCXレンダラー・ビルド/検品 CLI
- `output/`: 生成された PDF / `.docx` / 版一覧 `HISTORY.md` / 検品用 PNG (`output/renders/`)
