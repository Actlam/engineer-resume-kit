import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  bumpMinorVersion,
  compareVersions,
  parseHistoryTable,
  resolveNextVersion,
  updateOutputReadme,
} from "../src/versioning.js";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "resume-kit-ver-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) await rm(dir, { recursive: true, force: true });
  }
});

describe("versioning & output/README.md management", () => {
  it("bumps and compares version strings properly", () => {
    expect(bumpMinorVersion(null)).toBe("v0.01");
    expect(bumpMinorVersion("v0.01")).toBe("v0.02");
    expect(bumpMinorVersion("v0.09")).toBe("v0.10");
    expect(bumpMinorVersion("v0.99")).toBe("v0.100");
    expect(compareVersions("v0.02", "v0.10")).toBeLessThan(0);
    expect(compareVersions("v1.00", "v0.99")).toBeGreaterThan(0);
  });

  it("writes newest-first table and updates same version in-place", async () => {
    const dir = await makeTempDir();

    expect(await resolveNextVersion({ outputDir: dir })).toBe("v0.01");

    await updateOutputReadme(dir, {
      version: "v0.01",
      date: "2026-04-01",
      note: "初版作成",
      resumePdf: "履歴書_山田太郎_v0.01.pdf",
      resumeDocx: "履歴書_山田太郎_v0.01.docx",
      cvPdf: "職務経歴書_山田太郎_v0.01.pdf",
      cvDocx: "職務経歴書_山田太郎_v0.01.docx",
    });

    // Without --bump, stays on v0.01; with --bump, moves to v0.02
    expect(await resolveNextVersion({ outputDir: dir, bump: false })).toBe("v0.01");
    expect(await resolveNextVersion({ outputDir: dir, bump: true })).toBe("v0.02");

    await updateOutputReadme(dir, {
      version: "v0.02",
      date: "2026-04-02",
      note: "個人開発欄を拡充",
      resumePdf: "履歴書_山田太郎_v0.02.pdf",
      resumeDocx: "履歴書_山田太郎_v0.02.docx",
      cvPdf: "職務経歴書_山田太郎_v0.02.pdf",
      cvDocx: "職務経歴書_山田太郎_v0.02.docx",
    });

    // Updating v0.02 again replaces the row instead of duplicating
    await updateOutputReadme(dir, {
      version: "v0.02",
      date: "2026-04-03",
      note: "個人開発欄をさらに推敲",
      resumePdf: "履歴書_山田太郎_v0.02.pdf",
      resumeDocx: "履歴書_山田太郎_v0.02.docx",
      cvPdf: "職務経歴書_山田太郎_v0.02.pdf",
      cvDocx: "職務経歴書_山田太郎_v0.02.docx",
    });

    const content = await readFile(path.join(dir, "README.md"), "utf8");
    expect(content).not.toContain("%25");
    const rows = parseHistoryTable(content);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.version).toBe("v0.02");
    expect(rows[0]?.note).toBe("個人開発欄をさらに推敲");
    expect(rows[1]?.version).toBe("v0.01");
    expect(rows[1]?.resumePdf).toBe("履歴書_山田太郎_v0.01.pdf");
  });
});
