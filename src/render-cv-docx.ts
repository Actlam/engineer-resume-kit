import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  UnderlineType,
  VerticalAlign,
  WidthType,
} from "docx";
import {
  formatJapaneseDate,
  formatPeriodInline,
  formatPeriodLines,
  resolveCareerOverviewRows,
  resolveFileNameLabel,
  type ExperienceEntry,
  type Profile,
  type ProjectEntry,
} from "./schema.js";
import { splitParagraphs } from "./html-utils.js";

const DOCX_FONTS = {
  ascii: "Arial",
  hAnsi: "Arial",
  eastAsia: "Yu Gothic",
  cs: "Arial",
} as const;
const PAGE_WIDTH_DXA = 11906;
const PAGE_HEIGHT_DXA = 16838;
const MARGIN_TB_DXA = 1020; // 18.0mm
const MARGIN_LR_DXA = 992; // 17.5mm
const CONTENT_WIDTH_DXA = 9921; // 175.0mm

const LINK_HEX = "1F4E79";

const SOLID_BLACK = {
  style: BorderStyle.SINGLE,
  size: 4, // 0.5pt
  color: "000000",
};

const DOTTED_BLACK = {
  style: BorderStyle.DOTTED,
  size: 4, // 0.5pt
  color: "000000",
};

// Overview 2-col widths (sum = 9921)
const OVERVIEW_PERIOD_W = 4220;
const OVERVIEW_DESC_W = 5701;

// Skill 3-col widths (sum = 9921)
const SKILL_TECH_W = 2880;
const SKILL_YEARS_W = 1890;
const SKILL_LEVEL_W = 5151;

// Detail 5-col widths (sum = 9921)
const COL_PERIOD_W = 1210;
const COL_MAIN_W = 4395;
const COL_SCOPE_W = 1428;
const COL_TECH_W = 1558;
const COL_ROLE_W = 1330;

const SKILL_CELL_MARGINS = { top: 38, bottom: 38, left: 100, right: 100 };
const DETAIL_CELL_MARGINS = { top: 50, bottom: 50, left: 70, right: 70 };

function run(
  text: string,
  options?: { bold?: boolean; underline?: boolean; size?: number; color?: string },
): TextRun {
  return new TextRun({
    text,
    font: DOCX_FONTS,
    snapToGrid: false,
    bold: options?.bold ?? false,
    underline: options?.underline ? { type: UnderlineType.SINGLE } : undefined,
    size: options?.size ?? 18, // 9pt
    color: options?.color ?? "000000",
  });
}

function linkRun(text: string, url: string, size = 18): ExternalHyperlink {
  return new ExternalHyperlink({
    link: url,
    children: [
      new TextRun({
        text,
        font: DOCX_FONTS,
        snapToGrid: false,
        size,
        color: LINK_HEX,
        underline: { type: UnderlineType.SINGLE },
      }),
    ],
  });
}

function sectionHeading(title: string): Paragraph {
  return new Paragraph({
    keepNext: true,
    spacing: { before: 140, after: 55 },
    children: [run(title, { bold: true, size: 21 })], // 10.5pt
  });
}

function plainLineParagraphs(items: readonly string[]): Paragraph[] {
  return items.map(
    (item) =>
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { after: 15, line: 250 },
        children: [run(item, { size: 18 })],
      }),
  );
}

function fiveColHeaderRow(): TableRow {
  const headers: Array<{ label: string; width: number }> = [
    { label: "担当期間", width: COL_PERIOD_W },
    { label: "担当領域・概要", width: COL_MAIN_W },
    { label: "担当業務", width: COL_SCOPE_W },
    { label: "環境・言語", width: COL_TECH_W },
    { label: "役割・規模", width: COL_ROLE_W },
  ];

  return new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: headers.map((col, idx) => {
      const isFirst = idx === 0;
      const isLast = idx === headers.length - 1;
      return new TableCell({
        width: { size: col.width, type: WidthType.DXA },
        shading: { type: ShadingType.CLEAR, fill: "E6E6E6" },
        verticalAlign: VerticalAlign.CENTER,
        margins: { top: 60, bottom: 60, left: 70, right: 70 },
        borders: {
          top: SOLID_BLACK,
          bottom: SOLID_BLACK,
          left: isFirst ? SOLID_BLACK : DOTTED_BLACK,
          right: isLast ? SOLID_BLACK : DOTTED_BLACK,
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [run(col.label, { bold: true, size: 18 })],
          }),
        ],
      });
    }),
  });
}

