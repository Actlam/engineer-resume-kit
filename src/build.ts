import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { chromium } from "playwright";
import { ZodError } from "zod";
import { loadPhotoImage, type LoadedImage } from "./html-utils.js";
import { renderCvDocx } from "./render-cv-docx.js";
import { renderCvHtml } from "./render-cv-html.js";
import { renderResumeDocx } from "./render-resume-docx.js";
import { renderResumeHtml } from "./render-resume-html.js";
import { loadProfileFromFile, resolveFileNameLabel, type Profile } from "./schema.js";
import { resolveNextVersion, updateOutputHistory } from "./versioning.js";

export interface BuildOptions {
  readonly inputPath: string;
  readonly outputDir: string;
  readonly bump: boolean;
  readonly explicitVersion?: string;
  readonly note: string;
  readonly projectRoot: string;
}

export interface BuildResult {
  readonly version: string;
  readonly resumePdfPath: string;
  readonly resumeDocxPath: string;
  readonly cvPdfPath: string;
  readonly cvDocxPath: string;
  readonly historyPath: string;
}

async function fileExists(target: string): Promise<boolean> {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
}

async function renderHtmlToPdf(html: string, pdfPath: string): Promise<void> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle" });
    await page.emulateMedia({ media: "print" });
    await page.pdf({
      path: pdfPath,
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
    });
  } finally {
    await browser.close();
  }
}

export async function buildDocuments(options: BuildOptions): Promise<BuildResult> {
  const inputAbs = path.resolve(options.projectRoot, options.inputPath);
  const outputAbs = path.resolve(options.projectRoot, options.outputDir);

  if (!(await fileExists(inputAbs))) {
    throw new Error(
      [
        `入力ファイルが見つかりません: ${inputAbs}`,
        "まずサンプルファイルを data/profile.yaml へコピーするか、--input でファイルを指定してください。",
        "  例（未経験転職向け）: cp data/profile.career-change.example.yaml data/profile.yaml",
        "  例（経験者向け）:     cp data/profile.experienced.example.yaml data/profile.yaml",
      ].join("\n"),
    );
  }

  let profile: Profile;
  try {
    profile = await loadProfileFromFile(inputAbs);
  } catch (err) {
    if (err instanceof ZodError) {
      const details = err.issues
        .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
        .join("\n");
      throw new Error(`プロフィールYAMLのバリデーションに失敗しました:\n${details}`);
    }
    throw err;
  }

  let photo: LoadedImage | null = null;
  if (profile.personal.photoPath) {
    photo = await loadPhotoImage(profile.personal.photoPath, options.projectRoot);
  }

  await mkdir(outputAbs, { recursive: true });
  const version = await resolveNextVersion({
    outputDir: outputAbs,
    explicitVersion: options.explicitVersion,
    bump: options.bump,
  });

  const nameLabel = resolveFileNameLabel(profile);
  const resumeBase = `履歴書_${nameLabel}_${version}`;
  const cvBase = `職務経歴書_${nameLabel}_${version}`;

  const resumePdfName = `${resumeBase}.pdf`;
  const resumeDocxName = `${resumeBase}.docx`;
  const cvPdfName = `${cvBase}.pdf`;
  const cvDocxName = `${cvBase}.docx`;

  const resumePdfPath = path.join(outputAbs, resumePdfName);
  const resumeDocxPath = path.join(outputAbs, resumeDocxName);
  const cvPdfPath = path.join(outputAbs, cvPdfName);
  const cvDocxPath = path.join(outputAbs, cvDocxName);

  const resumeHtml = renderResumeHtml({ profile, version, photo });
  const cvHtml = renderCvHtml({ profile, version });

  const [resumeDocxBuf, cvDocxBuf] = await Promise.all([
    renderResumeDocx({ profile, version, photo }),
    renderCvDocx({ profile, version }),
  ]);

  await Promise.all([
    writeFile(resumeDocxPath, resumeDocxBuf),
    writeFile(cvDocxPath, cvDocxBuf),
  ]);

  // Render PDFs sequentially or in one browser instance for speed
  const browser = await chromium.launch();
  try {
    const resumePage = await browser.newPage();
    await resumePage.setContent(resumeHtml, { waitUntil: "networkidle" });
    await resumePage.emulateMedia({ media: "print" });
    await resumePage.pdf({
      path: resumePdfPath,
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
    });
    await resumePage.close();

    const cvPage = await browser.newPage();
    await cvPage.setContent(cvHtml, { waitUntil: "networkidle" });
    await cvPage.emulateMedia({ media: "print" });
    await cvPage.pdf({
      path: cvPdfPath,
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
    });
    await cvPage.close();
  } finally {
    await browser.close();
  }

  const historyPath = await updateOutputHistory(outputAbs, {
    version,
    date: profile.meta.updatedDate,
    note: options.note,
    resumePdf: resumePdfName,
    resumeDocx: resumeDocxName,
    cvPdf: cvPdfName,
    cvDocx: cvDocxName,
  });

  return {
    version,
    resumePdfPath,
    resumeDocxPath,
    cvPdfPath,
    cvDocxPath,
    historyPath,
  };
}

export { renderHtmlToPdf };

async function runCli(): Promise<void> {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      input: { type: "string", short: "i", default: "data/profile.yaml" },
      "output-dir": { type: "string", short: "o", default: "output" },
      bump: { type: "boolean", short: "b", default: false },
      version: { type: "string", short: "v" },
      note: { type: "string", short: "n", default: "ドキュメント更新" },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    process.stdout.write(
      [
        "使い方: pnpm build [options]",
        "",
        "Options:",
        "  -i, --input <path>        入力YAMLファイル (default: data/profile.yaml)",
        "  -o, --output-dir <dir>    出力先ディレクトリ (default: output)",
        "  -b, --bump                版番号を1つ繰り上げる (例: v0.01 -> v0.02)",
        "  -v, --version <vX.YY>     版番号を明示指定する (例: v0.03)",
        "  -n, --note <text>         output/HISTORY.md に記録する変更内容",
        "  -h, --help                このヘルプを表示",
        "",
      ].join("\n"),
    );
    return;
  }

  const result = await buildDocuments({
    inputPath: values.input,
    outputDir: values["output-dir"],
    bump: values.bump,
    explicitVersion: values.version,
    note: values.note,
    projectRoot: process.cwd(),
  });

  const rel = (p: string): string => path.relative(process.cwd(), p);
  process.stdout.write(
    [
      `ビルド完了 (${result.version})`,
      `  - 履歴書 PDF : ${rel(result.resumePdfPath)}`,
      `  - 履歴書 Word: ${rel(result.resumeDocxPath)}`,
      `  - 職務経歴書 PDF : ${rel(result.cvPdfPath)}`,
      `  - 職務経歴書 Word: ${rel(result.cvDocxPath)}`,
      `  - 版一覧更新 : ${rel(result.historyPath)}`,
      "",
      `次のステップ: pnpm verify --version ${result.version}`,
      "",
    ].join("\n"),
  );
}

const isDirectEntry =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectEntry) {
  runCli().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`エラー: ${message}\n`);
    process.exitCode = 1;
  });
}
