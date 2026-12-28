import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { renderCvDocx } from "../src/render-cv-docx.js";
import { renderCvHtml } from "../src/render-cv-html.js";
import { renderResumeDocx } from "../src/render-resume-docx.js";
import { renderResumeHtml } from "../src/render-resume-html.js";
import { loadProfileFromFile } from "../src/schema.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// 1x1 transparent PNG
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

describe("HTML and DOCX renderers", () => {
  it("renders career-change resume and CV HTML with expected structure", async () => {
    const profile = await loadProfileFromFile(
      path.join(projectRoot, "data/profile.career-change.example.yaml"),
    );

    const resumeHtmlNoPhoto = renderResumeHtml({ profile, version: "v0.01", photo: null });
    expect(resumeHtmlNoPhoto).toContain("<title>履歴書_山田太郎_v0.01</title>");
    expect(resumeHtmlNoPhoto).toContain("満 28 歳");
    expect(resumeHtmlNoPhoto).toContain("写真を貼る位置");
    expect(resumeHtmlNoPhoto).toContain("学　歴");
    expect(resumeHtmlNoPhoto).toContain("職　歴");
    expect(resumeHtmlNoPhoto).toContain("現在に至る");
    expect(resumeHtmlNoPhoto).toContain("以上");

    const resumeHtmlWithPhoto = renderResumeHtml({
      profile,
      version: "v0.01",
      photo: {
        buffer: TINY_PNG,
        extension: "png",
        dataUri: `data:image/png;base64,${TINY_PNG.toString("base64")}`,
      },
    });
    expect(resumeHtmlWithPhoto).toContain("class=\"photo-img\"");
    expect(resumeHtmlWithPhoto).not.toContain("写真を貼る位置");

    const cvHtml = renderCvHtml({ profile, version: "v0.01" });
    expect(cvHtml).toContain("<title>職務経歴書_山田太郎_v0.01</title>");
    // Career-change mode places personal projects BEFORE work experiences
    const projectsIdx = cvHtml.indexOf("個人開発・ポートフォリオ・業務自動化プロジェクト");
    const expIdx = cvHtml.indexOf("職務経歴（実務経験）");
    expect(projectsIdx).toBeGreaterThan(-1);
    expect(expIdx).toBeGreaterThan(projectsIdx);
    // Clickable GitHub & Demo links
    expect(cvHtml).toContain('href="https://github.com/example-taro-yamada/onboard-flow"');
    expect(cvHtml).toContain('href="https://onboard-flow.example.com"');
    // Narrow columns explicitly left-aligned
    expect(cvHtml).toMatch(/\.col-role\s*\{[^}]*text-align:\s*left;/);
  });

  it("renders experienced CV HTML with experiences prioritized", async () => {
    const profile = await loadProfileFromFile(
      path.join(projectRoot, "data/profile.experienced.example.yaml"),
    );
    const cvHtml = renderCvHtml({ profile, version: "v0.01" });
    expect(cvHtml).toContain("<title>職務経歴書_佐藤花子_v0.01</title>");
    expect(cvHtml).toContain("株式会社架空テック");
    expect(cvHtml).toContain("株式会社サンプルシステムズ");
  });

  it("generates valid DOCX archives for both resume and CV", async () => {
    const profile = await loadProfileFromFile(
      path.join(projectRoot, "data/profile.career-change.example.yaml"),
    );

    const resumeDocx = await renderResumeDocx({ profile, version: "v0.01", photo: null });
    const resumeDocxPhoto = await renderResumeDocx({
      profile,
      version: "v0.01",
      photo: {
        buffer: TINY_PNG,
        extension: "png",
        dataUri: `data:image/png;base64,${TINY_PNG.toString("base64")}`,
      },
    });
    const cvDocx = await renderCvDocx({ profile, version: "v0.01" });

    for (const buf of [resumeDocx, resumeDocxPhoto, cvDocx]) {
      expect(buf.length).toBeGreaterThan(1000);
      // OOXML files are ZIP archives starting with PK\x03\x04
      expect(buf[0]).toBe(0x50);
      expect(buf[1]).toBe(0x4b);
      expect(buf[2]).toBe(0x03);
      expect(buf[3]).toBe(0x04);
    }
  });
});
