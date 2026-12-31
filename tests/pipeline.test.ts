import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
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
    expect(resumeDoc?.pageCount).toBe(1);
    expect(resumeDoc?.title).toBe("履歴書_山田太郎_v0.01");
    expect(cvDoc?.pageCount).toBeGreaterThanOrEqual(2);
    expect(cvDoc?.pageCount).toBeLessThanOrEqual(3);
    expect(cvDoc?.links).toContain("https://github.com/example-taro-yamada/onboard-flow");

    for (const png of [...(resumeDoc?.renderedPngs ?? []), ...(cvDoc?.renderedPngs ?? [])]) {
      const info = await stat(png);
      expect(info.size).toBeGreaterThan(1000);
    }
  });

  it("builds and verifies experienced example cleanly (1-page resume, 2-3 page CV)", async () => {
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
    expect(resumeDoc?.pageCount).toBe(1);
    expect(cvDoc?.pageCount).toBeGreaterThanOrEqual(2);
    expect(cvDoc?.pageCount).toBeLessThanOrEqual(3);
    expect(cvDoc?.warnings).toHaveLength(0);
  });

  it("keeps PDF resume strictly 1 page both without salary block and with dense career history", async () => {
    const workDir = await makeTempDir();
    const rawText = await readFile(
      path.join(projectRoot, "data/profile.experienced.example.yaml"),
      "utf8",
    );
    const data = parseYaml(rawText) as Record<string, unknown>;
    const resumeObj = { ...(data["resume"] as Record<string, unknown>) };

    // Case 1: salary omitted (direct application)
    delete resumeObj["salary"];
    const noSalaryYamlPath = path.join(workDir, "no-salary.yaml");
    await writeFile(noSalaryYamlPath, stringifyYaml({ ...data, resume: resumeObj }), "utf8");

    const noSalaryOut = path.join(workDir, "out-no-salary");
    await buildDocuments({
      inputPath: noSalaryYamlPath,
      outputDir: noSalaryOut,
      bump: false,
      note: "年収欄なし検証",
      projectRoot,
    });
    const noSalaryVerify = await verifyOutputs({
      outputDir: noSalaryOut,
      projectRoot,
      version: "v0.01",
      allowExample: true,
    });
    expect(noSalaryVerify.ok).toBe(true);
    expect(noSalaryVerify.documents.find((d) => d.kind === "resume")?.pageCount).toBe(1);

    // Case 2: dense history with salary included (3 edu + 5 work + 5 certs)
    const denseResumeObj = {
      ...(data["resume"] as Record<string, unknown>),
      education: [
        {
          startYear: 2010,
          startMonth: 4,
          endYear: 2013,
          endMonth: 3,
          school: "第一高等学校 普通科",
          status: "卒業",
        },
        {
          startYear: 2013,
          startMonth: 4,
          endYear: 2017,
          endMonth: 3,
          school: "工業大学 情報工学部 情報システム学科",
          status: "卒業",
        },
        {
          startYear: 2017,
          startMonth: 4,
          endYear: 2019,
          endMonth: 3,
          school: "工業大学大学院 情報工学研究科 修士課程",
          status: "修了",
        },
      ],
      workHistory: [
        {
          startYear: 2019,
          startMonth: 4,
          endYear: 2020,
          endMonth: 9,
          company: "株式会社A 開発部（正社員）",
          status: "離職",
        },
        {
          startYear: 2020,
          startMonth: 10,
          endYear: 2022,
          endMonth: 3,
          company: "株式会社B プラットフォーム部（正社員）",
          status: "離職",
        },
        {
          startYear: 2022,
          startMonth: 4,
          endYear: 2023,
          endMonth: 9,
          company: "株式会社C SaaS事業部（正社員）",
          status: "異動",
        },
        {
          startYear: 2023,
          startMonth: 10,
          endYear: 2025,
          endMonth: 3,
          company: "株式会社C 基盤技術部（正社員）",
          status: "離職",
        },
        {
          startYear: 2025,
          startMonth: 4,
          company: "株式会社D プロダクト開発部（正社員）",
          status: "現職",
        },
      ],
      certifications: [
        { year: 2016, month: 6, name: "基本情報技術者試験 合格" },
        { year: 2017, month: 11, name: "応用情報技術者試験 合格" },
        { year: 2020, month: 8, name: "AWS Certified Solutions Architect - Associate 取得" },
        { year: 2022, month: 10, name: "データベーススペシャリスト試験 合格" },
        { year: 2024, month: 5, name: "Google Cloud Professional Cloud Architect 取得" },
      ],
    };
    const denseYamlPath = path.join(workDir, "dense.yaml");
    await writeFile(denseYamlPath, stringifyYaml({ ...data, resume: denseResumeObj }), "utf8");

    const denseOut = path.join(workDir, "out-dense");
    await buildDocuments({
      inputPath: denseYamlPath,
      outputDir: denseOut,
      bump: false,
      note: "多行数プロフィール検証",
      projectRoot,
    });
    const denseVerify = await verifyOutputs({
      outputDir: denseOut,
      projectRoot,
      version: "v0.01",
      allowExample: true,
    });
    expect(denseVerify.ok).toBe(true);
    expect(denseVerify.documents.find((d) => d.kind === "resume")?.pageCount).toBe(1);
  });
});
