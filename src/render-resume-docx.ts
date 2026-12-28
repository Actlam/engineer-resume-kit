import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  ImageRun,
  Packer,
  PageBreak,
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
  calculateAge,
  formatJapaneseDate,
  resolveFileNameLabel,
  type Profile,
} from "./schema.js";
import { splitParagraphs, type LoadedImage } from "./html-utils.js";

const FONT_FAMILY = "Yu Gothic";
const PAGE_WIDTH_DXA = 11906;
const PAGE_HEIGHT_DXA = 16838;
const MARGIN_DXA = 720; // ~12.7mm
const CONTENT_WIDTH_DXA = PAGE_WIDTH_DXA - MARGIN_DXA * 2; // 10466

const SOLID_BORDER = {
  style: BorderStyle.SINGLE,
  size: 6,
  color: "374151",
};

const DASHED_BORDER = {
  style: BorderStyle.DASHED,
  size: 4,
  color: "9CA3AF",
};

const NO_BORDER = {
  style: BorderStyle.NONE,
  size: 0,
  color: "FFFFFF",
};

const CELL_MARGINS = {
  top: 70,
  bottom: 70,
  left: 110,
  right: 110,
};

function textRun(text: string, options?: { bold?: boolean; size?: number; color?: string }): TextRun {
  return new TextRun({
    text,
    font: FONT_FAMILY,
    bold: options?.bold ?? false,
    size: options?.size ?? 18, // 9pt
    color: options?.color ?? "111827",
  });
}

function labelParagraph(label: string): Paragraph {
  return new Paragraph({
    spacing: { after: 30 },
    children: [textRun(label, { size: 14, color: "4B5563" })],
  });
}

function headerCell(text: string, widthDxa: number): TableCell {
  return new TableCell({
    width: { size: widthDxa, type: WidthType.DXA },
    shading: { type: ShadingType.CLEAR, fill: "F3F4F6" },
    verticalAlign: VerticalAlign.CENTER,
    margins: CELL_MARGINS,
    borders: {
      top: SOLID_BORDER,
      bottom: SOLID_BORDER,
      left: SOLID_BORDER,
      right: SOLID_BORDER,
    },
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [textRun(text, { bold: true, size: 17 })],
      }),
    ],
  });
}

function historyRow(
  year: string,
  month: string,
  desc: string,
  options?: { align?: (typeof AlignmentType)[keyof typeof AlignmentType]; bold?: boolean; shaded?: boolean },
): TableRow {
  const yearW = 1000;
  const monthW = 650;
  const descW = CONTENT_WIDTH_DXA - yearW - monthW;

  const cellBorders = {
    top: SOLID_BORDER,
    bottom: SOLID_BORDER,
    left: SOLID_BORDER,
    right: SOLID_BORDER,
  };

  return new TableRow({
    cantSplit: true,
    children: [
      new TableCell({
        width: { size: yearW, type: WidthType.DXA },
        borders: cellBorders,
        margins: CELL_MARGINS,
        verticalAlign: VerticalAlign.CENTER,
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [textRun(year, { size: 18 })],
          }),
        ],
      }),
      new TableCell({
        width: { size: monthW, type: WidthType.DXA },
        borders: cellBorders,
        margins: CELL_MARGINS,
        verticalAlign: VerticalAlign.CENTER,
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [textRun(month, { size: 18 })],
          }),
        ],
      }),
      new TableCell({
        width: { size: descW, type: WidthType.DXA },
        borders: cellBorders,
        margins: CELL_MARGINS,
        shading: options?.shaded ? { type: ShadingType.CLEAR, fill: "F9FAFB" } : undefined,
        verticalAlign: VerticalAlign.CENTER,
        children: [
          new Paragraph({
            alignment: options?.align ?? AlignmentType.LEFT,
            children: [textRun(desc, { size: 18, bold: options?.bold })],
          }),
        ],
      }),
    ],
  });
}

function createBoxSection(title: string, bodyText: string, minLineBreaks = 2): Table {
  const paragraphs = splitParagraphs(bodyText).map(
    (line) =>
      new Paragraph({
        spacing: { after: 80, line: 320 },
        alignment: AlignmentType.LEFT,
        children: [textRun(line, { size: 18 })],
      }),
  );

  for (let i = 0; i < minLineBreaks; i += 1) {
    paragraphs.push(new Paragraph({ children: [textRun("", { size: 18 })] }));
  }

  return new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: "F3F4F6" },
            margins: CELL_MARGINS,
            borders: {
              top: SOLID_BORDER,
              bottom: SOLID_BORDER,
              left: SOLID_BORDER,
              right: SOLID_BORDER,
            },
            children: [new Paragraph({ children: [textRun(title, { bold: true, size: 17 })] })],
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
            margins: { top: 120, bottom: 120, left: 140, right: 140 },
            borders: {
              top: SOLID_BORDER,
              bottom: SOLID_BORDER,
              left: SOLID_BORDER,
              right: SOLID_BORDER,
            },
            children: paragraphs,
          }),
        ],
      }),
    ],
  });
}

