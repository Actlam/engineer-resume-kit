import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { promisify } from "node:util";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { chromium } from "playwright";
import { detectLatestVersion, parseHistoryTable } from "./versioning.js";

const execFileAsync = promisify(execFile);

const SAMPLE_LEFTOVER_PATTERNS: readonly { label: string; pattern: RegExp }[] = [
  { label: "サンプル氏名（山田太郎）", pattern: /山田\s*太郎/ },
  { label: "サンプル氏名（佐藤花子）", pattern: /佐藤\s*花子/ },
  { label: "サンプル氏名（Taro Yamada）", pattern: /Taro\s+Yamada/i },
  { label: "サンプル氏名（Hanako Sato）", pattern: /Hanako\s+Sato/i },
  { label: "架空企業名（サンプル商事）", pattern: /株式会社サンプル商事/ },
  { label: "架空企業名（架空テック）", pattern: /株式会社架空テック/ },
  { label: "架空企業名（サンプルシステムズ）", pattern: /株式会社サンプルシステムズ/ },
  { label: "架空ドメイン（example.com）", pattern: /example\.com/i },
  { label: "ダミー電話番号（090/080-0000-0000）", pattern: /0[89]0-0000-0000/ },
  { label: "架空住所（架空町/架空南）", pattern: /架空[町南]/ },
];

const PLACEHOLDER_URL_PATTERNS: readonly RegExp[] = [
  /TODO/i,
  /FIXME/i,
  /your-username/i,
  /example\.com/i,
];

export interface PdfInspectionResult {
  readonly filePath: string;
  readonly kind: "resume" | "cv";
  readonly pageCount: number;
  readonly title: string;
  readonly links: readonly string[];
  readonly blankPages: readonly number[];
  readonly sampleMatches: readonly string[];
  readonly renderedPngs: readonly string[];
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

export interface VerifySummary {
  readonly version: string;
  readonly documents: readonly PdfInspectionResult[];
  readonly privacyErrors: readonly string[];
  readonly privacyWarnings: readonly string[];
  readonly ok: boolean;
}

function getPdfJsAssetPaths(projectRoot: string): { cMapUrl: string; standardFontDataUrl: string } {
  const pkgRoot = path.join(projectRoot, "node_modules", "pdfjs-dist");
  return {
    cMapUrl: `${pathToFileURL(path.join(pkgRoot, "cmaps")).href}/`,
    standardFontDataUrl: `${pathToFileURL(path.join(pkgRoot, "standard_fonts")).href}/`,
  };
}

function isValidLinkUri(uri: string): boolean {
  if (uri.startsWith("mailto:")) {
    return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(uri);
  }
  try {
    const parsed = new URL(uri);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

async function isValidDocxZip(filePath: string): Promise<boolean> {
  try {
    const buf = await readFile(filePath);
    // ZIP magic bytes: PK\x03\x04
    return buf.length > 100 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  } catch {
    return false;
  }
}

async function renderPdfToPngsWithPdftoppm(
  pdfPath: string,
  rendersDir: string,
  baseName: string,
): Promise<string[] | null> {
  const prefix = path.join(rendersDir, `${baseName}_page`);
  try {
    await execFileAsync("pdftoppm", ["-png", "-r", "150", pdfPath, prefix]);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return null;
    throw err;
  }

  const files = (await readdir(rendersDir))
    .filter((f) => f.startsWith(`${baseName}_page-`) && f.endsWith(".png"))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

  return files.map((f) => path.join(rendersDir, f));
}

async function renderPdfToPngsWithPlaywright(
  pdfPath: string,
  rendersDir: string,
  baseName: string,
  projectRoot: string,
): Promise<string[]> {
  const pdfBuffer = await readFile(pdfPath);
  const pdfJsPath = path.join(projectRoot, "node_modules", "pdfjs-dist", "legacy", "build", "pdf.mjs");
  const workerPath = path.join(
    projectRoot,
    "node_modules",
    "pdfjs-dist",
    "legacy",
    "build",
    "pdf.worker.mjs",
  );
  const cmapsDir = path.join(projectRoot, "node_modules", "pdfjs-dist", "cmaps");
  const fontsDir = path.join(projectRoot, "node_modules", "pdfjs-dist", "standard_fonts");

  const browser = await chromium.launch();
  const outputPaths: string[] = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1400, height: 2000 } });
    const page = await context.newPage();

