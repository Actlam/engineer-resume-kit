import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

describe("bundled example PDFs, PNG previews, and README links", () => {
  const expectedPdfs = [
    "docs/examples/pdf/career-change-resume.pdf",
    "docs/examples/pdf/career-change-cv.pdf",
    "docs/examples/pdf/experienced-cv.pdf",
  ];

  const expectedImages = [
    "docs/examples/images/career-change-resume-p1.png",
    "docs/examples/images/career-change-resume-p2.png",
    "docs/examples/images/career-change-cv-p1.png",
    "docs/examples/images/career-change-cv-p2.png",
    "docs/examples/images/career-change-cv-p3.png",
    "docs/examples/images/experienced-cv-p1.png",
    "docs/examples/images/experienced-cv-p2.png",
    "docs/examples/images/experienced-cv-p3.png",
  ];

  it("bundles valid PDF files in docs/examples/pdf", async () => {
    for (const relPath of expectedPdfs) {
      const absPath = path.join(projectRoot, relPath);
      const buf = await readFile(absPath);
      expect(buf.length).toBeGreaterThan(5000);
      expect(buf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    }
  });

  it("bundles valid PNG preview images in docs/examples/images", async () => {
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const relPath of expectedImages) {
      const absPath = path.join(projectRoot, relPath);
      const buf = await readFile(absPath);
      expect(buf.length).toBeGreaterThan(5000);
      expect(buf.subarray(0, 8).equals(pngMagic)).toBe(true);
    }
  });

  it("ensures all docs/examples/ links in README.md resolve to existing files", async () => {
    const readme = await readFile(path.join(projectRoot, "README.md"), "utf8");
    const matches = [...readme.matchAll(/\(\.\/(docs\/examples\/[^)]+)\)/g)];
    expect(matches.length).toBeGreaterThanOrEqual(expectedPdfs.length + expectedImages.length);

    for (const match of matches) {
      const relPath = match[1];
      expect(relPath).toBeTruthy();
      const info = await stat(path.join(projectRoot, relPath!));
      expect(info.isFile()).toBe(true);
    }
  });
});
