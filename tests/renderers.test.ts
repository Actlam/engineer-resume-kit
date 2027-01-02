import { layoutDocument } from "docx/layout";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildCvDocxDocument, renderCvDocx } from "../src/render-cv-docx.js";
import { renderCvHtml } from "../src/render-cv-html.js";
import { buildResumeDocxDocument, renderResumeDocx } from "../src/render-resume-docx.js";
import { renderResumeHtml } from "../src/render-resume-html.js";
import { loadProfileFromFile, type Profile } from "../src/schema.js";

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

    // Verify Word page layout metrics with Yu Gothic / Arial
    const resumeLayout = layoutDocument(
      buildResumeDocxDocument({ profile, version: "v0.01", photo: null }),
    );
    expect(resumeLayout.stoppedAt).toBeUndefined();
    expect(resumeLayout.pages).toHaveLength(1);

    const cvLayout = layoutDocument(buildCvDocxDocument({ profile, version: "v0.01" }));
    expect(cvLayout.stoppedAt).toBeUndefined();
    expect(cvLayout.pages.length).toBeGreaterThanOrEqual(2);
    expect(cvLayout.pages.length).toBeLessThanOrEqual(3);

    const expProfile = await loadProfileFromFile(
      path.join(projectRoot, "data/profile.experienced.example.yaml"),
    );
    const expCvLayout = layoutDocument(
      buildCvDocxDocument({ profile: expProfile, version: "v0.01" }),
    );
    expect(expCvLayout.stoppedAt).toBeUndefined();
    expect(expCvLayout.pages.length).toBeGreaterThanOrEqual(2);
    expect(expCvLayout.pages.length).toBeLessThanOrEqual(3);
  });

  it("hides salary block when resume.salary is omitted and keeps dense histories on 1 page in Word", async () => {
    const base = await loadProfileFromFile(
      path.join(projectRoot, "data/profile.experienced.example.yaml"),
    );

    const directApplyProfile: Profile = {
      ...base,
      resume: {
        ...base.resume,
        salary: undefined,
      },
    };

    const htmlNoSalary = renderResumeHtml({
      profile: directApplyProfile,
      version: "v0.01",
      photo: null,
    });
    expect(htmlNoSalary).not.toContain("現職（退職時）の給与");
    expect(htmlNoSalary).not.toContain("月収のうちの各種手当");

    const layoutNoSalary = layoutDocument(
      buildResumeDocxDocument({ profile: directApplyProfile, version: "v0.01", photo: null }),
    );
    expect(layoutNoSalary.stoppedAt).toBeUndefined();
    expect(layoutNoSalary.pages).toHaveLength(1);

    // Extensive career history (3 educations + 5 work entries + 5 certifications + salary block)
    const denseProfile: Profile = {
      ...base,
      resume: {
        ...base.resume,
        education: [
          {
            startYear: 2010,
            startMonth: 4,
            endYear: 2013,
            endMonth: 3,
            school: "サンプル県立第一高等学校 普通科",
            status: "卒業",
          },
          {
            startYear: 2013,
            startMonth: 4,
            endYear: 2017,
            endMonth: 3,
            school: "サンプル工業大学 情報工学部 情報システム学科",
            status: "卒業",
          },
          {
            startYear: 2017,
            startMonth: 4,
            endYear: 2019,
            endMonth: 3,
            school: "サンプル工業大学大学院 情報工学研究科 修士課程",
            status: "修了",
          },
        ],
        workHistory: [
          {
            startYear: 2019,
            startMonth: 4,
            endYear: 2020,
            endMonth: 9,
            company: "株式会社第一システムズ 開発本部（正社員）",
            status: "離職",
          },
          {
            startYear: 2020,
            startMonth: 10,
            endYear: 2022,
            endMonth: 3,
            company: "株式会社第二クラウド プラットフォーム部（正社員）",
            status: "離職",
          },
          {
            startYear: 2022,
            startMonth: 4,
            endYear: 2023,
            endMonth: 9,
            company: "株式会社第三テック SaaS事業部（正社員）",
            status: "異動",
          },
          {
            startYear: 2023,
            startMonth: 10,
            endYear: 2025,
            endMonth: 3,
            company: "株式会社第三テック 基盤技術部（正社員）",
            status: "離職",
          },
          {
            startYear: 2025,
            startMonth: 4,
            company: "株式会社第四デジタル プロダクト開発部（正社員）",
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
      },
    };

    const denseHtml = renderResumeHtml({ profile: denseProfile, version: "v0.01", photo: null });
    expect(denseHtml).toContain("density-ultra-compact");

    const denseLayout = layoutDocument(
      buildResumeDocxDocument({ profile: denseProfile, version: "v0.01", photo: null }),
    );
    expect(denseLayout.stoppedAt).toBeUndefined();
    expect(denseLayout.pages).toHaveLength(1);
  });
});