function fiveColDataRow(options: {
  periodLines: readonly [string, string, string];
  mainParagraphs: Paragraph[];
  scope: readonly string[];
  techStack: readonly string[];
  roleAndTeam: string;
}): TableRow {
  const roleParagraphs = options.roleAndTeam
    .trim()
    .split(/\n/)
    .map(
      (line) =>
        new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: { after: 20, line: 270 },
          children: [run(line.trim(), { size: 18 })],
        }),
    );

  const periodParagraphs = options.periodLines.map(
    (line) =>
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { after: 15, line: 250 },
        children: [run(line, { size: 17 })],
      }),
  );

  const cells: Array<{ width: number; children: Paragraph[] }> = [
    { width: COL_PERIOD_W, children: periodParagraphs },
    { width: COL_MAIN_W, children: options.mainParagraphs },
    { width: COL_SCOPE_W, children: plainLineParagraphs(options.scope) },
    { width: COL_TECH_W, children: plainLineParagraphs(options.techStack) },
    { width: COL_ROLE_W, children: roleParagraphs },
  ];

  return new TableRow({
    cantSplit: true,
    children: cells.map((cell, idx) => {
      const isFirst = idx === 0;
      const isLast = idx === cells.length - 1;
      return new TableCell({
        width: { size: cell.width, type: WidthType.DXA },
        verticalAlign: VerticalAlign.TOP,
        margins: DETAIL_CELL_MARGINS,
        borders: {
          top: SOLID_BLACK,
          bottom: SOLID_BLACK,
          left: isFirst ? SOLID_BLACK : DOTTED_BLACK,
          right: isLast ? SOLID_BLACK : DOTTED_BLACK,
        },
        children: cell.children,
      });
    }),
  });
}

function buildMainDetailParagraphs(options: {
  title: string;
  overview: string;
  topics: readonly { heading: string; body: string }[];
  links?: readonly { label: string; url: string }[];
}): Paragraph[] {
  const paragraphs: Paragraph[] = [
    new Paragraph({
      spacing: { after: 40, line: 250 },
      alignment: AlignmentType.LEFT,
      children: [run(options.title, { bold: true, underline: true, size: 18 })],
    }),
    new Paragraph({
      spacing: { after: 55, line: 255 },
      alignment: AlignmentType.LEFT,
      children: [run(options.overview, { size: 18 })],
    }),
  ];

  for (const topic of options.topics) {
    paragraphs.push(
      new Paragraph({
        spacing: { before: 35, after: 15, line: 250 },
        alignment: AlignmentType.LEFT,
        children: [run(`■${topic.heading}`, { bold: true, size: 18 })],
      }),
      new Paragraph({
        spacing: { after: 40, line: 255 },
        alignment: AlignmentType.LEFT,
        children: [run(topic.body, { size: 18 })],
      }),
    );
  }

  if (options.links && options.links.length > 0) {
    for (const link of options.links) {
      paragraphs.push(
        new Paragraph({
          spacing: { before: 25, after: 10 },
          alignment: AlignmentType.LEFT,
          children: [run(`${link.label}：`, { size: 17 }), linkRun(link.url, link.url, 17)],
        }),
      );
    }
  }

  return paragraphs;
}

function buildProjectsTable(projects: readonly ProjectEntry[]): Table {
  const rows: TableRow[] = [
    fiveColHeaderRow(),
    ...projects.map((project) =>
      fiveColDataRow({
        periodLines: formatPeriodLines(project.period),
        mainParagraphs: buildMainDetailParagraphs({
          title: project.title,
          overview: project.overview,
          topics: project.topics,
          links: project.links,
        }),
        scope: project.scope,
        techStack: project.techStack,
        roleAndTeam: project.roleAndTeam,
      }),
    ),
  ];

  return new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows,
  });
}

