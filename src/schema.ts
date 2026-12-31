import { readFile } from "node:fs/promises";
import { parse as parseYaml } from "yaml";
import { z } from "zod";

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const YEAR_MONTH_RE = /^(\d{4})-(\d{2})$/;

export interface CalendarDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export function parseIsoDate(value: string): CalendarDate | null {
  const match = ISO_DATE_RE.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function parseYearMonth(value: string): { year: number; month: number } | null {
  const match = YEAR_MONTH_RE.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
}

export function toYearMonthNumber(ym: { year: number; month: number }): number {
  return ym.year * 12 + (ym.month - 1);
}

const isoDateSchema = z
  .string()
  .refine((v) => parseIsoDate(v) !== null, {
    message: "有効な日付を YYYY-MM-DD 形式で指定してください（例: 2026-04-01）",
  });

const yearMonthSchema = z
  .string()
  .refine((v) => parseYearMonth(v) !== null, {
    message: "有効な年月を YYYY-MM 形式で指定してください（例: 2025-04）",
  });

const httpUrlSchema = z
  .string()
  .url("有効な URL を指定してください")
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }, "URL は http:// または https:// で始めてください");

const nonEmptyText = z.string().trim().min(1, "空文字は指定できません");
const yearSchema = z.number().int().min(1950).max(2100);
const monthSchema = z.number().int().min(1).max(12);

const periodSchema = z
  .object({
    start: yearMonthSchema,
    end: z.union([yearMonthSchema, z.literal("現在")]).optional(),
  })
  .superRefine((period, ctx) => {
    if (!period.end || period.end === "現在") return;
    const startYm = parseYearMonth(period.start);
    const endYm = parseYearMonth(period.end);
    if (startYm && endYm && toYearMonthNumber(endYm) < toYearMonthNumber(startYm)) {
      ctx.addIssue({
        code: "custom",
        path: ["end"],
        message: `終了年月 (${period.end}) は開始年月 (${period.start}) 以降にしてください`,
      });
    }
  });

const linkSchema = z.object({
  label: nonEmptyText,
  url: httpUrlSchema,
});

const educationPeriodSchema = z
  .object({
    startYear: yearSchema,
    startMonth: monthSchema,
    endYear: yearSchema,
    endMonth: monthSchema,
    school: nonEmptyText,
    status: nonEmptyText.default("卒業"),
  })
  .superRefine((entry, ctx) => {
    const startNum = toYearMonthNumber({ year: entry.startYear, month: entry.startMonth });
    const endNum = toYearMonthNumber({ year: entry.endYear, month: entry.endMonth });
    if (endNum < startNum) {
      ctx.addIssue({
        code: "custom",
        path: ["endYear"],
        message: `学歴の終了年月 (${entry.endYear}年${entry.endMonth}月) は開始年月 (${entry.startYear}年${entry.startMonth}月) 以降にしてください`,
      });
    }
  });

const workPeriodSchema = z
  .object({
    startYear: yearSchema,
    startMonth: monthSchema,
    endYear: yearSchema.optional(),
    endMonth: monthSchema.optional(),
    company: nonEmptyText,
    status: nonEmptyText.optional(),
  })
  .superRefine((entry, ctx) => {
    const hasEndYear = entry.endYear !== undefined;
    const hasEndMonth = entry.endMonth !== undefined;
    if (hasEndYear !== hasEndMonth) {
      ctx.addIssue({
        code: "custom",
        path: ["endYear"],
        message: "職歴の終了年月は endYear と endMonth の両方を指定するか、両方省略（現在）にしてください",
      });
      return;
    }
    if (entry.endYear !== undefined && entry.endMonth !== undefined) {
      const startNum = toYearMonthNumber({ year: entry.startYear, month: entry.startMonth });
      const endNum = toYearMonthNumber({ year: entry.endYear, month: entry.endMonth });
      if (endNum < startNum) {
        ctx.addIssue({
          code: "custom",
          path: ["endYear"],
          message: `職歴の終了年月 (${entry.endYear}年${entry.endMonth}月) は開始年月 (${entry.startYear}年${entry.startMonth}月) 以降にしてください`,
        });
      }
    }
  });

const certificationEntrySchema = z.object({
  year: yearSchema,
  month: monthSchema,
  name: nonEmptyText,
});

const allowanceItemSchema = z.object({
  name: z.string().trim().optional(),
  amount: z.number().nonnegative().optional(),
});

