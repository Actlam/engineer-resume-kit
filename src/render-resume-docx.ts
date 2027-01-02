import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  TabStopPosition,
  TabStopType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";
import {
  calculateAge,
  formatJapaneseDate,
  parseIsoDate,
  resolveFileNameLabel,
  type Profile,
} from "./schema.js";
import { splitParagraphs, type LoadedImage } from "./html-utils.js";

const DOCX_FONTS = {
  ascii: "Arial",
  hAnsi: "Arial",
  eastAsia: "Yu Gothic",
  cs: "Arial",
} as const;
const PAGE_WIDTH_DXA = 11906;
const PAGE_HEIGHT_DXA = 16838;
const MARGIN_TB_DXA = 680; // 12mm
const MARGIN_LR_DXA = 794; // 14mm
const CONTENT_WIDTH_DXA = PAGE_WIDTH_DXA - MARGIN_LR_DXA * 2; // 10318 dxa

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

const DASHED_BLACK = {
  style: BorderStyle.DASHED,
  size: 4,
  color: "000000",
};

const NO_BORDER = {
  style: BorderStyle.NONE,
  size: 0,
  color: "FFFFFF",
};

function run(text: string, options?: { bold?: boolean; size?: number; color?: string }): TextRun {
  return new TextRun({
    text,
    font: DOCX_FONTS,
    snapToGrid: false,
    bold: options?.bold ?? false,
    size: options?.size ?? 16, // 8pt
    color: options?.color ?? "000000",
  });
}

function formatAmount(value: number | undefined): string {
  return value !== undefined ? String(value) : "　　";
}

function verticalLabelCell(lines: readonly string[], rowSpan: number, width: number): TableCell {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    rowSpan,
    verticalAlign: VerticalAlign.CENTER,
    margins: { top: 40, bottom: 40, left: 30, right: 30 },
    borders: {
      top: SOLID_BLACK,
      bottom: SOLID_BLACK,
      left: SOLID_BLACK,
      right: SOLID_BLACK,
    },
    children: lines.map(
      (line) =>
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 20 },
          children: [run(line, { bold: true, size: 15 })],
        }),
    ),
  });
}

function grayHeaderCell(
  text: string,
  width: number,
  options?: { columnSpan?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType] },
): TableCell {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    columnSpan: options?.columnSpan,
    shading: { type: ShadingType.CLEAR, fill: "EAEAEA" },
    verticalAlign: VerticalAlign.CENTER,
    margins: { top: 45, bottom: 45, left: 80, right: 80 },
    borders: {
      top: SOLID_BLACK,
      bottom: SOLID_BLACK,
      left: SOLID_BLACK,
      right: SOLID_BLACK,
    },
    children: [
      new Paragraph({
        alignment: options?.align ?? AlignmentType.CENTER,
        children: [run(text, { bold: true, size: 15 })],
      }),
    ],
  });
}

function spacer(afterDxa = 75): Paragraph {
  return new Paragraph({ spacing: { before: 0, after: afterDxa }, children: [] });
}

export interface ResumeDocxOptions {
  readonly profile: Profile;
  readonly version: string;
  readonly photo?: LoadedImage | null;
}