function buildExperienceBlocks(experiences: readonly ExperienceEntry[]): (Paragraph | Table)[] {
  const elements: (Paragraph | Table)[] = [];

  for (const exp of experiences) {
    const companyHeading = `${exp.company}（${exp.employmentType}）　${formatPeriodInline(exp.period)}`;
    elements.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 120, after: 45 },
        children: [run(companyHeading, { bold: true, underline: true, size: 20 })],
      }),
      new Paragraph({
        keepNext: true,
        spacing: { after: exp.workOverview ? 25 : 70, line: 270 },
        children: [run(`【事業内容】${exp.businessDescription}`, { size: 18 })],
      }),
    );

    if (exp.workOverview) {
      elements.push(
        new Paragraph({
          keepNext: true,
          spacing: { after: 70, line: 270 },
          children: [run(`【業務内容】${exp.workOverview}`, { size: 18 })],
        }),
      );
    }

    const rows: TableRow[] = [
      fiveColHeaderRow(),
      ...exp.engagements.map((eng) =>
        fiveColDataRow({
          periodLines: formatPeriodLines(eng.period),
          mainParagraphs: buildMainDetailParagraphs({
            title: eng.title,
            overview: eng.overview,
            topics: eng.topics,
            links: eng.links,
          }),
          scope: eng.scope,
          techStack: eng.techStack,
          roleAndTeam: eng.roleAndTeam,
        }),
      ),
    ];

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