const salarySchema = z.object({
  monthly: z.number().nonnegative().optional(),
  annualBonus: z.number().nonnegative().optional(),
  annualTotal: z.number().nonnegative().optional(),
  overtimeAllowance: z.number().nonnegative().optional(),
  otherAllowances: z.array(allowanceItemSchema).max(3).default([]),
  includedOvertimeHours: z.number().nonnegative().optional(),
});

const desiredLocationSchema = z.object({
  location: nonEmptyText,
  note: nonEmptyText.optional(),
});

const careerOverviewRowSchema = z.object({
  period: nonEmptyText,
  description: nonEmptyText,
});

const skillRowSchema = z.object({
  tech: nonEmptyText,
  years: nonEmptyText,
  level: nonEmptyText,
});

const topicSchema = z.object({
  heading: nonEmptyText,
  body: nonEmptyText,
});

const projectSchema = z.object({
  period: periodSchema,
  title: nonEmptyText,
  overview: nonEmptyText,
  topics: z.array(topicSchema).min(1, "設計・取り組みトピックを1つ以上記載してください"),
  scope: z.array(nonEmptyText).min(1, "担当業務を1つ以上記載してください"),
  techStack: z.array(nonEmptyText).min(1, "環境・言語を1つ以上記載してください"),
  roleAndTeam: nonEmptyText,
  links: z.array(linkSchema).default([]),
});

const engagementSchema = z.object({
  period: periodSchema,
  title: nonEmptyText,
  overview: nonEmptyText,
  topics: z.array(topicSchema).min(1, "取り組み・実績トピックを1つ以上記載してください"),
  scope: z.array(nonEmptyText).min(1, "担当業務を1つ以上記載してください"),
  techStack: z.array(nonEmptyText).min(1, "環境・言語または活用ツールを1つ以上記載してください"),
  roleAndTeam: nonEmptyText,
  links: z.array(linkSchema).default([]),
});

const experienceSchema = z.object({
  company: nonEmptyText,
  period: periodSchema,
  employmentType: nonEmptyText,
  businessDescription: nonEmptyText,
  workOverview: nonEmptyText.optional(),
  engagements: z.array(engagementSchema).min(1, "業務・プロジェクト経歴を1件以上記載してください"),
});

const selfPrItemSchema = z.object({
  title: nonEmptyText,
  body: nonEmptyText,
});

const outputItemSchema = z.object({
  title: nonEmptyText,
  platform: nonEmptyText.optional(),
  date: yearMonthSchema.optional(),
  url: httpUrlSchema,
});

function validateChronologicalOrder<T extends { year: number; month: number }>(
  entries: readonly T[],
  pathPrefix: readonly (string | number)[],
  label: string,
  ctx: z.RefinementCtx,
): void {
  for (let i = 1; i < entries.length; i += 1) {
    const prev = entries[i - 1];
    const curr = entries[i];
    if (!prev || !curr) continue;
    if (toYearMonthNumber(curr) < toYearMonthNumber(prev)) {
      ctx.addIssue({
        code: "custom",
        path: [...pathPrefix, i],
        message: `${label}は時系列（古い順）に並べてください（${prev.year}年${prev.month}月 の後に ${curr.year}年${curr.month}月 が指定されています）`,
      });
    }
  }
}

