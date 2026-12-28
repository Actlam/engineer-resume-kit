import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";
import {
  formatJapaneseDate,
  formatPeriodInline,
  formatPeriodLines,
  formatYearMonth,
  resolveFileNameLabel,
  type ExperienceEntry,
  type Profile,
  type ProjectEntry,
} from "./schema.js";
import { splitParagraphs } from "./html-utils.js";

const FONT_FAMILY = "Yu Gothic";
const PAGE_WIDTH_DXA = 11906;
const PAGE_HEIGHT_DXA = 16838;
const MARGIN_DXA = 720;
const CONTENT_WIDTH_DXA = PAGE_WIDTH_DXA - MARGIN_DXA * 2; // 10466

const ACCENT_HEX = "1E3A5F";
const LINK_HEX = "1D4ED8";
const TEXT_HEX = "1E293B";
const MUTED_HEX = "475569";

const TABLE_BORDER = {
  style: BorderStyle.SINGLE,
  size: 4,
  color: "94A3B8",
};

const LIGHT_BORDER = {
  style: BorderStyle.SINGLE,
  size: 4,
  color: "CBD5E1",
};

const NO_BORDER = {
  style: BorderStyle.NONE,
  size: 0,
  color: "FFFFFF",
};

const CELL_MARGINS = {
  top: 80,
  bottom: 80,
  left: 95,
  right: 95,
};

// 5-column fixed widths summing to 10466 DXA
const COL_PERIOD = 1100;
const COL_MAIN = 4666;
const COL_SCOPE = 1500;
const COL_TECH = 1900;
const COL_ROLE = 1300;

function run(text: string, options?: { bold?: boolean; size?: number; color?: string }): TextRun {
  return new TextRun({
    text,
    font: FONT_FAMILY,
    bold: options?.bold ?? false,
    size: options?.size ?? 17, // 8.5pt
    color: options?.color ?? TEXT_HEX,
  });
}

function linkRun(text: string, url: string, size = 16): ExternalHyperlink {
  return new ExternalHyperlink({
    link: url,
    children: [
      new TextRun({
        text,
        font: FONT_FAMILY,
        size,
        color: LINK_HEX,
        underline: {},
      }),
    ],
  });
}

function sectionHeading(title: string): Paragraph {
  return new Paragraph({
    keepNext: true,
    spacing: { before: 180, after: 100 },
    shading: { type: ShadingType.CLEAR, fill: "F1F5F9" },
    border: {
      left: { style: BorderStyle.SINGLE, size: 24, color: ACCENT_HEX, space: 6 },
    },
    children: [run(` ${title}`, { bold: true, size: 20, color: ACCENT_HEX })],
  });
}

function tableHeaderCell(text: string, widthDxa: number): TableCell {
  return new TableCell({
    width: { size: widthDxa, type: WidthType.DXA },
    shading: { type: ShadingType.CLEAR, fill: "E2E8F0" },
    margins: CELL_MARGINS,
    verticalAlign: VerticalAlign.CENTER,
    borders: { top: TABLE_BORDER, bottom: TABLE_BORDER, left: TABLE_BORDER, right: TABLE_BORDER },
    children: [
      new Paragraph({
        alignment: AlignmentType.LEFT,
        children: [run(text, { bold: true, size: 16, color: "0F172A" })],
      }),
    ],
  });
}

function bodyCell(children: Paragraph[], widthDxa: number): TableCell {
  return new TableCell({
    width: { size: widthDxa, type: WidthType.DXA },
    margins: CELL_MARGINS,
    verticalAlign: VerticalAlign.TOP,
    borders: { top: LIGHT_BORDER, bottom: LIGHT_BORDER, left: LIGHT_BORDER, right: LIGHT_BORDER },
    children,
  });
}

function bulletParagraphs(items: readonly string[], size = 16): Paragraph[] {
  return items.map(
    (item) =>
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { after: 35, line: 265 },
        children: [run(`・${item}`, { size })],
      }),
  );
}