export function buildCvDocxDocument({ profile, version }: CvDocxOptions): Document {
  const { meta, personal, cv } = profile;
  const isCareerChange = meta.mode === "career-change";
  const updatedFormatted = formatJapaneseDate(meta.updatedDate);
  const docTitle = `職務経歴書_${resolveFileNameLabel(profile)}_${version}`;
  const overviewRows = resolveCareerOverviewRows(profile);

  const children: (Paragraph | Table)[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 80 },
      children: [run("職　務　経　歴　書", { bold: true, size: 28 })], // 14pt
    }),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { after: 20 },
      children: [run(`${updatedFormatted}現在`, { size: 20 })], // 10pt
    }),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { after: personal.links.length > 0 ? 30 : 140 },
      children: [run(`氏名：${personal.fullName}`, { size: 20 })], // 10pt
    }),
    ...personal.links.map(
      (link, idx) =>
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          spacing: { after: idx === personal.links.length - 1 ? 140 : 20 },
          children: [run(`${link.label}：`, { size: 17 }), linkRun(link.url, link.url, 17)],
        }),
    ),
  ];

  // ■職務概要
  children.push(sectionHeading("■職務概要"));
  for (const para of splitParagraphs(cv.summary)) {
    children.push(
      new Paragraph({
        spacing: { after: 80, line: 285 },
        alignment: AlignmentType.LEFT,
        children: [run(para, { size: 18 })],
      }),
    );
  }

  // ■職務経歴　概略（ヘッダー行なしの2列テーブル）
  children.push(sectionHeading("■職務経歴　概略"));
  children.push(
    new Table({
      width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      rows: overviewRows.map(
        (row) =>
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: OVERVIEW_PERIOD_W, type: WidthType.DXA },
                margins: { top: 55, bottom: 55, left: 100, right: 100 },
                verticalAlign: VerticalAlign.CENTER,
                borders: {
                  top: SOLID_BLACK,
                  bottom: SOLID_BLACK,
                  left: SOLID_BLACK,
                  right: DOTTED_BLACK,
                },
                children: [new Paragraph({ children: [run(row.period, { size: 18 })] })],
              }),
              new TableCell({
                width: { size: OVERVIEW_DESC_W, type: WidthType.DXA },
                margins: { top: 55, bottom: 55, left: 100, right: 100 },
                verticalAlign: VerticalAlign.CENTER,
                borders: {
                  top: SOLID_BLACK,
                  bottom: SOLID_BLACK,
                  left: DOTTED_BLACK,
                  right: SOLID_BLACK,
                },
                children: [new Paragraph({ children: [run(row.description, { size: 18 })] })],
              }),
            ],
          }),
      ),
    }),
  );

  // ■スキルレベル・経験年数（3列テーブル）
  children.push(sectionHeading("■スキルレベル・経験年数"));
  children.push(
    new Table({
      width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          tableHeader: true,
          cantSplit: true,
          children: [
            { label: "技術", width: SKILL_TECH_W },
            { label: "経験年数", width: SKILL_YEARS_W },
            { label: "スキルレベル", width: SKILL_LEVEL_W },
          ].map(
            (col) =>
              new TableCell({
                width: { size: col.width, type: WidthType.DXA },
                shading: { type: ShadingType.CLEAR, fill: "E4E4E4" },
                margins: SKILL_CELL_MARGINS,
                verticalAlign: VerticalAlign.CENTER,
                borders: {
                  top: SOLID_BLACK,
                  bottom: SOLID_BLACK,
                  left: SOLID_BLACK,
                  right: SOLID_BLACK,
                },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [run(col.label, { bold: true, size: 18 })],
                  }),
                ],
              }),
          ),
        }),
        ...cv.skillMatrix.map(
          (skill) =>
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: SKILL_TECH_W, type: WidthType.DXA },
                  margins: SKILL_CELL_MARGINS,
                  verticalAlign: VerticalAlign.CENTER,
                  borders: {
                    top: SOLID_BLACK,
                    bottom: SOLID_BLACK,
                    left: SOLID_BLACK,
                    right: SOLID_BLACK,
                  },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.LEFT,
                      children: [run(skill.tech, { size: 18 })],
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: SKILL_YEARS_W, type: WidthType.DXA },
                  margins: SKILL_CELL_MARGINS,
                  verticalAlign: VerticalAlign.CENTER,
                  borders: {
                    top: SOLID_BLACK,
                    bottom: SOLID_BLACK,
                    left: SOLID_BLACK,
                    right: SOLID_BLACK,
                  },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      children: [run(skill.years, { size: 18 })],
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: SKILL_LEVEL_W, type: WidthType.DXA },
                  margins: SKILL_CELL_MARGINS,
                  verticalAlign: VerticalAlign.CENTER,
                  borders: {
                    top: SOLID_BLACK,
                    bottom: SOLID_BLACK,
                    left: SOLID_BLACK,
                    right: SOLID_BLACK,
                  },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.LEFT,
                      children: [run(skill.level, { size: 18 })],
                    }),
                  ],
                }),
              ],
            }),
        ),
      ],
    }),
  );

  // Page 2 start
  children.push(new Paragraph({ children: [new PageBreak()] }));

  const projectElements: (Paragraph | Table)[] =
    cv.projects.length > 0
      ? [sectionHeading("■個人開発・業務改善実績"), buildProjectsTable(cv.projects)]
      : [];

  const experienceElements: (Paragraph | Table)[] = [
    sectionHeading(isCareerChange ? "■職務経歴" : "■開発経歴・部門運営"),
    ...buildExperienceBlocks(cv.experiences),
  ];

  if (isCareerChange) {
    children.push(...projectElements, ...experienceElements);
  } else {
    children.push(...experienceElements, ...projectElements);
  }

  // ■得意分野・経験
  if (cv.strengths.length > 0) {
    children.push(sectionHeading("■得意分野・経験"));
    for (const item of cv.strengths) {
      children.push(
        new Paragraph({
          spacing: { after: 25, line: 255 },
          alignment: AlignmentType.LEFT,
          children: [run(`・${item}`, { size: 18 })],
        }),
      );
    }
  }

  // ■自己PR
  children.push(sectionHeading("■自己PR"));
  for (const item of cv.selfPr) {
    children.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 55, after: 25 },
        children: [run(item.title, { bold: true, underline: true, size: 18 })],
      }),
    );
    for (const para of splitParagraphs(item.body)) {
      children.push(
        new Paragraph({
          spacing: { after: 50, line: 255 },
          alignment: AlignmentType.LEFT,
          children: [run(para, { size: 18 })],
        }),
      );
    }
  }

  // ■登壇・技術記事 / ■技術記事・アウトプット
  if (cv.outputs.length > 0) {
    children.push(sectionHeading(isCareerChange ? "■技術記事・アウトプット" : "■登壇・技術記事"));
    for (const out of cv.outputs) {
      children.push(
        new Paragraph({
          spacing: { after: 30, line: 255 },
          alignment: AlignmentType.LEFT,
          children: [linkRun(out.title, out.url, 18)],
        }),
      );
    }
  }

  children.push(
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 90 },
      children: [run("以上", { size: 18 })],
    }),
  );

  return new Document({
    title: docTitle,
    creator: personal.fullName,
    sections: [
      {
        properties: {
          page: {
            size: { width: PAGE_WIDTH_DXA, height: PAGE_HEIGHT_DXA },
            margin: {
              top: MARGIN_TB_DXA,
              bottom: MARGIN_TB_DXA,
              left: MARGIN_LR_DXA,
              right: MARGIN_LR_DXA,
            },
          },
        },
        children,
      },
    ],
  });
}

export async function renderCvDocx(options: CvDocxOptions): Promise<Buffer> {
  return Packer.toBuffer(buildCvDocxDocument(options));
}
