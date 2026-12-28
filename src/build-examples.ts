import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser } from "playwright";
import { buildDocuments } from "./build.js";
import { verifyOutputs } from "./verify.js";

const SHEET_TARGET_WIDTH_PX = 1080;
const FRAME_PADDING_PX = 14;

export interface ExampleArtifact {
  readonly pdfPath: string;
  readonly imagePaths: readonly string[];
}

export interface BuildExamplesResult {
  readonly careerChangeResume: ExampleArtifact;
  readonly careerChangeCv: ExampleArtifact;
  readonly experiencedCv: ExampleArtifact;
}

async function framePngForReadme(
  browser: Browser,
  inputPngPath: string,
  outputPngPath: string,
): Promise<void> {
  const rawBuffer = await readFile(inputPngPath);
  const dataUri = `data:image/png;base64,${rawBuffer.toString("base64")}`;

  const page = await browser.newPage({
    viewport: { width: SHEET_TARGET_WIDTH_PX + FRAME_PADDING_PX * 2 + 40, height: 1800 },
    deviceScaleFactor: 1,
  });

  try {
    await page.setContent(
      `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #f1f5f9;
    }
    #frame {
      display: inline-block;
      padding: ${FRAME_PADDING_PX}px;
      background: #f1f5f9;
    }
    #sheet {
      display: block;
      width: ${SHEET_TARGET_WIDTH_PX}px;
      height: auto;
      background: #ffffff;
      border: 1.5px solid #cbd5e1;
      border-radius: 3px;
      box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
    }
  </style>
</head>
<body>
  <div id="frame">
    <img id="sheet" src="${dataUri}" alt="preview" />
  </div>
</body>
</html>`,
      { waitUntil: "load" },
    );

    const frameLocator = page.locator("#frame");
    const pngBuffer = await frameLocator.screenshot({ type: "png" });
    await writeFile(outputPngPath, pngBuffer);
  } finally {
    await page.close();
  }
}

export async function buildExamplePreviews(projectRoot: string): Promise<BuildExamplesResult> {
  const examplesRoot = path.join(projectRoot, "docs", "examples");
  const pdfDir = path.join(examplesRoot, "pdf");
  const imagesDir = path.join(examplesRoot, "images");

  await mkdir(pdfDir, { recursive: true });
  await mkdir(imagesDir, { recursive: true });

  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "engineer-resume-examples-"));
  const ccTempDir = path.join(tempRoot, "career-change");
  const expTempDir = path.join(tempRoot, "experienced");

  try {
    const ccBuild = await buildDocuments({
      inputPath: "data/profile.career-change.example.yaml",
      outputDir: ccTempDir,
      bump: false,
      explicitVersion: "v0.01",
      note: "未経験転職サンプル見本",
      projectRoot,
    });
    const ccVerify = await verifyOutputs({
      outputDir: ccTempDir,
      projectRoot,
      version: "v0.01",
      allowExample: true,
    });
    if (!ccVerify.ok) {
      throw new Error(`未経験転職サンプルの検品に失敗しました (${ccVerify.version})`);
    }

    const expBuild = await buildDocuments({
      inputPath: "data/profile.experienced.example.yaml",
      outputDir: expTempDir,
      bump: false,
      explicitVersion: "v0.01",
      note: "経験者サンプル見本",
      projectRoot,
    });
    const expVerify = await verifyOutputs({
      outputDir: expTempDir,
      projectRoot,
      version: "v0.01",
      allowExample: true,
    });
    if (!expVerify.ok) {
      throw new Error(`経験者サンプルの検品に失敗しました (${expVerify.version})`);
    }

    // Clear previous generated assets so removed pages don't linger
    await rm(pdfDir, { recursive: true, force: true });
    await rm(imagesDir, { recursive: true, force: true });
    await mkdir(pdfDir, { recursive: true });
    await mkdir(imagesDir, { recursive: true });

    const ccResumePdfDest = path.join(pdfDir, "career-change-resume.pdf");
    const ccCvPdfDest = path.join(pdfDir, "career-change-cv.pdf");
    const expCvPdfDest = path.join(pdfDir, "experienced-cv.pdf");

    await Promise.all([
      copyFile(ccBuild.resumePdfPath, ccResumePdfDest),
      copyFile(ccBuild.cvPdfPath, ccCvPdfDest),
      copyFile(expBuild.cvPdfPath, expCvPdfDest),
    ]);

    const ccResumeDoc = ccVerify.documents.find((d) => d.kind === "resume");
    const ccCvDoc = ccVerify.documents.find((d) => d.kind === "cv");
    const expCvDoc = expVerify.documents.find((d) => d.kind === "cv");

    if (!ccResumeDoc || !ccCvDoc || !expCvDoc) {
      throw new Error("検品結果から対象ドキュメントを取得できませんでした");
    }

    const ccResumeImages: string[] = [];
    const ccCvImages: string[] = [];
    const expCvImages: string[] = [];

    const browser = await chromium.launch();
    try {
      for (let i = 0; i < ccResumeDoc.renderedPngs.length; i += 1) {
        const srcPng = ccResumeDoc.renderedPngs[i];
        if (!srcPng) continue;
        const destPng = path.join(imagesDir, `career-change-resume-p${i + 1}.png`);
        await framePngForReadme(browser, srcPng, destPng);
        ccResumeImages.push(destPng);
      }

      for (let i = 0; i < ccCvDoc.renderedPngs.length; i += 1) {
        const srcPng = ccCvDoc.renderedPngs[i];
        if (!srcPng) continue;
        const destPng = path.join(imagesDir, `career-change-cv-p${i + 1}.png`);
        await framePngForReadme(browser, srcPng, destPng);
        ccCvImages.push(destPng);
      }

      for (let i = 0; i < expCvDoc.renderedPngs.length; i += 1) {
        const srcPng = expCvDoc.renderedPngs[i];
        if (!srcPng) continue;
        const destPng = path.join(imagesDir, `experienced-cv-p${i + 1}.png`);
        await framePngForReadme(browser, srcPng, destPng);
        expCvImages.push(destPng);
      }
    } finally {
      await browser.close();
    }

    return {
      careerChangeResume: { pdfPath: ccResumePdfDest, imagePaths: ccResumeImages },
      careerChangeCv: { pdfPath: ccCvPdfDest, imagePaths: ccCvImages },
      experiencedCv: { pdfPath: expCvPdfDest, imagePaths: expCvImages },
    };
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
}

async function runCli(): Promise<void> {
  const projectRoot = process.cwd();
  const result = await buildExamplePreviews(projectRoot);
  const rel = (p: string): string => path.relative(projectRoot, p);

  const lines = [
    "サンプル見本（PDF / プレビューPNG）を再生成しました:",
    `  - 未経験転職 履歴書 PDF : ${rel(result.careerChangeResume.pdfPath)}`,
    ...result.careerChangeResume.imagePaths.map((p) => `      PNG: ${rel(p)}`),
    `  - 未経験転職 職務経歴書 PDF : ${rel(result.careerChangeCv.pdfPath)}`,
    ...result.careerChangeCv.imagePaths.map((p) => `      PNG: ${rel(p)}`),
    `  - 経験者 職務経歴書 PDF : ${rel(result.experiencedCv.pdfPath)}`,
    ...result.experiencedCv.imagePaths.map((p) => `      PNG: ${rel(p)}`),
    "",
  ];
  process.stdout.write(lines.join("\n"));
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
