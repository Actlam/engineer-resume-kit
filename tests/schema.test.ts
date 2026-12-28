import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  calculateAge,
  formatJapaneseDate,
  formatPeriodInline,
  loadProfileFromFile,
  parseProfileYaml,
} from "../src/schema.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

describe("schema & example profiles", () => {
  it("loads career-change example YAML without errors", async () => {
    const profile = await loadProfileFromFile(
      path.join(projectRoot, "data/profile.career-change.example.yaml"),
    );
    expect(profile.meta.mode).toBe("career-change");
    expect(profile.personal.fullName).toBe("山田 太郎");
    expect(profile.cv.projects.length).toBeGreaterThanOrEqual(1);
    expect(profile.cv.skillMatrix.length).toBeGreaterThanOrEqual(4);
  });

  it("loads experienced example YAML without errors", async () => {
    const profile = await loadProfileFromFile(
      path.join(projectRoot, "data/profile.experienced.example.yaml"),
    );
    expect(profile.meta.mode).toBe("experienced");
    expect(profile.personal.fullName).toBe("佐藤 花子");
    expect(profile.cv.experiences.length).toBeGreaterThanOrEqual(2);
  });

  it("calculates full age accurately around birthdays", () => {
    expect(calculateAge("1997-08-15", "2026-08-14")).toBe(28);
    expect(calculateAge("1997-08-15", "2026-08-15")).toBe(29);
    expect(calculateAge("1997-08-15", "2026-04-01")).toBe(28);
    expect(calculateAge("1996-02-29", "2026-02-28")).toBe(29);
    expect(calculateAge("1996-02-29", "2026-03-01")).toBe(30);
  });

  it("formats Japanese dates and periods", () => {
    expect(formatJapaneseDate("2026-04-01")).toBe("2026年4月1日");
    expect(formatPeriodInline({ start: "2025-07", end: "現在" })).toBe("2025年07月〜現在");
    expect(formatPeriodInline({ start: "2024-01", end: "2025-03" })).toBe("2024年01月〜2025年03月");
  });

  it("rejects reversed chronology in workHistory and invalid period end", () => {
    const badYaml = `
meta:
  mode: experienced
  updatedDate: "2026-04-01"
personal:
  fullName: "テスト 一郎"
  furigana: "てすと いちろう"
  birthDate: "1995-01-01"
  postalCode: "100-0001"
  address: "東京都千代田区1-1-1"
  addressFurigana: "とうきょうとちよだく"
  phone: "090-1111-2222"
  email: "test@example.org"
resume:
  education:
    - year: 2018
      month: 3
      description: "テスト大学 卒業"
  workHistory:
    - year: 2022
      month: 4
      description: "B社 入社"
    - year: 2020
      month: 4
      description: "A社 入社"
  motivation: "志望動機です。"
  preferences: "貴社規定に従います。"
cv:
  summary: "要約です。"
  skillMatrix:
    - category: "言語"
      items: "TypeScript"
      duration: "3年"
      proficiency: "実務開発可能"
  experiences:
    - company: "テスト社"
      period:
        start: "2025-05"
        end: "2024-01"
      employmentType: "正社員"
      businessDescription: "SaaS開発"
      engagements:
        - period:
            start: "2025-05"
            end: "現在"
          title: "開発"
          challenge: "課題"
          actions: ["行動"]
          scope: ["実装"]
          techStack: ["TypeScript"]
          roleAndTeam: "メンバー"
  selfPr:
    - title: "強み"
      body: "本文"
`;
    expect(() => parseProfileYaml(badYaml)).toThrowError(/時系列|終了年月/);
  });

  it("rejects non-http URLs and missing projects in career-change mode", () => {
    const badYaml = `
meta:
  mode: career-change
  updatedDate: "2026-04-01"
personal:
  fullName: "テスト 二郎"
  furigana: "てすと じろう"
  birthDate: "1998-02-02"
  postalCode: "100-0001"
  address: "東京都千代田区1-1-1"
  addressFurigana: "とうきょうとちよだく"
  phone: "090-1111-2222"
  email: "test@example.org"
  links:
    - label: "Bad"
      url: "javascript:alert(1)"
resume:
  education:
    - year: 2020
      month: 3
      description: "テスト大学 卒業"
  motivation: "志望動機"
  preferences: "貴社規定に従います。"
cv:
  summary: "要約"
  skillMatrix:
    - category: "言語"
      items: "TypeScript"
      duration: "1年"
      proficiency: "個人開発"
  projects: []
  experiences:
    - company: "テスト社"
      period:
        start: "2020-04"
        end: "現在"
      employmentType: "正社員"
      businessDescription: "法人営業"
      engagements:
        - period:
            start: "2020-04"
            end: "現在"
          title: "営業"
          challenge: "課題"
          actions: ["行動"]
          scope: ["提案"]
          techStack: ["Excel"]
          roleAndTeam: "担当"
  selfPr:
    - title: "強み"
      body: "本文"
`;
    expect(() => parseProfileYaml(badYaml)).toThrowError(/http:\/\/|未経験転職モード/);
  });
});
