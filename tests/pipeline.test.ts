import { mkdtemp, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { buildDocuments } from "../src/build.js";
import { verifyOutputs } from "../src/verify.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "resume-kit-e2e-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) await rm(dir, { recursive: true, force: true });
  }
});

describe("build & verify end-to-end pipeline", () => {
  it("builds career-change example, detects sample leftovers by default, and passes with allowExample", async () => {
    const outDir = await makeTempDir();

    const buildRes = await buildDocuments({
      inputPath: "data/profile.career-change.example.yaml",
      outputDir: outDir,
      bump: false,
      note: "E2Eテスト",
      projectRoot,
    });

    expect(buildRes.version).toBe("v0.01");

    // Without allowExample, sample name detection must fail verification
    const strictSummary = await verifyOutputs({
      outputDir: outDir,
      projectRoot,
      version: "v0.01",
      allowExample: false,
    });
    expect(strictSummary.ok).toBe(false);
    expect(
      strictSummary.documents.some((doc) =>
        doc.errors.some((err) => err.includes("サンプル由来の文字列")),
      ),
    ).toBe(true);

    // With allowExample, verification must pass and produce rendered PNGs
    const exampleSummary = await verifyOutputs({
      outputDir: outDir,
      projectRoot,
      version: "v0.01",
      allowExample: true,
    });
    expect(exampleSummary.ok).toBe(true);
    expect(exampleSummary.documents).toHaveLength(2);

    const resumeDoc = exampleSummary.documents.find((d) => d.kind === "resume");
    const cvDoc = exampleSummary.documents.find((d) => d.kind === "cv");
    expect(resumeDoc?.pageCount).toBe(2);
    expect(resumeDoc?.title).toBe("履歴書_山田太郎_v0.01");
    expect(cvDoc?.pageCount).toBeGreaterThanOrEqual(2);
    expect(cvDoc?.pageCount).toBeLessThanOrEqual(3);
    expect(cvDoc?.links).toContain("https://github.com/example-taro-yamada/onboard-flow");

    for (const png of [...(resumeDoc?.renderedPngs ?? []), ...(cvDoc?.renderedPngs ?? [])]) {
      const info = await stat(png);
      expect(info.size).toBeGreaterThan(1000);
    }
  });

  it("builds and verifies experienced example cleanly within 2-3 CV pages", async () => {
    const outDir = await makeTempDir();

    await buildDocuments({
      inputPath: "data/profile.experienced.example.yaml",
      outputDir: outDir,
      bump: false,
      note: "経験者E2Eテスト",
      projectRoot,
    });

    const summary = await verifyOutputs({
      outputDir: outDir,
      projectRoot,
      version: "v0.01",
      allowExample: true,
    });

    expect(summary.ok).toBe(true);
    const resumeDoc = summary.documents.find((d) => d.kind === "resume");
    const cvDoc = summary.documents.find((d) => d.kind === "cv");
    expect(resumeDoc?.pageCount).toBe(2);
    expect(cvDoc?.pageCount).toBeGreaterThanOrEqual(2);
    expect(cvDoc?.pageCount).toBeLessThanOrEqual(3);
    expect(cvDoc?.warnings).toHaveLength(0);
  });
});