export interface ResumeDocxOptions {
  readonly profile: Profile;
  readonly version: string;
  readonly photo?: LoadedImage | null;
}

export async function renderResumeDocx({ profile, version, photo }: ResumeDocxOptions): Promise<Buffer> {
  const { personal, resume, meta } = profile;
  const age = calculateAge(personal.birthDate, meta.updatedDate);
  const birthFormatted = formatJapaneseDate(personal.birthDate);
  const updatedFormatted = formatJapaneseDate(meta.updatedDate);
  const docTitle = `履歴書_${resolveFileNameLabel(profile)}_${version}`;

  const leftInfoW = 8400;
  const photoColW = CONTENT_WIDTH_DXA - leftInfoW;

  const photoCellChildren = photo
    ? [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new ImageRun({
              type: photo.extension,
              data: photo.buffer,
              transformation: { width: 113, height: 151 }, // 30mm x 40mm
            }),
          ],
        }),
      ]
    : [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 420, after: 80 },
          children: [textRun("写真を貼る位置", { size: 15, bold: true, color: "6B7280" })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [textRun("縦 40mm × 横 30mm", { size: 14, color: "6B7280" })],
        }),
      ];

  const headerBanner = new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 5200, type: WidthType.DXA },
            borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
            children: [
              new Paragraph({
                children: [textRun("履  歴  書", { bold: true, size: 32 })],
              }),
            ],
          }),
          new TableCell({
            width: { size: CONTENT_WIDTH_DXA - 5200, type: WidthType.DXA },
            verticalAlign: VerticalAlign.BOTTOM,
            borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [textRun(`${updatedFormatted}現在`, { size: 18, color: "374151" })],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const personalInfoTable = new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: leftInfoW, type: WidthType.DXA },
            margins: CELL_MARGINS,
            borders: { top: SOLID_BORDER, bottom: DASHED_BORDER, left: SOLID_BORDER, right: SOLID_BORDER },
            children: [
              labelParagraph("ふりがな"),
              new Paragraph({ children: [textRun(personal.furigana, { size: 16 })] }),
            ],
          }),
          new TableCell({
            width: { size: photoColW, type: WidthType.DXA },
            rowSpan: 5,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 80, bottom: 80, left: 100, right: 100 },
            borders: { top: DASHED_BORDER, bottom: DASHED_BORDER, left: DASHED_BORDER, right: DASHED_BORDER },
            children: photoCellChildren,
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: leftInfoW, type: WidthType.DXA },
            margins: CELL_MARGINS,
            borders: { top: DASHED_BORDER, bottom: SOLID_BORDER, left: SOLID_BORDER, right: SOLID_BORDER },
            children: [
              labelParagraph("氏名"),
              new Paragraph({
                spacing: { before: 40, after: 40 },
                children: [textRun(personal.fullName, { bold: true, size: 28 })],
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: leftInfoW, type: WidthType.DXA },
            margins: CELL_MARGINS,
            borders: { top: SOLID_BORDER, bottom: SOLID_BORDER, left: SOLID_BORDER, right: SOLID_BORDER },
            children: [
              labelParagraph(personal.gender ? "生年月日・性別" : "生年月日"),
              new Paragraph({
                children: [
                  textRun(
                    personal.gender
                      ? `${birthFormatted}生（満 ${age} 歳）　／　性別：${personal.gender}`
                      : `${birthFormatted}生（満 ${age} 歳）`,
                    { size: 18 },
                  ),
                ],
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: leftInfoW, type: WidthType.DXA },
            margins: CELL_MARGINS,
            borders: { top: SOLID_BORDER, bottom: DASHED_BORDER, left: SOLID_BORDER, right: SOLID_BORDER },
            children: [
              labelParagraph("ふりがな"),
              new Paragraph({ children: [textRun(personal.addressFurigana, { size: 16 })] }),
            ],
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: leftInfoW, type: WidthType.DXA },
            margins: CELL_MARGINS,
            borders: { top: DASHED_BORDER, bottom: SOLID_BORDER, left: SOLID_BORDER, right: SOLID_BORDER },
            children: [
              labelParagraph("現住所"),
              new Paragraph({ children: [textRun(`〒${personal.postalCode}`, { size: 17 })] }),
              new Paragraph({ children: [textRun(personal.address, { size: 18 })] }),
            ],
          }),
        ],
      }),
    ],
  });

  const phoneW = 4200;
  const emailW = CONTENT_WIDTH_DXA - phoneW;
  const contactTable = new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: phoneW, type: WidthType.DXA },
            margins: CELL_MARGINS,
            borders: { top: SOLID_BORDER, bottom: SOLID_BORDER, left: SOLID_BORDER, right: SOLID_BORDER },
            children: [
              labelParagraph("電話番号"),
              new Paragraph({ children: [textRun(personal.phone, { size: 18 })] }),
            ],
          }),
          new TableCell({
            width: { size: emailW, type: WidthType.DXA },
            margins: CELL_MARGINS,
            borders: { top: SOLID_BORDER, bottom: SOLID_BORDER, left: SOLID_BORDER, right: SOLID_BORDER },
            children: [
              labelParagraph("メールアドレス"),
              new Paragraph({
                children: [
                  new ExternalHyperlink({
                    link: `mailto:${personal.email}`,
                    children: [
                      new TextRun({
                        text: personal.email,
                        font: FONT_FAMILY,
                        size: 18,
                        color: "1D4ED8",
                        underline: {},
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const eduWorkRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      cantSplit: true,
      children: [
        headerCell("年", 1000),
        headerCell("月", 650),
        headerCell("学歴・職歴", CONTENT_WIDTH_DXA - 1650),
      ],
    }),
    historyRow("", "", "学　歴", { align: AlignmentType.CENTER, bold: true, shaded: true }),
    ...resume.education.map((e) => historyRow(String(e.year), String(e.month), e.description)),
    historyRow("", "", "職　歴", { align: AlignmentType.CENTER, bold: true, shaded: true }),
    ...(resume.workHistory.length === 0
      ? [historyRow("", "", "なし")]
      : [
          ...resume.workHistory.map((w) => historyRow(String(w.year), String(w.month), w.description)),
          ...(resume.currentlyEmployed ? [historyRow("", "", "現在に至る")] : []),
        ]),
    historyRow("", "", "以上", { align: AlignmentType.RIGHT }),
  ];

  const eduWorkTable = new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows: eduWorkRows,
  });

  const certRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      cantSplit: true,
      children: [
        headerCell("年", 1000),
        headerCell("月", 650),
        headerCell("免許・資格", CONTENT_WIDTH_DXA - 1650),
      ],
    }),
    ...(resume.certifications.length === 0
      ? [historyRow("", "", "特になし")]
      : [
          ...resume.certifications.map((c) => historyRow(String(c.year), String(c.month), c.name)),
          historyRow("", "", "以上", { align: AlignmentType.RIGHT }),
        ]),
  ];

  const certTable = new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows: certRows,
  });

  const page2Children: (Paragraph | Table)[] = [
    new Paragraph({ children: [new PageBreak()] }),
    certTable,
    new Paragraph({ spacing: { after: 140 }, children: [] }),
  ];

  const metaItems: Array<{ label: string; value: string }> = [];
  if (resume.commuteTime) metaItems.push({ label: "通勤時間", value: resume.commuteTime });
  if (resume.dependents) metaItems.push({ label: "扶養家族数（配偶者を除く）", value: resume.dependents });
  if (resume.spouse) metaItems.push({ label: "配偶者", value: resume.spouse });

  if (metaItems.length > 0) {
    const colW = Math.floor(CONTENT_WIDTH_DXA / metaItems.length);
    page2Children.push(
      new Table({
        width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        rows: [
          new TableRow({
            cantSplit: true,
            children: metaItems.map(
              (item) =>
                new TableCell({
                  width: { size: colW, type: WidthType.DXA },
                  margins: CELL_MARGINS,
                  borders: {
                    top: SOLID_BORDER,
                    bottom: SOLID_BORDER,
                    left: SOLID_BORDER,
                    right: SOLID_BORDER,
                  },
                  children: [
                    labelParagraph(item.label),
                    new Paragraph({ children: [textRun(item.value, { size: 18 })] }),
                  ],
                }),
            ),
          }),
        ],
      }),
    );
    page2Children.push(new Paragraph({ spacing: { after: 140 }, children: [] }));
  }

  page2Children.push(
    createBoxSection(
      resume.prSummary ? "志望動機" : "志望動機・自己PR・特技など",
      resume.motivation,
      resume.prSummary ? 1 : 2,
    ),
  );
  page2Children.push(new Paragraph({ spacing: { after: 140 }, children: [] }));

  if (resume.prSummary) {
    page2Children.push(createBoxSection("自己PR・強み", resume.prSummary, 1));
    page2Children.push(new Paragraph({ spacing: { after: 140 }, children: [] }));
  }

  page2Children.push(
    createBoxSection(
      "本人希望記入欄（特に給料・職種・勤務時間・勤務地・その他についての希望などがあれば記入）",
      resume.preferences,
      1,
    ),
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
        children: [
          headerBanner,
          new Paragraph({ spacing: { after: 100 }, children: [] }),
          personalInfoTable,
          new Paragraph({ spacing: { after: 100 }, children: [] }),
          contactTable,
          new Paragraph({ spacing: { after: 120 }, children: [] }),
          eduWorkTable,
          ...page2Children,
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}