function buildProjectsTable(projects: readonly ProjectEntry[]): Table {
  const rows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      cantSplit: true,
      children: [
        tableHeaderCell("期間", COL_PERIOD),
        tableHeaderCell("プロダクト・取り組み概要", COL_MAIN),
        tableHeaderCell("担当範囲", COL_SCOPE),
        tableHeaderCell("環境・技術", COL_TECH),
        tableHeaderCell("役割・体制", COL_ROLE),
      ],
    }),
  ];

  for (const project of projects) {
    const [startLine, endLine] = formatPeriodLines(project.period);
    const mainParagraphs: Paragraph[] = [
      new Paragraph({
        spacing: { after: 50 },
        children: [run(project.title, { bold: true, size: 18, color: "0F172A" })],
      }),
      new Paragraph({
        spacing: { after: 60, line: 270 },
        children: [run(project.summary, { size: 16 })],
      }),
      new Paragraph({
        spacing: { before: 40, after: 25 },
        children: [run("【設計・技術選定の判断】", { bold: true, size: 15, color: ACCENT_HEX })],
      }),
      ...bulletParagraphs(project.decisions, 16),
    ];

    if (project.qualityAndResults.length > 0) {
      mainParagraphs.push(
        new Paragraph({
          spacing: { before: 50, after: 25 },
          children: [run("【品質担保・成果】", { bold: true, size: 15, color: ACCENT_HEX })],
        }),
        ...bulletParagraphs(project.qualityAndResults, 16),
      );
    }

    if (project.links.length > 0) {
      for (const link of project.links) {
        mainParagraphs.push(
          new Paragraph({
            spacing: { before: 40, after: 20 },
            children: [
              run(`${link.label}：`, { bold: true, size: 15, color: "334155" }),
              linkRun(link.url, link.url, 15),
            ],
          }),
        );
      }
    }

    const roleParagraphs = project.roleAndTeam
      .trim()
      .split(/\n/)
      .map(
        (line) =>
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { after: 30, line: 265 },
            children: [run(line.trim(), { size: 16 })],
          }),
      );

    rows.push(
      new TableRow({
        cantSplit: true,
        children: [
          bodyCell(
            [
              new Paragraph({ alignment: AlignmentType.LEFT, children: [run(startLine, { size: 16, color: "334155" })] }),
              new Paragraph({ alignment: AlignmentType.LEFT, children: [run(endLine, { size: 16, color: "334155" })] }),
            ],
            COL_PERIOD,
          ),
          bodyCell(mainParagraphs, COL_MAIN),
          bodyCell(bulletParagraphs(project.scope, 16), COL_SCOPE),
          bodyCell(bulletParagraphs(project.techStack, 16), COL_TECH),
          bodyCell(roleParagraphs, COL_ROLE),
        ],
      }),
    );
  }

  return new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows,
  });
}