    await page.route("https://pdf-render.local/**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/index.html") {
        await route.fulfill({
          status: 200,
          contentType: "text/html; charset=utf-8",
          body: `<!DOCTYPE html><html><body style="margin:0;background:#fff;"><canvas id="c"></canvas><script type="module">
import * as pdfjs from "https://pdf-render.local/pdf.mjs";
pdfjs.GlobalWorkerOptions.workerSrc = "https://pdf-render.local/pdf.worker.mjs";
window.__loadPdfDoc = async () => {
  const doc = await pdfjs.getDocument({
    url: "https://pdf-render.local/target.pdf",
    cMapUrl: "https://pdf-render.local/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "https://pdf-render.local/standard_fonts/",
  }).promise;
  window.__pdfDoc = doc;
  return doc.numPages;
};
</script></body></html>`,
        });
        return;
      }
      if (url.pathname === "/pdf.mjs") {
        await route.fulfill({
          status: 200,
          contentType: "application/javascript",
          body: await readFile(pdfJsPath),
        });
        return;
      }
      if (url.pathname === "/pdf.worker.mjs") {
        await route.fulfill({
          status: 200,
          contentType: "application/javascript",
          body: await readFile(workerPath),
        });
        return;
      }
      if (url.pathname === "/target.pdf") {
        await route.fulfill({
          status: 200,
          contentType: "application/pdf",
          body: pdfBuffer,
        });
        return;
      }
      if (url.pathname.startsWith("/cmaps/")) {
        const rel = url.pathname.slice("/cmaps/".length);
        const body = await readFile(path.join(cmapsDir, path.basename(rel)));
        await route.fulfill({ status: 200, contentType: "application/octet-stream", body });
        return;
      }
      if (url.pathname.startsWith("/standard_fonts/")) {
        const rel = url.pathname.slice("/standard_fonts/".length);
        const body = await readFile(path.join(fontsDir, path.basename(rel)));
        await route.fulfill({ status: 200, contentType: "application/octet-stream", body });
        return;
      }
      await route.fulfill({ status: 404, body: "Not Found" });
    });

    await page.goto("https://pdf-render.local/index.html", { waitUntil: "networkidle" });

    const numPages = await page.evaluate(async () => {
      const loader = (window as unknown as { __loadPdfDoc: () => Promise<number> }).__loadPdfDoc;
      return loader();
    });

    for (let pageNo = 1; pageNo <= numPages; pageNo += 1) {
      await page.evaluate(async (p) => {
        const doc = (window as unknown as { __pdfDoc: { getPage: (n: number) => Promise<unknown> } }).__pdfDoc;
        const pdfPage = (await doc.getPage(p)) as {
          getViewport: (o: { scale: number }) => { width: number; height: number };
          render: (o: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }) => {
            promise: Promise<void>;
          };
        };
        const viewport = pdfPage.getViewport({ scale: 2.0 });
        const canvas = document.getElementById("c") as HTMLCanvasElement;
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas 2D context unavailable");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await pdfPage.render({ canvasContext: ctx, viewport }).promise;
      }, pageNo);

      const pngDataUrl = await page.evaluate(() => {
        const canvas = document.getElementById("c") as HTMLCanvasElement;
        return canvas.toDataURL("image/png");
      });

      const base64 = pngDataUrl.replace(/^data:image\/png;base64,/, "");
      const outPath = path.join(rendersDir, `${baseName}_page-${String(pageNo).padStart(2, "0")}.png`);
      await writeFile(outPath, Buffer.from(base64, "base64"));
      outputPaths.push(outPath);
    }
  } finally {
    await browser.close();
  }

  return outputPaths;
}

