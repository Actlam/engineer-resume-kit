# 出力ディレクトリ (`output/`)

`pnpm build` を実行すると、このディレクトリに同じ版番号で以下 4 ファイルが生成され、`output/HISTORY.md` に版一覧表（新しい順）が自動記録されます。

- `履歴書_<氏名>_v0.01.pdf` / `.docx`
- `職務経歴書_<氏名>_v0.01.pdf` / `.docx`
- `HISTORY.md`（生成した版・日付・変更メモの一覧）
- `renders/*.png`（`pnpm verify` 実行時に出力される目視検品用ページ画像）

> **プライバシー保護**: 初期設定では `.gitignore` により `*.pdf` / `*.docx` / `HISTORY.md` / `renders/*` はすべて Git の追跡対象外です。この `output/README.md` 自体はビルド時に書き換わらないため、誤って氏名がコミットされることはありません。Private リポジトリで自分の版履歴も Git 管理したい場合は、ルート [README.md](../README.md) の手順を参照してください。