function buildExperienceBlocks(
  experiences: readonly ExperienceEntry[],
  isCareerChange: boolean,
): (Paragraph | Table)[] {
  const mainHeader = isCareerChange ? "業務内容・課題と成果" : "プロジェクト概要・課題と成果";
  const scopeHeader = isCareerChange ? "担当範囲" : "担当工程";
  const techHeader = isCareerChange ? "活用ツール・環境" : "環境・技術";

  const elements: (Paragraph | Table)[] = [];

  for (const exp of experiences) {
    const metaParts = [`雇用形態：${exp.employmentType}`];
    if (exp.capital) metaParts.push(`資本金：${exp.capital}`);
    if (exp.employees) metaParts.push(`従業員数：${exp.employees}`);

    elements.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 120, after: 40 },
        shading: { type: ShadingType.CLEAR, fill: "F8FAFC" },
        border: {
          top: TABLE_BORDER,
          left: TABLE_BORDER,
          right: TABLE_BORDER,
          bottom: LIGHT_BORDER,
        },
        children: [
          run(` ${exp.company}`, { bold: true, size: 19, color: "0F172A" }),
          run(`　（${formatPeriodInline(exp.period)}）`, { size: 16, color: "334155" }),
        ],
      }),
      new Paragraph({
        keepNext: true,
        spacing: { after: 60 },
        children: [
          run(`事業内容：${exp.businessDescription} ／ ${metaParts.join(" ／ ")}`, {
            size: 15,
            color: MUTED_HEX,
          }),
        ],
      }),
    );

    const rows: TableRow[] = [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [
          tableHeaderCell("期間", COL_PERIOD),
          tableHeaderCell(mainHeader, COL_MAIN),
          tableHeaderCell(scopeHeader, COL_SCOPE),
          tableHeaderCell(techHeader, COL_TECH),
          tableHeaderCell("役割・体制", COL_ROLE),
        ],
      }),
    ];

    for (const eng of exp.engagements) {
      const [startLine, endLine] = formatPeriodLines(eng.period);
      const mainParagraphs: Paragraph[] = [
        new Paragraph({
          spacing: { after: 50 },
          children: [run(eng.title, { bold: true, size: 18, color: "0F172A" })],
        }),
        new Paragraph({
          spacing: { after: 20 },
          children: [run("【課題】", { bold: true, size: 15, color: ACCENT_HEX })],
        }),
        new Paragraph({
          spacing: { after: 55, line: 270 },
          children: [run(eng.challenge, { size: 16 })],
        }),
        new Paragraph({
          spacing: { after: 20 },
          children: [run("【取り組み・工夫】", { bold: true, size: 15, color: ACCENT_HEX })],
        }),
        ...bulletParagraphs(eng.actions, 16),
      ];

      if (eng.results.length > 0) {
        mainParagraphs.push(
          new Paragraph({
            spacing: { before: 45, after: 20 },
            children: [run("【成果】", { bold: true, size: 15, color: ACCENT_HEX })],
          }),
          ...bulletParagraphs(eng.results, 16),
        );
      }

      const roleParagraphs = eng.roleAndTeam
        .trim()
        .split(/\n/)
        .map(
          (line) =>
            new Paragraph({
              alignment: AlignmentType.LEFT,
              spacing: { after: 30, line: 265 },
              children: [run(line.trim(), { size: 16 })],
            }),
        );

      rows.push(
        new TableRow({
          cantSplit: true,
          children: [
            bodyCell(
              [
                new Paragraph({ alignment: AlignmentType.LEFT, children: [run(startLine, { size: 16, color: "334155" })] }),
                new Paragraph({ alignment: AlignmentType.LEFT, children: [run(endLine, { size: 16, color: "334155" })] }),
              ],
              COL_PERIOD,
            ),
            bodyCell(mainParagraphs, COL_MAIN),
            bodyCell(bulletParagraphs(eng.scope, 16), COL_SCOPE),
            bodyCell(bulletParagraphs(eng.techStack, 16), COL_TECH),
            bodyCell(roleParagraphs, COL_ROLE),
          ],
        }),
      );
    }

    elements.push(
      new Table({
        width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        rows,
      }),
    );
  }

  return elements;
}

export interface CvDocxOptions {
  readonly profile: Profile;
  readonly version: string;
}