export const profileSchema = z
  .object({
    meta: z.object({
      mode: z.enum(["career-change", "experienced"]),
      updatedDate: isoDateSchema,
    }),
    personal: z.object({
      fullName: nonEmptyText,
      furigana: nonEmptyText,
      fileNameLabel: nonEmptyText.optional(),
      birthDate: isoDateSchema,
      gender: nonEmptyText.optional(),
      postalCode: z
        .string()
        .trim()
        .regex(/^\d{3}-\d{4}$/, "郵便番号は 123-4567 形式で指定してください"),
      address: nonEmptyText,
      addressFurigana: nonEmptyText,
      nearestStation: nonEmptyText.optional(),
      phone: z
        .string()
        .trim()
        .regex(/^[0-9+\-() ]{9,20}$/, "電話番号は数字とハイフンで指定してください"),
      email: z.string().trim().email("有効なメールアドレスを指定してください"),
      photoPath: nonEmptyText.optional(),
      links: z.array(linkSchema).default([]),
    }),
    resume: z.object({
      desiredLocation: desiredLocationSchema.optional(),
      education: z.array(educationPeriodSchema).min(1, "学歴を1件以上記載してください"),
      workHistory: z.array(workPeriodSchema).default([]),
      salary: salarySchema.optional(),
      certifications: z.array(certificationEntrySchema).default([]),
      remarks: z.string().trim().optional(),
    }),
    cv: z.object({
      summary: nonEmptyText,
      careerOverview: z.array(careerOverviewRowSchema).optional(),
      skillMatrix: z.array(skillRowSchema).min(1, "スキル表を1行以上記載してください"),
      projects: z.array(projectSchema).default([]),
      experiences: z.array(experienceSchema).min(1, "職務経歴を1社以上記載してください"),
      strengths: z.array(nonEmptyText).default([]),
      selfPr: z.array(selfPrItemSchema).min(1, "自己PRを1件以上記載してください"),
      outputs: z.array(outputItemSchema).default([]),
    }),
  })
  .superRefine((profile, ctx) => {
    const birth = parseIsoDate(profile.personal.birthDate);
    const updated = parseIsoDate(profile.meta.updatedDate);
    if (birth && updated) {
      const birthUtc = Date.UTC(birth.year, birth.month - 1, birth.day);
      const updatedUtc = Date.UTC(updated.year, updated.month - 1, updated.day);
      if (birthUtc >= updatedUtc) {
        ctx.addIssue({
          code: "custom",
          path: ["personal", "birthDate"],
          message: "生年月日は作成基準日（meta.updatedDate）より前の日付にしてください",
        });
      }
    }

    validateChronologicalOrder(
      profile.resume.education.map((e) => ({ year: e.startYear, month: e.startMonth })),
      ["resume", "education"],
      "学歴",
      ctx,
    );
    validateChronologicalOrder(
      profile.resume.workHistory.map((w) => ({ year: w.startYear, month: w.startMonth })),
      ["resume", "workHistory"],
      "職歴",
      ctx,
    );
    validateChronologicalOrder(
      profile.resume.certifications,
      ["resume", "certifications"],
      "資格・免許",
      ctx,
    );

    if (profile.meta.mode === "career-change" && profile.cv.projects.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["cv", "projects"],
        message:
          "未経験転職モード（career-change）では、個人開発・業務改善実績を1件以上記載してください",
      });
    }
  });

export type Profile = z.infer<typeof profileSchema>;
export type Period = z.infer<typeof periodSchema>;
export type ProjectEntry = z.infer<typeof projectSchema>;
export type ExperienceEntry = z.infer<typeof experienceSchema>;
export type EngagementEntry = z.infer<typeof engagementSchema>;
export type CareerOverviewRow = z.infer<typeof careerOverviewRowSchema>;

export function parseProfileYaml(yamlText: string): Profile {
  const raw: unknown = parseYaml(yamlText);
  return profileSchema.parse(raw);
}

export async function loadProfileFromFile(filePath: string): Promise<Profile> {
  const content = await readFile(filePath, "utf8");
  return parseProfileYaml(content);
}

export function calculateAge(birthDate: string, referenceDate: string): number {
  const birth = parseIsoDate(birthDate);
  const ref = parseIsoDate(referenceDate);
  if (!birth || !ref) {
    throw new Error(`Invalid date for age calculation: birth=${birthDate}, ref=${referenceDate}`);
  }
  let age = ref.year - birth.year;
  if (ref.month < birth.month || (ref.month === birth.month && ref.day < birth.day)) {
    age -= 1;
  }
  return age;
}

export function formatJapaneseDate(isoDate: string): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }
  return `${parsed.year}年${parsed.month}月${parsed.day}日`;
}

export function formatYearMonth(ym: string): string {
  if (ym === "現在") return "現在";
  const parsed = parseYearMonth(ym);
  if (!parsed) return ym;
  return `${parsed.year}年${parsed.month}月`;
}

export function formatPeriodLines(period: Period): [string, string, string] {
  return [formatYearMonth(period.start), "～", formatYearMonth(period.end ?? "現在")];
}

export function formatPeriodInline(period: Period): string {
  return `${formatYearMonth(period.start)}～${formatYearMonth(period.end ?? "現在")}`;
}

export function resolveCareerOverviewRows(profile: Profile): CareerOverviewRow[] {
  if (profile.cv.careerOverview && profile.cv.careerOverview.length > 0) {
    return profile.cv.careerOverview;
  }
  return profile.cv.experiences.map((exp) => ({
    period: formatPeriodInline(exp.period),
    description: `${exp.company}（${exp.employmentType}）`,
  }));
}

export function resolveFileNameLabel(profile: Profile): string {
  const raw = profile.personal.fileNameLabel ?? profile.personal.fullName.replace(/[\s　]+/g, "");
  return raw.replace(/[\\/:*?"<>|]/g, "");
}