async function renderPdfToPngs(
  pdfPath: string,
  rendersDir: string,
  projectRoot: string,
): Promise<string[]> {
  await mkdir(rendersDir, { recursive: true });
  const baseName = path.basename(pdfPath, ".pdf");

  // Remove stale renders for this document
  const existing = await readdir(rendersDir);
  await Promise.all(
    existing
      .filter((f) => f.startsWith(`${baseName}_page-`) && f.endsWith(".png"))
      .map((f) => rm(path.join(rendersDir, f), { force: true })),
  );

  const pdftoppmResult = await renderPdfToPngsWithPdftoppm(pdfPath, rendersDir, baseName);
  if (pdftoppmResult !== null) {
    return pdftoppmResult;
  }
  return renderPdfToPngsWithPlaywright(pdfPath, rendersDir, baseName, projectRoot);
}

export async function inspectPdf(options: {
  pdfPath: string;
  kind: "resume" | "cv";
  rendersDir: string;
  projectRoot: string;
  allowExample: boolean;
  maxCvPages?: number;
}): Promise<PdfInspectionResult> {
  const { pdfPath, kind, rendersDir, projectRoot, allowExample } = options;
  const maxCvPages = options.maxCvPages ?? 3;
  const errors: string[] = [];
  const warnings: string[] = [];

  const data = new Uint8Array(await readFile(pdfPath));
  const assets = getPdfJsAssetPaths(projectRoot);
  const loadingTask = pdfjsLib.getDocument({
    data,
    cMapUrl: assets.cMapUrl,
    cMapPacked: true,
    standardFontDataUrl: assets.standardFontDataUrl,
    useSystemFonts: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  const pageCount = pdfDoc.numPages;

  const meta = await pdfDoc.getMetadata();
  const info = (meta.info ?? {}) as Record<string, unknown>;
  const title = typeof info["Title"] === "string" ? info["Title"].trim() : "";

  if (!title) {
    errors.push("PDF メタデータの Title が空です");
  }

  const allLinks = new Set<string>();
  const blankPages: number[] = [];
  const textChunks: string[] = [title];

  for (let pageNo = 1; pageNo <= pageCount; pageNo += 1) {
    const page = await pdfDoc.getPage(pageNo);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item) => ("str" in item && typeof item.str === "string" ? item.str : ""))
      .join(" ")
      .trim();

    textChunks.push(pageText);
    if (pageText.replace(/\s+/g, "").length < 10) {
      blankPages.push(pageNo);
      errors.push(`ページ ${pageNo} がほぼ空白です（改ページ崩れの可能性があります）`);
    }

    const annotations = await page.getAnnotations();
    for (const ann of annotations) {
      const record = ann as Record<string, unknown>;
      const uri =
        typeof record["url"] === "string"
          ? record["url"]
          : typeof record["unsafeUrl"] === "string"
            ? record["unsafeUrl"]
            : null;
      if (uri) {
        allLinks.add(uri);
      }
    }
  }

  await pdfDoc.destroy();

  // Page count validation
  if (kind === "resume") {
    if (pageCount !== 1) {
      errors.push(`履歴書のページ数が想定外です（${pageCount}ページ / 想定: A4 1ページ）`);
    }
  } else {
    if (pageCount < 1) {
      errors.push("職務経歴書が空です");
    } else if (pageCount > maxCvPages) {
      warnings.push(
        `職務経歴書が ${pageCount} ページあります（推奨目安: 2〜${maxCvPages}ページ以内）。情報量や改ページを見直してください`,
      );
    }
  }

  // Sample leftover detection
  const fullText = textChunks.join("\n");
  const sampleMatches: string[] = [];
  for (const check of SAMPLE_LEFTOVER_PATTERNS) {
    if (check.pattern.test(fullText)) {
      sampleMatches.push(check.label);
    }
  }
  if (sampleMatches.length > 0 && !allowExample) {
    errors.push(
      `サンプル由来の文字列が残っています（本番提出前に置換してください）: ${sampleMatches.join(" / ")}`,
    );
  }

  // Link validation
  const links = [...allLinks];
  for (const uri of links) {
    if (!isValidLinkUri(uri)) {
      errors.push(`不正な形式のリンクが含まれています: ${uri}`);
    } else if (!allowExample && PLACEHOLDER_URL_PATTERNS.some((re) => re.test(uri))) {
      errors.push(`プレースホルダURLが残っています: ${uri}`);
    }
  }

  // Verify corresponding .docx exists and is a valid zip archive
  const docxPath = pdfPath.replace(/\.pdf$/, ".docx");
  if (!(await isValidDocxZip(docxPath))) {
    errors.push(`対応する Word ファイルが見つからないか破損しています: ${path.basename(docxPath)}`);
  }

  // Render actual PDF pages to PNGs
  const renderedPngs = await renderPdfToPngs(pdfPath, rendersDir, projectRoot);
  if (renderedPngs.length !== pageCount) {
    errors.push(`PNG レンダリング枚数 (${renderedPngs.length}) が PDF ページ数 (${pageCount}) と一致しません`);
  }

  return {
    filePath: pdfPath,
    kind,
    pageCount,
    title,
    links,
    blankPages,
    sampleMatches,
    renderedPngs,
    errors,
    warnings,
  };
}

