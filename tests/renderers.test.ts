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
  it("renders 1-page business transfer resume and monochrome CV HTML", async () => {
    const profile = await loadProfileFromFile(
      path.join(projectRoot, "data/profile.career-change.example.yaml"),
    );

    const resumeHtmlNoPhoto = renderResumeHtml({ profile, version: "v0.01", photo: null });
    expect(resumeHtmlNoPhoto).toContain("<title>履歴書_山田太郎_v0.01</title>");
    expect(resumeHtmlNoPhoto).toContain("満 28 歳");
    expect(resumeHtmlNoPhoto).toContain("写真貼付欄");
    expect(resumeHtmlNoPhoto).toContain("希望勤務地");
    expect(resumeHtmlNoPhoto).toContain("現職（退職時）の給与");
    expect(resumeHtmlNoPhoto).toContain("取得年月");
    expect(resumeHtmlNoPhoto).toContain("備考欄");
    expect(resumeHtmlNoPhoto).not.toContain("page-break");

    const resumeHtmlWithPhoto = renderResumeHtml({
      profile,
      version: "v0.01",
      photo: {
        buffer: TINY_PNG,
        extension: "png",
        dataUri: `data:image/png;base64,${TINY_PNG.toString("base64")}`,
      },
    });
    expect(resumeHtmlWithPhoto).toContain('class="photo-img"');
    expect(resumeHtmlWithPhoto).not.toContain("写真貼付欄");

    const cvHtml = renderCvHtml({ profile, version: "v0.01" });
    expect(cvHtml).toContain("<title>職務経歴書_山田太郎_v0.01</title>");
    expect(cvHtml).toContain("職　務　経　歴　書");
    expect(cvHtml).toContain("■職務概要");
    expect(cvHtml).toContain("■職務経歴　概略");
    expect(cvHtml).toContain("■スキルレベル・経験年数");
    expect(cvHtml).toContain("■得意分野・経験");
    expect(cvHtml).toContain("■自己PR");
    expect(cvHtml).toContain("■技術記事・アウトプット");
    // Career-change mode places personal projects BEFORE work experiences
    const projectsIdx = cvHtml.indexOf("■個人開発・業務改善実績");
    const expIdx = cvHtml.indexOf("■職務経歴</h2>");
    expect(projectsIdx).toBeGreaterThan(-1);
    expect(expIdx).toBeGreaterThan(projectsIdx);
    // Pure monochrome styling (no navy blue accent bands)
    expect(cvHtml).not.toContain("#1e3a5f");
    expect(cvHtml).toContain("#e4e4e4");
    expect(cvHtml).toContain("#e6e6e6");
    // Clickable personal links in page-1 header + project GitHub & Demo links
    expect(cvHtml).toContain('href="https://github.com/example-taro-yamada"');
    expect(cvHtml).toContain('href="https://zenn.dev/example_taro"');
    expect(cvHtml).toContain('href="https://github.com/example-taro-yamada/onboard-flow"');
    expect(cvHtml).toContain('href="https://onboard-flow.example.com"');
    // Narrow role column strictly left-aligned
    expect(cvHtml).toMatch(/\.col-role\s*\{[^}]*text-align:\s*left;/);
  });

  it("renders experienced CV HTML with ■開発経歴・部門運営 and ■登壇・技術記事", async () => {
    const profile = await loadProfileFromFile(
      path.join(projectRoot, "data/profile.experienced.example.yaml"),
    );
    const cvHtml = renderCvHtml({ profile, version: "v0.01" });
    expect(cvHtml).toContain("<title>職務経歴書_佐藤花子_v0.01</title>");
    expect(cvHtml).toContain("■開発経歴・部門運営");
    expect(cvHtml).toContain("■登壇・技術記事");
    expect(cvHtml).toContain("株式会社架空テック");
    expect(cvHtml).toContain("株式会社サンプルシステムズ");
    expect(cvHtml).toContain('href="https://github.com/example-hanako-sato"');
    expect(cvHtml).toContain('href="https://blog.example.com/hanako-sato"');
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
      expect(buf[0]).toBe(0x50);
      expect(buf[1]).toBe(0x4b);
      expect(buf[2]).toBe(0x03);
      expect(buf[3]).toBe(0x04);
    }
  });
});