export async function renderCvDocx({ profile, version }: CvDocxOptions): Promise<Buffer> {
  const { meta, personal, cv } = profile;
  const isCareerChange = meta.mode === "career-change";
  const updatedFormatted = formatJapaneseDate(meta.updatedDate);
  const docTitle = `職務経歴書_${resolveFileNameLabel(profile)}_${version}`;

  const headerTable = new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 6800, type: WidthType.DXA },
            borders: {
              top: NO_BORDER,
              left: NO_BORDER,
              right: NO_BORDER,
              bottom: { style: BorderStyle.SINGLE, size: 12, color: ACCENT_HEX },
            },
            children: [
              new Paragraph({
                children: [run("職務経歴書", { bold: true, size: 30, color: "0F172A" })],
              }),
              ...(cv.headline
                ? [
                    new Paragraph({
                      spacing: { before: 40, after: 40 },
                      children: [run(cv.headline, { size: 16, color: MUTED_HEX })],
                    }),
                  ]
                : []),
            ],
          }),
          new TableCell({
            width: { size: CONTENT_WIDTH_DXA - 6800, type: WidthType.DXA },
            verticalAlign: VerticalAlign.BOTTOM,
            borders: {
              top: NO_BORDER,
              left: NO_BORDER,
              right: NO_BORDER,
              bottom: { style: BorderStyle.SINGLE, size: 12, color: ACCENT_HEX },
            },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [run(`${updatedFormatted}現在`, { size: 16, color: "334155" })],
              }),
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { after: 40 },
                children: [run(personal.fullName, { bold: true, size: 20, color: "0F172A" })],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const children: (Paragraph | Table)[] = [headerTable];

  if (personal.links.length > 0) {
    const linkElements: (TextRun | ExternalHyperlink)[] = [];
    personal.links.forEach((link, idx) => {
      if (idx > 0) linkElements.push(run("　／　", { size: 15, color: MUTED_HEX }));
      linkElements.push(run(`${link.label}：`, { bold: true, size: 15, color: "334155" }));
      linkElements.push(linkRun(link.url, link.url, 15));
    });
    children.push(
      new Paragraph({
        spacing: { before: 80, after: 80 },
        children: linkElements,
      }),
    );
  }

  // Summary
  children.push(sectionHeading("職務要約"));
  for (const para of splitParagraphs(cv.summary)) {
    children.push(
      new Paragraph({
        spacing: { after: 80, line: 290 },
        alignment: AlignmentType.LEFT,
        children: [run(para, { size: 17 })],
      }),
    );
  }

  // Skill Matrix
  children.push(sectionHeading("技術スキル・開発環境"));
  const skCat = 1750;
  const skItems = 3250;
  const skDur = 1450;
  const skProf = CONTENT_WIDTH_DXA - skCat - skItems - skDur;

  children.push(
    new Table({
      width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          tableHeader: true,
          cantSplit: true,
          children: [
            tableHeaderCell("カテゴリ", skCat),
            tableHeaderCell("技術・ツール", skItems),
            tableHeaderCell("学習・実務期間", skDur),
            tableHeaderCell("できること・活用レベル", skProf),
          ],
        }),
        ...cv.skillMatrix.map(
          (skill) =>
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: skCat, type: WidthType.DXA },
                  shading: { type: ShadingType.CLEAR, fill: "F8FAFC" },
                  margins: CELL_MARGINS,
                  borders: { top: LIGHT_BORDER, bottom: LIGHT_BORDER, left: LIGHT_BORDER, right: LIGHT_BORDER },
                  children: [new Paragraph({ children: [run(skill.category, { bold: true, size: 16, color: ACCENT_HEX })] })],
                }),
                bodyCell([new Paragraph({ children: [run(skill.items, { size: 16 })] })], skItems),
                bodyCell([new Paragraph({ children: [run(skill.duration, { size: 16 })] })], skDur),
                bodyCell([new Paragraph({ children: [run(skill.proficiency, { size: 16 })] })], skProf),
              ],
            }),
        ),
      ],
    }),
  );

  // Middle sections (Projects + Experiences ordered by mode)
  const projectElements: (Paragraph | Table)[] =
    cv.projects.length > 0
      ? [
          sectionHeading(
            isCareerChange
              ? "個人開発・ポートフォリオ・業務自動化プロジェクト"
              : "個人開発・OSS・技術検証",
          ),
          buildProjectsTable(cv.projects),
        ]
      : [];

  const experienceElements: (Paragraph | Table)[] = [
    sectionHeading(isCareerChange ? "職務経歴（実務経験）" : "職務経歴"),
    ...buildExperienceBlocks(cv.experiences, isCareerChange),
  ];

  if (isCareerChange) {
    children.push(...projectElements, ...experienceElements);
  } else {
    children.push(...experienceElements, ...projectElements);
  }

  // Self PR
  children.push(sectionHeading("自己PR"));
  for (const item of cv.selfPr) {
    children.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 80, after: 40 },
        children: [run(`■ ${item.title}`, { bold: true, size: 18, color: "0F172A" })],
      }),
    );
    for (const para of splitParagraphs(item.body)) {
      children.push(
        new Paragraph({
          spacing: { after: 70, line: 290 },
          alignment: AlignmentType.LEFT,
          children: [run(para, { size: 17 })],
        }),
      );
    }
  }

  // Outputs
  if (cv.outputs.length > 0) {
    children.push(sectionHeading("技術アウトプット・学習継続"));
    for (const out of cv.outputs) {
      const metaTag = [out.platform, out.date ? formatYearMonth(out.date) : null]
        .filter(Boolean)
        .join(" / ");
      children.push(
        new Paragraph({
          spacing: { after: out.note ? 20 : 60 },
          children: [
            run("・", { size: 17 }),
            linkRun(out.title, out.url, 17),
            run(`（${metaTag}）`, { size: 15, color: MUTED_HEX }),
          ],
        }),
      );
      if (out.note) {
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            indent: { left: 220 },
            children: [run(out.note, { size: 15, color: MUTED_HEX })],
          }),
        );
      }
    }
  }

  children.push(
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 160 },
      children: [run("以上", { size: 17, color: "334155" })],
    }),
  );

  const doc = new Document({
    title: docTitle,
    creator: personal.fullName,
    sections: [
      {
        properties: {
          page: {
            size: { width: PAGE_WIDTH_DXA, height: PAGE_HEIGHT_DXA },
            margin: {
              top: MARGIN_DXA,
              bottom: MARGIN_DXA,
              left: MARGIN_DXA,
              right: MARGIN_DXA,
            },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}