const ALLOWED_TRACKED_DATA_PATHS = new Set([
  "data/profile.career-change.example.yaml",
  "data/profile.experienced.example.yaml",
  "inputs/README.md",
  "output/README.md",
]);

export async function checkPrivacyGitignore(
  projectRoot: string,
  options?: { strictPublic?: boolean },
): Promise<{
  errors: string[];
  warnings: string[];
}> {
  const strictPublic = options?.strictPublic ?? false;
  const errors: string[] = [];
  const warnings: string[] = [];

  const gitignorePath = path.join(projectRoot, ".gitignore");
  try {
    await stat(gitignorePath);
  } catch {
    errors.push(".gitignore が存在しません（個人情報保護ガードが未設定です）");
    return { errors, warnings };
  }

  const protectedSamples = [
    "data/profile.yaml",
    "data/profile.personal.local.yaml",
    "inputs/personal-memo.txt",
    "data/photos/id.jpg",
    "output/履歴書_test_v0.01.pdf",
    "output/職務経歴書_test_v0.01.docx",
    "output/HISTORY.md",
    "output/renders/page-01.png",
  ];

  // Check via git check-ignore when inside a git repository
  try {
    await execFileAsync("git", ["rev-parse", "--is-inside-work-tree"], { cwd: projectRoot });
  } catch {
    const msg = "Git リポジトリ外のため git check-ignore による検証を実行できませんでした";
    if (strictPublic) {
      errors.push(`Public リポジトリ保護エラー: ${msg}`);
    } else {
      warnings.push(msg);
    }
    return { errors, warnings };
  }

  for (const samplePath of protectedSamples) {
    try {
      await execFileAsync("git", ["check-ignore", "--quiet", "--no-index", samplePath], {
        cwd: projectRoot,
      });
    } catch {
      if (strictPublic) {
        errors.push(
          `Public リポジトリ保護エラー: .gitignore で "${samplePath}" が除外されていません`,
        );
      } else {
        warnings.push(
          `.gitignore で "${samplePath}" が除外されていません（Privateリポジトリで意図的に管理している場合は問題ありません）`,
        );
      }
    }
  }

  // Check if any real personal file or generated document is currently tracked in git
  try {
    const { stdout } = await execFileAsync(
      "git",
      ["-c", "core.quotePath=false", "ls-files", "data", "inputs", "output"],
      { cwd: projectRoot },
    );
    const trackedSensitive = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(
        (line) =>
          line.length > 0 &&
          !line.endsWith(".gitkeep") &&
          !ALLOWED_TRACKED_DATA_PATHS.has(line),
      );

    if (trackedSensitive.length > 0) {
      if (strictPublic) {
        errors.push(
          `Public リポジトリ保護エラー: 個人情報または生成物が Git 追跡対象に含まれています（直ちに削除し履歴から除去してください）: ${trackedSensitive.join(", ")}`,
        );
      } else {
        warnings.push(
          `個人情報になり得るファイルが Git 追跡対象に含まれています（Public リポジトリへ push しないよう注意）: ${trackedSensitive.join(", ")}`,
        );
      }
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    if (strictPublic) {
      errors.push(`Public リポジトリ保護エラー: git ls-files の実行に失敗しました (${detail})`);
    } else {
      warnings.push(`git ls-files による追跡ファイル確認をスキップしました (${detail})`);
    }
  }

  // Detect legacy personal version rows accidentally left in tracked output/README.md
  try {
    const outputReadme = await readFile(path.join(projectRoot, "output", "README.md"), "utf8");
    if (parseHistoryTable(outputReadme).length > 0) {
      const msg =
        '追跡対象の "output/README.md" にビルド版履歴行が含まれています（氏名の誤コミットを防ぐため output/HISTORY.md へ移行してください）';
      if (strictPublic) {
        errors.push(`Public リポジトリ保護エラー: ${msg}`);
      } else {
        warnings.push(msg);
      }
    }
  } catch {
    // output/README.md is optional
  }

  return { errors, warnings };
}

export async function verifyOutputs(options: {
  outputDir: string;
  projectRoot: string;
  version?: string;
  allowExample?: boolean;
  maxCvPages?: number;
  strictPublic?: boolean;
}): Promise<VerifySummary> {
  const outputAbs = path.resolve(options.projectRoot, options.outputDir);
  const rendersDir = path.join(outputAbs, "renders");
  const version = options.version ?? (await detectLatestVersion(outputAbs));

  if (!version) {
    throw new Error(
      `検証対象のビルド済み PDF が見つかりません (${outputAbs})。先に pnpm build を実行してください。`,
    );
  }

  const files = await readdir(outputAbs);
  const resumePdf = files.find((f) => f.startsWith("履歴書_") && f.endsWith(`_${version}.pdf`));
  const cvPdf = files.find((f) => f.startsWith("職務経歴書_") && f.endsWith(`_${version}.pdf`));

  if (!resumePdf || !cvPdf) {
    throw new Error(
      `版 ${version} の PDF が揃っていません（履歴書: ${resumePdf ?? "なし"}, 職務経歴書: ${cvPdf ?? "なし"}）`,
    );
  }

  const allowExample = options.allowExample ?? false;
  const resumeResult = await inspectPdf({
    pdfPath: path.join(outputAbs, resumePdf),
    kind: "resume",
    rendersDir,
    projectRoot: options.projectRoot,
    allowExample,
  });
  const cvResult = await inspectPdf({
    pdfPath: path.join(outputAbs, cvPdf),
    kind: "cv",
    rendersDir,
    projectRoot: options.projectRoot,
    allowExample,
    maxCvPages: options.maxCvPages,
  });

  const privacy = await checkPrivacyGitignore(options.projectRoot, {
    strictPublic: options.strictPublic,
  });
  const documents = [resumeResult, cvResult];
  const hasErrors =
    privacy.errors.length > 0 || documents.some((doc) => doc.errors.length > 0);

  return {
    version,
    documents,
    privacyErrors: privacy.errors,
    privacyWarnings: privacy.warnings,
    ok: !hasErrors,
  };
}

async function runCli(): Promise<void> {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      version: { type: "string", short: "v" },
      "output-dir": { type: "string", short: "o", default: "output" },
      "allow-example": { type: "boolean", default: false },
      "privacy-only": { type: "boolean", default: false },
      "strict-public": { type: "boolean", default: false },
      "max-cv-pages": { type: "string" },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    process.stdout.write(
      [
        "使い方: pnpm verify [options]",
        "",
        "Options:",
        "  -v, --version <vX.YY>    検証対象の版番号 (省略時は最新版を自動検出)",
        "  -o, --output-dir <dir>   出力先ディレクトリ (default: output)",
        "      --allow-example      サンプルデータ（山田太郎・example.com等）の残存チェックを許可",
        "      --privacy-only       .gitignore と追跡ファイルの個人情報保護チェックのみを実行",
        "      --strict-public      Publicリポジトリ基準で保護解除や個人データ追跡をエラー扱いにする",
        "      --max-cv-pages <n>   職務経歴書の警告しきい値ページ数 (default: 3)",
        "  -h, --help               このヘルプを表示",
        "",
      ].join("\n"),
    );
    return;
  }

  if (values["privacy-only"]) {
    const privacy = await checkPrivacyGitignore(process.cwd(), {
      strictPublic: values["strict-public"],
    });
    const lines: string[] = ["=== プライバシー・.gitignore 保護チェック ==="];
    if (privacy.errors.length === 0 && privacy.warnings.length === 0) {
      lines.push("  - OK（個人データ・出力物は .gitignore で保護されています）");
    } else {
      for (const w of privacy.warnings) lines.push(`  [WARN] ${w}`);
      for (const e of privacy.errors) lines.push(`  [ERROR] ${e}`);
    }
    if (privacy.errors.length > 0) {
      lines.push("結果: FAIL");
      process.exitCode = 1;
    } else {
      lines.push("結果: PASS");
    }
    process.stdout.write(`${lines.join("\n")}\n`);
    return;
  }

  const maxCvPages = values["max-cv-pages"] ? Number(values["max-cv-pages"]) : undefined;
  const summary = await verifyOutputs({
    outputDir: values["output-dir"],
    projectRoot: process.cwd(),
    version: values.version,
    allowExample: values["allow-example"],
    strictPublic: values["strict-public"],
    maxCvPages: Number.isFinite(maxCvPages) ? maxCvPages : undefined,
  });

  const rel = (p: string): string => path.relative(process.cwd(), p);
  const lines: string[] = [`=== 検品レポート (${summary.version}) ===`, ""];

  for (const doc of summary.documents) {
    const label = doc.kind === "resume" ? "履歴書" : "職務経歴書";
    lines.push(`[${label}] ${rel(doc.filePath)}`);
    lines.push(`  - ページ数: ${doc.pageCount} ページ`);
    lines.push(`  - PDF Title: ${doc.title || "(未設定)"}`);
    lines.push(`  - 検出リンク (${doc.links.length}件):`);
    if (doc.links.length === 0) {
      lines.push("      (なし)");
    } else {
      for (const link of doc.links) {
        lines.push(`      - ${link}`);
      }
    }
    lines.push(`  - 目視検品用 PNG (${doc.renderedPngs.length}枚):`);
    for (const png of doc.renderedPngs) {
      lines.push(`      - ${rel(png)}`);
    }
    for (const w of doc.warnings) {
      lines.push(`  [WARN] ${w}`);
    }
    for (const e of doc.errors) {
      lines.push(`  [ERROR] ${e}`);
    }
    lines.push("");
  }

  lines.push("[プライバシー・.gitignore 保護チェック]");
  if (summary.privacyErrors.length === 0 && summary.privacyWarnings.length === 0) {
    lines.push("  - OK（個人データ・出力物は .gitignore で保護されています）");
  } else {
    for (const w of summary.privacyWarnings) lines.push(`  [WARN] ${w}`);
    for (const e of summary.privacyErrors) lines.push(`  [ERROR] ${e}`);
  }
  lines.push("");

  if (summary.ok) {
    lines.push("結果: PASS（上記の PNG 画像を目視確認して仕上げてください）");
  } else {
    lines.push("結果: FAIL（上記の [ERROR] を修正して再ビルド・再検品してください）");
    process.exitCode = 1;
  }

  process.stdout.write(`${lines.join("\n")}\n`);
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
