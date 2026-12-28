import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const VERSION_RE = /^v(\d+)\.(\d{2,})$/;
const FILE_VERSION_RE = /_(v\d+\.\d{2,})\.(?:pdf|docx)$/;

export interface ParsedVersion {
  readonly raw: string;
  readonly major: number;
  readonly minor: number;
}

export interface VersionHistoryRow {
  readonly version: string;
  readonly date: string;
  readonly note: string;
  readonly resumePdf: string;
  readonly resumeDocx: string;
  readonly cvPdf: string;
  readonly cvDocx: string;
}

export function parseVersion(version: string): ParsedVersion | null {
  const match = VERSION_RE.exec(version.trim());
  if (!match) return null;
  return {
    raw: version.trim(),
    major: Number(match[1]),
    minor: Number(match[2]),
  };
}

export function assertValidVersion(version: string): string {
  const parsed = parseVersion(version);
  if (!parsed) {
    throw new Error(`版番号は v0.01 のような形式で指定してください（指定値: ${version}）`);
  }
  return parsed.raw;
}

export function compareVersions(a: string, b: string): number {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (!pa && !pb) return a.localeCompare(b);
  if (!pa) return -1;
  if (!pb) return 1;
  if (pa.major !== pb.major) return pa.major - pb.major;
  return pa.minor - pb.minor;
}

export function bumpMinorVersion(current: string | null): string {
  if (!current) return "v0.01";
  const parsed = parseVersion(current);
  if (!parsed) {
    throw new Error(`不正な版番号です: ${current}`);
  }
  const nextMinor = parsed.minor + 1;
  const padded = String(nextMinor).padStart(2, "0");
  return `v${parsed.major}.${padded}`;
}

export function parseHistoryTable(markdown: string): VersionHistoryRow[] {
  const rows: VersionHistoryRow[] = [];
  const lines = markdown.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|")) continue;
    const cells = trimmed
      .slice(1, trimmed.endsWith("|") ? -1 : undefined)
      .split("|")
      .map((cell) => cell.trim());
    if (cells.length < 5) continue;
    const version = cells[0] ?? "";
    if (!parseVersion(version)) continue;

    const date = cells[1] ?? "";
    const note = cells[2] ?? "";
    const resumeCell = cells[3] ?? "";
    const cvCell = cells[4] ?? "";

    const resumeLinks = extractMarkdownLinks(resumeCell);
    const cvLinks = extractMarkdownLinks(cvCell);

    rows.push({
      version,
      date,
      note,
      resumePdf: resumeLinks.pdf ?? "",
      resumeDocx: resumeLinks.docx ?? "",
      cvPdf: cvLinks.pdf ?? "",
      cvDocx: cvLinks.docx ?? "",
    });
  }

  return rows.sort((a, b) => compareVersions(b.version, a.version));
}

function safeDecodeUri(value: string): string {
  try {
    return decodeURI(value);
  } catch {
    return value;
  }
}

function extractMarkdownLinks(cell: string): { pdf?: string; docx?: string } {
  const result: { pdf?: string; docx?: string } = {};
  const linkRe = /\[([^\]]+)\]\(([^)]+)\)/g;
  for (const match of cell.matchAll(linkRe)) {
    const rawTarget = match[2]?.replace(/^\.\//, "") ?? "";
    const target = safeDecodeUri(rawTarget);
    if (target.endsWith(".pdf")) result.pdf = target;
    if (target.endsWith(".docx")) result.docx = target;
  }
  return result;
}

export async function detectLatestVersion(outputDir: string): Promise<string | null> {
  const versions = new Set<string>();

  try {
    const readme = await readFile(path.join(outputDir, "README.md"), "utf8");
    for (const row of parseHistoryTable(readme)) {
      versions.add(row.version);
    }
  } catch {
    // README.md does not exist yet
  }

  try {
    const files = await readdir(outputDir);
    for (const file of files) {
      const match = FILE_VERSION_RE.exec(file);
      if (match?.[1]) versions.add(match[1]);
    }
  } catch {
    // outputDir does not exist yet
  }

  if (versions.size === 0) return null;
  const sorted = [...versions].sort(compareVersions);
  return sorted[sorted.length - 1] ?? null;
}

export async function resolveNextVersion(options: {
  outputDir: string;
  explicitVersion?: string;
  bump?: boolean;
}): Promise<string> {
  if (options.explicitVersion) {
    return assertValidVersion(options.explicitVersion);
  }
  const latest = await detectLatestVersion(options.outputDir);
  if (!latest) return "v0.01";
  if (options.bump) return bumpMinorVersion(latest);
  return latest;
}

function sanitizeTableCell(text: string): string {
  return text.replaceAll("|", "｜").replace(/\r?\n/g, " ").trim();
}

export function renderOutputReadme(rows: readonly VersionHistoryRow[]): string {
  const sorted = [...rows].sort((a, b) => compareVersions(b.version, a.version));
  const tableLines = sorted.map((row) => {
    const resumeLinks = [
      row.resumePdf ? `[PDF](./${encodeURI(row.resumePdf)})` : "",
      row.resumeDocx ? `[Word](./${encodeURI(row.resumeDocx)})` : "",
    ]
      .filter(Boolean)
      .join(" / ");
    const cvLinks = [
      row.cvPdf ? `[PDF](./${encodeURI(row.cvPdf)})` : "",
      row.cvDocx ? `[Word](./${encodeURI(row.cvDocx)})` : "",
    ]
      .filter(Boolean)
      .join(" / ");
    return `| ${row.version} | ${sanitizeTableCell(row.date)} | ${sanitizeTableCell(row.note)} | ${resumeLinks} | ${cvLinks} |`;
  });

  return [
    "# 出力ドキュメント一覧 (`output/`)",
    "",
    "`pnpm build` を実行すると、このディレクトリに同じ版番号で以下 4 ファイルが生成され、下部の版一覧表が自動更新されます。",
    "",
    "- `履歴書_<氏名>_v0.01.pdf` / `.docx`",
    "- `職務経歴書_<氏名>_v0.01.pdf` / `.docx`",
    "",
    "> **プライバシー保護**: 初期設定では `.gitignore` により `*.pdf` / `*.docx` / `renders/*` は Git の追跡対象外です。Private リポジトリで自分の版履歴を Git 管理したい場合は、ルート [README.md](../README.md) の手順を参照してください。",
    "",
    "## 版一覧",
    "",
    "| 版 | 日付 | 変更内容 | 履歴書 | 職務経歴書 |",
    "| --- | --- | --- | --- | --- |",
    ...tableLines,
    "",
  ].join("\n");
}

export async function updateOutputReadme(
  outputDir: string,
  newRow: VersionHistoryRow,
): Promise<string> {
  const readmePath = path.join(outputDir, "README.md");
  let existingRows: VersionHistoryRow[] = [];
  try {
    const current = await readFile(readmePath, "utf8");
    existingRows = parseHistoryTable(current);
  } catch {
    existingRows = [];
  }

  const merged = existingRows.filter((row) => row.version !== newRow.version);
  merged.push(newRow);
  const content = renderOutputReadme(merged);
  await writeFile(readmePath, content, "utf8");
  return readmePath;
}