export function buildResumeDocxDocument({ profile, version, photo }: ResumeDocxOptions): Document {
  const { personal, resume, meta } = profile;
  const age = calculateAge(personal.birthDate, meta.updatedDate);
  const birth = parseIsoDate(personal.birthDate);
  const birthLine = birth ? `${birth.year} 年 ${birth.month} 月 ${birth.day} 日` : personal.birthDate;
  const updatedFormatted = formatJapaneseDate(meta.updatedDate);
  const docTitle = `履歴書_${resolveFileNameLabel(profile)}_${version}`;

  const hasSalary = resume.salary !== undefined;
  const eduCount = resume.education.length;
  const workCount = Math.max(resume.workHistory.length, 1);
  const certCount = resume.certifications.length;
  const certRowCount =
    hasSalary && eduCount + workCount >= 7 ? Math.max(2, certCount) : Math.max(4, certCount);
  const contentWeight = eduCount + workCount + certRowCount + (hasSalary ? 5 : 0);

  const isUltraCompact = contentWeight >= 18;
  const isCompact = contentWeight >= 14;
  const cellPadV = isUltraCompact ? 18 : isCompact ? 28 : 38;
  const rowMargins = { top: cellPadV, bottom: cellPadV, left: 75, right: 75 };
  const periodCellMargins = { top: cellPadV, bottom: cellPadV, left: 20, right: 20 };
  const blockSpacerDxa = isUltraCompact ? 30 : isCompact ? 45 : 75;
  const pageMarginTbDxa = isUltraCompact ? 450 : isCompact ? 550 : MARGIN_TB_DXA;
  const remarksMarginBottomDxa = isUltraCompact ? 70 : isCompact ? 110 : 160;

  // Block 1: Basic Info (~8050 dxa) + gap (320) + Photo (~1948 dxa) = 10318
  const basicTableW = 8050;
  const gapW = 320;
  const photoCellW = CONTENT_WIDTH_DXA - basicTableW - gapW;

  const b1 = 1000;
  const b2 = 2210;
  const b3 = 690;
  const b4 = 1810;
  const b5 = 840;
  const b6 = basicTableW - b1 - b2 - b3 - b4 - b5; // 1500

  const basicTable = new Table({
    width: { size: basicTableW, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows: [
      // Row 1
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: b1, type: WidthType.DXA },
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: SOLID_BLACK, bottom: DOTTED_BLACK, left: SOLID_BLACK, right: DOTTED_BLACK },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run("ふりがな", { size: 14 })] })],
          }),
          new TableCell({
            width: { size: b2, type: WidthType.DXA },
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: SOLID_BLACK, bottom: DOTTED_BLACK, left: DOTTED_BLACK, right: SOLID_BLACK },
            children: [new Paragraph({ children: [run(personal.furigana, { size: 15 })] })],
          }),
          new TableCell({
            width: { size: b3, type: WidthType.DXA },
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: SOLID_BLACK, bottom: SOLID_BLACK, left: SOLID_BLACK, right: SOLID_BLACK },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run("性別", { size: 14 })] })],
          }),
          new TableCell({
            width: { size: b4, type: WidthType.DXA },
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: SOLID_BLACK, bottom: SOLID_BLACK, left: SOLID_BLACK, right: SOLID_BLACK },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run("生年月日", { size: 14 })] })],
          }),
          new TableCell({
            width: { size: b5, type: WidthType.DXA },
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: SOLID_BLACK, bottom: SOLID_BLACK, left: SOLID_BLACK, right: DOTTED_BLACK },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run("電話番号", { size: 14 })] })],
          }),
          new TableCell({
            width: { size: b6, type: WidthType.DXA },
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: SOLID_BLACK, bottom: SOLID_BLACK, left: DOTTED_BLACK, right: SOLID_BLACK },
            children: [new Paragraph({ children: [run(personal.phone, { size: 15 })] })],
          }),
        ],
      }),
      // Row 2
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: b1, type: WidthType.DXA },
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: DOTTED_BLACK, bottom: SOLID_BLACK, left: SOLID_BLACK, right: DOTTED_BLACK },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run("氏名", { size: 14 })] })],
          }),
          new TableCell({
            width: { size: b2, type: WidthType.DXA },
            margins: { top: 75, bottom: 75, left: 90, right: 75 },
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: DOTTED_BLACK, bottom: SOLID_BLACK, left: DOTTED_BLACK, right: SOLID_BLACK },
            children: [new Paragraph({ children: [run(personal.fullName, { bold: true, size: 26 })] })], // 13pt
          }),
          new TableCell({
            width: { size: b3, type: WidthType.DXA },
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: SOLID_BLACK, bottom: SOLID_BLACK, left: SOLID_BLACK, right: SOLID_BLACK },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run(personal.gender ?? "", { size: 16 })] })],
          }),
          new TableCell({
            width: { size: b4, type: WidthType.DXA },
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: SOLID_BLACK, bottom: SOLID_BLACK, left: SOLID_BLACK, right: SOLID_BLACK },
            children: [
              new Paragraph({ children: [run(birthLine, { size: 15 })] }),
              new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { before: 40 }, children: [run(`満 ${age} 歳`, { size: 15 })] }),
            ],
          }),
          new TableCell({
            width: { size: b5 + b6, type: WidthType.DXA },
            columnSpan: 2,
            margins: rowMargins,
            verticalAlign: VerticalAlign.TOP,
            borders: { top: SOLID_BLACK, bottom: SOLID_BLACK, left: SOLID_BLACK, right: SOLID_BLACK },
            children: [
              new Paragraph({ spacing: { after: 20 }, children: [run("Email", { size: 13 })] }),
              new Paragraph({
                children: [
                  new ExternalHyperlink({
                    link: `mailto:${personal.email}`,
                    children: [run(personal.email, { size: 14 })],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      // Row 3: Address furigana
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: b1, type: WidthType.DXA },
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: SOLID_BLACK, bottom: DOTTED_BLACK, left: SOLID_BLACK, right: DOTTED_BLACK },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run("ふりがな", { size: 14 })] })],
          }),
          new TableCell({
            width: { size: basicTableW - b1, type: WidthType.DXA },
            columnSpan: 5,
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: SOLID_BLACK, bottom: DOTTED_BLACK, left: DOTTED_BLACK, right: SOLID_BLACK },
            children: [new Paragraph({ children: [run(personal.addressFurigana, { size: 15 })] })],
          }),
        ],
      }),
      // Row 4: Address
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: b1, type: WidthType.DXA },
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: DOTTED_BLACK, bottom: SOLID_BLACK, left: SOLID_BLACK, right: DOTTED_BLACK },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run("現住所", { size: 14 })] })],
          }),
          new TableCell({
            width: { size: basicTableW - b1, type: WidthType.DXA },
            columnSpan: 5,
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: DOTTED_BLACK, bottom: SOLID_BLACK, left: DOTTED_BLACK, right: SOLID_BLACK },
            children: [
              new Paragraph({ children: [run(`〒 ${personal.postalCode}`, { size: 15 })] }),
              new Paragraph({ children: [run(personal.address, { size: 16 })] }),
            ],
          }),
        ],
      }),
      // Row 5: Nearest station
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: b1, type: WidthType.DXA },
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: SOLID_BLACK, bottom: SOLID_BLACK, left: SOLID_BLACK, right: DOTTED_BLACK },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run("最寄り駅", { size: 14 })] })],
          }),
          new TableCell({
            width: { size: basicTableW - b1, type: WidthType.DXA },
            columnSpan: 5,
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: SOLID_BLACK, bottom: SOLID_BLACK, left: DOTTED_BLACK, right: SOLID_BLACK },
            children: [new Paragraph({ children: [run(personal.nearestStation ?? "", { size: 16 })] })],
          }),
        ],
      }),
    ],
  });

  const photoCellContent = photo
    ? [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new ImageRun({
              type: photo.extension,
              data: photo.buffer,
              transformation: { width: 113, height: 151 },
            }),
          ],
        }),
      ]
    : [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 480, after: 60 },
          children: [run("写真貼付欄", { size: 15, color: "444444" })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [run("縦40mm×横30mm", { size: 13, color: "444444" })],
        }),
      ];

  const topContainer = new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: basicTableW, type: WidthType.DXA },
            borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { after: 35 },
                children: [run(updatedFormatted, { size: 15 })],
              }),
              basicTable,
            ],
          }),
          new TableCell({
            width: { size: gapW, type: WidthType.DXA },
            borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
            children: [new Paragraph({ children: [] })],
          }),
          new TableCell({
            width: { size: photoCellW, type: WidthType.DXA },
            verticalAlign: VerticalAlign.BOTTOM,
            borders: photo
              ? { top: SOLID_BLACK, bottom: SOLID_BLACK, left: SOLID_BLACK, right: SOLID_BLACK }
              : { top: DASHED_BLACK, bottom: DASHED_BLACK, left: DASHED_BLACK, right: DASHED_BLACK },
            margins: { top: 40, bottom: 40, left: 40, right: 40 },
            children: photoCellContent,
          }),
        ],
      }),
    ],
  });

  // Block 2: Desired Location
  const locW1 = 1440;
  const locW2 = 5780;
  const locW3 = CONTENT_WIDTH_DXA - locW1 - locW2;
  const desiredLocationTable = new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: locW1, type: WidthType.DXA },
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: SOLID_BLACK, bottom: SOLID_BLACK, left: SOLID_BLACK, right: DOTTED_BLACK },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run("希望勤務地", { size: 15 })] })],
          }),
          new TableCell({
            width: { size: locW2, type: WidthType.DXA },
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: SOLID_BLACK, bottom: SOLID_BLACK, left: DOTTED_BLACK, right: DOTTED_BLACK },
            children: [new Paragraph({ children: [run(resume.desiredLocation?.location ?? "", { size: 16 })] })],
          }),
          new TableCell({
            width: { size: locW3, type: WidthType.DXA },
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: SOLID_BLACK, bottom: SOLID_BLACK, left: DOTTED_BLACK, right: SOLID_BLACK },
            children: [new Paragraph({ children: [run(resume.desiredLocation?.note ?? "", { size: 16 })] })],
          }),
        ],
      }),
    ],
  });

  // Block 3: Education & Work History
  const vLblW = 540;
  const pYearW = 660;
  const pMonthW = 390;
  const pTildeW = 310;
  const periodSumW = pYearW * 2 + pMonthW * 2 + pTildeW; // 2410
  const histDetailW = CONTENT_WIDTH_DXA - vLblW - periodSumW; // 7368

  const makeHistRow = (options: {
    startY: string;
    startM: string;
    endY?: string;
    endM?: string;
    isCurrent?: boolean;
    text: string;
    status?: string;
    topBorder: typeof SOLID_BLACK | typeof DOTTED_BLACK;
  }): TableRow => {
    const endCells: TableCell[] = options.isCurrent
      ? [
          new TableCell({
            width: { size: pYearW + pMonthW, type: WidthType.DXA },
            columnSpan: 2,
            margins: rowMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: options.topBorder, bottom: DOTTED_BLACK, left: DOTTED_BLACK, right: SOLID_BLACK },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run("現在", { size: 15 })] })],
          }),
        ]
      : [
          new TableCell({
            width: { size: pYearW, type: WidthType.DXA },
            margins: periodCellMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: options.topBorder, bottom: DOTTED_BLACK, left: DOTTED_BLACK, right: DOTTED_BLACK },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run(options.endY ?? "", { size: 15 })] })],
          }),
          new TableCell({
            width: { size: pMonthW, type: WidthType.DXA },
            margins: periodCellMargins,
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: options.topBorder, bottom: DOTTED_BLACK, left: DOTTED_BLACK, right: SOLID_BLACK },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run(options.endM ?? "", { size: 15 })] })],
          }),
        ];

    return new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          width: { size: pYearW, type: WidthType.DXA },
          margins: periodCellMargins,
          verticalAlign: VerticalAlign.CENTER,
          borders: { top: options.topBorder, bottom: DOTTED_BLACK, left: SOLID_BLACK, right: DOTTED_BLACK },
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run(options.startY, { size: 15 })] })],
        }),
        new TableCell({
          width: { size: pMonthW, type: WidthType.DXA },
          margins: periodCellMargins,
          verticalAlign: VerticalAlign.CENTER,
          borders: { top: options.topBorder, bottom: DOTTED_BLACK, left: DOTTED_BLACK, right: DOTTED_BLACK },
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run(options.startM, { size: 15 })] })],
        }),
        new TableCell({
          width: { size: pTildeW, type: WidthType.DXA },
          margins: { top: cellPadV, bottom: cellPadV, left: 10, right: 10 },
          verticalAlign: VerticalAlign.CENTER,
          borders: { top: options.topBorder, bottom: DOTTED_BLACK, left: DOTTED_BLACK, right: DOTTED_BLACK },
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run("～", { size: 15 })] })],
        }),
        ...endCells,
        new TableCell({
          width: { size: histDetailW, type: WidthType.DXA },
          margins: rowMargins,
          verticalAlign: VerticalAlign.CENTER,
          borders: { top: options.topBorder, bottom: DOTTED_BLACK, left: SOLID_BLACK, right: SOLID_BLACK },
          children: [
            new Paragraph({
              tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
              children: options.status
                ? [run(options.text, { size: 16 }), run(`\t${options.status}`, { size: 16 })]
                : [run(options.text, { size: 16 })],
            }),
          ],
        }),
      ],
    });
  };

  const eduBlankCount = contentWeight >= 14 ? 0 : eduCount <= 2 ? 2 : 1;
  const eduTotalRows = 1 + eduCount + eduBlankCount;
  const workBlankCount = contentWeight >= 14 ? 0 : workCount <= 3 ? 2 : 1;
  const workTotalRows = 1 + workCount + workBlankCount;

  const historyRows: TableRow[] = [
    new TableRow({
      cantSplit: true,
      children: [
        verticalLabelCell(["学", "歴"], eduTotalRows, vLblW),
        grayHeaderCell("期間", periodSumW, { columnSpan: 5 }),
        grayHeaderCell("学校名・学部・学科", histDetailW),
      ],
    }),
    ...resume.education.map((edu, idx) =>
      makeHistRow({
        startY: String(edu.startYear),
        startM: String(edu.startMonth),
        endY: String(edu.endYear),
        endM: String(edu.endMonth),
        text: edu.school,
        status: edu.status,
        topBorder: idx === 0 ? SOLID_BLACK : DOTTED_BLACK,
      }),
    ),
    ...Array.from({ length: eduBlankCount }, () =>
      makeHistRow({ startY: "", startM: "", endY: "", endM: "", text: "", topBorder: DOTTED_BLACK }),
    ),
    new TableRow({
      cantSplit: true,
      children: [
        verticalLabelCell(["職", "歴"], workTotalRows, vLblW),
        grayHeaderCell("期間", periodSumW, { columnSpan: 5 }),
        grayHeaderCell("会社名・部署名", histDetailW),
      ],
    }),
    ...(resume.workHistory.length === 0
      ? [makeHistRow({ startY: "", startM: "", text: "なし", topBorder: SOLID_BLACK })]
      : resume.workHistory.map((work, idx) => {
          const isCurrent = work.endYear === undefined || work.endMonth === undefined;
          return makeHistRow({
            startY: String(work.startYear),
            startM: String(work.startMonth),
            endY: isCurrent ? undefined : String(work.endYear),
            endM: isCurrent ? undefined : String(work.endMonth),
            isCurrent,
            text: work.company,
            status: work.status ?? (isCurrent ? "現職" : "離職"),
            topBorder: idx === 0 ? SOLID_BLACK : DOTTED_BLACK,
          });
        })),
    ...Array.from({ length: workBlankCount }, () =>
      makeHistRow({ startY: "", startM: "", endY: "", endM: "", text: "", topBorder: DOTTED_BLACK }),
    ),
  ];

  const historyTable = new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: {
      top: SOLID_BLACK,
      bottom: SOLID_BLACK,
      left: SOLID_BLACK,
      right: SOLID_BLACK,
    },
    rows: historyRows,
  });

  // Block 4: Salary
  const sal = resume.salary;
  const other0 = sal?.otherAllowances[0];
  const other1 = sal?.otherAllowances[1];
  const other2 = sal?.otherAllowances[2];

  const salColA = 3690;
  const salColB = 3690;
  const salColC = CONTENT_WIDTH_DXA - vLblW - salColA - salColB;

  const salaryRow = (
    leftText: string,
    midText: string,
    rightText: string,
    isFirst: boolean,
    isLast: boolean,
  ): TableRow => {
    const topB = isFirst ? SOLID_BLACK : DOTTED_BLACK;
    const botB = isLast ? SOLID_BLACK : DOTTED_BLACK;
    return new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          width: { size: salColA, type: WidthType.DXA },
          margins: rowMargins,
          borders: { top: topB, bottom: botB, left: SOLID_BLACK, right: SOLID_BLACK },
          children: [new Paragraph({ children: [run(leftText, { size: isFirst ? 14 : 15 })] })],
        }),
        new TableCell({
          width: { size: salColB, type: WidthType.DXA },
          margins: rowMargins,
          borders: { top: topB, bottom: botB, left: SOLID_BLACK, right: SOLID_BLACK },
          children: [new Paragraph({ children: [run(midText, { size: 15 })] })],
        }),
        new TableCell({
          width: { size: salColC, type: WidthType.DXA },
          margins: rowMargins,
          borders: { top: topB, bottom: botB, left: SOLID_BLACK, right: SOLID_BLACK },
          children: [new Paragraph({ children: [run(rightText, { size: 15 })] })],
        }),
      ],
    });
  };

  const salaryTable = new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          verticalLabelCell(["年", "収"], 5, vLblW),
          grayHeaderCell("現職（退職時）の給与", salColA),
          grayHeaderCell("月収のうちの各種手当", salColB),
          grayHeaderCell("条件備考欄", salColC),
        ],
      }),
      salaryRow(
        "＊各種手当を含む（税込）",
        `残業　手当　　${formatAmount(sal?.overtimeAllowance)} 万円`,
        `見込み残業　${formatAmount(sal?.includedOvertimeHours)} 時間`,
        true,
        false,
      ),
      salaryRow(
        `月収　　　　${formatAmount(sal?.monthly)} 万円`,
        `${other0?.name ? `${other0.name}　手当` : "　　　手当"}　　${formatAmount(other0?.amount)} 万円`,
        "",
        false,
        false,
      ),
      salaryRow(
        `年間賞与　　${formatAmount(sal?.annualBonus)} 万円`,
        `${other1?.name ? `${other1.name}　手当` : "　　　手当"}　　${formatAmount(other1?.amount)} 万円`,
        "",
        false,
        false,
      ),
      salaryRow(
        `年収　　　　${formatAmount(sal?.annualTotal)} 万円`,
        `${other2?.name ? `${other2.name}　手当` : "　　　手当"}　　${formatAmount(other2?.amount)} 万円`,
        "",
        false,
        true,
      ),
    ],
  });

  // Block 5: Certifications
  const certYearW = 910;
  const certMonthW = 620;
  const certNameW = CONTENT_WIDTH_DXA - vLblW - certYearW - certMonthW;

  const certRows: TableRow[] = [
    new TableRow({
      cantSplit: true,
      children: [
        verticalLabelCell(["資", "格", "・", "免", "許"], 1 + certRowCount, vLblW),
        grayHeaderCell("取得年月", certYearW + certMonthW, { columnSpan: 2 }),
        grayHeaderCell("資格名", certNameW),
      ],
    }),
    ...Array.from({ length: certRowCount }, (_, idx) => {
      const cert = resume.certifications[idx];
      const topB = idx === 0 ? SOLID_BLACK : DOTTED_BLACK;
      const botB = idx === certRowCount - 1 ? SOLID_BLACK : DOTTED_BLACK;
      return new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: certYearW, type: WidthType.DXA },
            margins: rowMargins,
            borders: { top: topB, bottom: botB, left: SOLID_BLACK, right: DOTTED_BLACK },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run(cert ? String(cert.year) : "", { size: 15 })] })],
          }),
          new TableCell({
            width: { size: certMonthW, type: WidthType.DXA },
            margins: rowMargins,
            borders: { top: topB, bottom: botB, left: DOTTED_BLACK, right: SOLID_BLACK },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run(cert ? String(cert.month) : "", { size: 15 })] })],
          }),
          new TableCell({
            width: { size: certNameW, type: WidthType.DXA },
            margins: rowMargins,
            borders: { top: topB, bottom: botB, left: SOLID_BLACK, right: SOLID_BLACK },
            children: [new Paragraph({ children: [run(cert ? cert.name : "", { size: 16 })] })],
          }),
        ],
      });
    }),
  ];

  const certTable = new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows: certRows,
  });

  // Block 6: Remarks
  const remarkParagraphs = resume.remarks
    ? splitParagraphs(resume.remarks).map(
        (line) =>
          new Paragraph({
            spacing: { after: 35, line: 255 },
            children: [run(line, { size: 16 })],
          }),
      )
    : [new Paragraph({ children: [run("", { size: 16 })] })];

  const remarksTable = new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [grayHeaderCell("備考欄", CONTENT_WIDTH_DXA, { align: AlignmentType.LEFT })],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
            margins: { top: 75, bottom: remarksMarginBottomDxa, left: 100, right: 100 },
            borders: { top: SOLID_BLACK, bottom: SOLID_BLACK, left: SOLID_BLACK, right: SOLID_BLACK },
            children: remarkParagraphs,
          }),
        ],
      }),
    ],
  });

  const sectionChildren: (Paragraph | Table)[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: isUltraCompact ? 35 : 55 },
      children: [run("履　歴　書", { bold: true, size: 28 })],
    }),
    topContainer,
    spacer(blockSpacerDxa),
    desiredLocationTable,
    spacer(blockSpacerDxa),
    historyTable,
    spacer(blockSpacerDxa),
  ];

  if (hasSalary) {
    sectionChildren.push(salaryTable, spacer(blockSpacerDxa));
  }

  sectionChildren.push(certTable, spacer(blockSpacerDxa), remarksTable);

  return new Document({
    title: docTitle,
    creator: personal.fullName,
    sections: [
      {
        properties: {
          page: {
            size: { width: PAGE_WIDTH_DXA, height: PAGE_HEIGHT_DXA },
            margin: {
              top: pageMarginTbDxa,
              bottom: pageMarginTbDxa,
              left: MARGIN_LR_DXA,
              right: MARGIN_LR_DXA,
            },
          },
        },
        children: sectionChildren,
      },
    ],
  });
}

export async function renderResumeDocx(options: ResumeDocxOptions): Promise<Buffer> {
  return Packer.toBuffer(buildResumeDocxDocument(options));
}
