import {
  calculateAge,
  formatJapaneseDate,
  resolveFileNameLabel,
  type Profile,
} from "./schema.js";
import { escapeHtml, splitParagraphs, type LoadedImage } from "./html-utils.js";

export interface ResumeRenderOptions {
  readonly profile: Profile;
  readonly version: string;
  readonly photo?: LoadedImage | null;
}

interface HistoryTableRow {
  readonly kind: "section" | "entry" | "closing" | "empty";
  readonly year?: string;
  readonly month?: string;
  readonly text: string;
}

function buildEducationWorkRows(profile: Profile): HistoryTableRow[] {
  const rows: HistoryTableRow[] = [];

  rows.push({ kind: "section", text: "学　歴" });
  for (const item of profile.resume.education) {
    rows.push({
      kind: "entry",
      year: String(item.year),
      month: String(item.month),
      text: item.description,
    });
  }

  rows.push({ kind: "section", text: "職　歴" });
  if (profile.resume.workHistory.length === 0) {
    rows.push({ kind: "entry", year: "", month: "", text: "なし" });
  } else {
    for (const item of profile.resume.workHistory) {
      rows.push({
        kind: "entry",
        year: String(item.year),
        month: String(item.month),
        text: item.description,
      });
    }
    if (profile.resume.currentlyEmployed) {
      rows.push({ kind: "entry", year: "", month: "", text: "現在に至る" });
    }
  }
  rows.push({ kind: "closing", text: "以上" });

  // Pad to keep Page 1 visually balanced like a JIS A4 resume without overflowing
  const targetRows = Math.max(15, rows.length);
  while (rows.length < targetRows) {
    rows.push({ kind: "empty", text: "" });
  }

  return rows;
}

function buildCertificationRows(profile: Profile): HistoryTableRow[] {
  const rows: HistoryTableRow[] = [];
  if (profile.resume.certifications.length === 0) {
    rows.push({ kind: "entry", year: "", month: "", text: "特になし" });
  } else {
    for (const cert of profile.resume.certifications) {
      rows.push({
        kind: "entry",
        year: String(cert.year),
        month: String(cert.month),
        text: cert.name,
      });
    }
    rows.push({ kind: "closing", text: "以上" });
  }

  const targetRows = Math.max(6, rows.length);
  while (rows.length < targetRows) {
    rows.push({ kind: "empty", text: "" });
  }
  return rows;
}

function renderHistoryRow(row: HistoryTableRow): string {
  switch (row.kind) {
    case "section":
      return `<tr><td class="col-year"></td><td class="col-month"></td><td class="col-desc cell-center-bold">${escapeHtml(row.text)}</td></tr>`;
    case "entry":
      return `<tr><td class="col-year">${escapeHtml(row.year ?? "")}</td><td class="col-month">${escapeHtml(row.month ?? "")}</td><td class="col-desc">${escapeHtml(row.text)}</td></tr>`;
    case "closing":
      return `<tr><td class="col-year"></td><td class="col-month"></td><td class="col-desc cell-right">${escapeHtml(row.text)}</td></tr>`;
    case "empty":
      return `<tr><td class="col-year">&nbsp;</td><td class="col-month"></td><td class="col-desc"></td></tr>`;
    default: {
      const _exhaustive: never = row.kind;
      return _exhaustive;
    }
  }
}

export function renderResumeHtml({ profile, version, photo }: ResumeRenderOptions): string {
  const { personal, resume, meta } = profile;
  const age = calculateAge(personal.birthDate, meta.updatedDate);
  const birthFormatted = formatJapaneseDate(personal.birthDate);
  const updatedFormatted = formatJapaneseDate(meta.updatedDate);
  const docTitle = `履歴書_${resolveFileNameLabel(profile)}_${version}`;

  const historyRows = buildEducationWorkRows(profile);
  const certRows = buildCertificationRows(profile);

  const photoHtml = photo
    ? `<img src="${photo.dataUri}" alt="証明写真" class="photo-img" />`
    : `<div class="photo-placeholder">
         <div class="photo-placeholder-title">写真を貼る位置</div>
         <div class="photo-placeholder-sub">縦 40mm × 横 30mm</div>
       </div>`;

  const genderHtml = personal.gender
    ? `<div class="gender-cell"><div class="field-label">性別</div><div class="gender-value">${escapeHtml(personal.gender)}</div></div>`
    : "";

  const metaBoxes: Array<{ label: string; value: string }> = [];
  if (resume.commuteTime) metaBoxes.push({ label: "通勤時間", value: resume.commuteTime });
  if (resume.dependents) metaBoxes.push({ label: "扶養家族数（配偶者を除く）", value: resume.dependents });
  if (resume.spouse) metaBoxes.push({ label: "配偶者", value: resume.spouse });

  const metaStripHtml =
    metaBoxes.length > 0
      ? `<table class="meta-strip"><tr>${metaBoxes
          .map(
            (box) =>
              `<td><div class="field-label">${escapeHtml(box.label)}</div><div class="meta-strip-value">${escapeHtml(box.value)}</div></td>`,
          )
          .join("")}</tr></table>`
      : "";

  const motivationParagraphs = splitParagraphs(resume.motivation)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("");

  const prParagraphs = resume.prSummary
    ? splitParagraphs(resume.prSummary)
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join("")
    : "";

  const preferencesParagraphs = splitParagraphs(resume.preferences)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("");

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 14mm 12mm 14mm;
    }

    * {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      color: #111827;
      font-family: "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Yu Gothic", "Meiryo", "Noto Sans CJK JP", "Noto Sans JP", sans-serif;
      font-size: 9.2pt;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .page {
      width: 100%;
    }

    .page-break {
      page-break-before: always;
      break-before: page;
    }

    .header-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 4mm;
    }

    .doc-title {
      font-size: 16pt;
      font-weight: 700;
      letter-spacing: 0.45em;
      margin: 0;
    }

    .doc-date {
      font-size: 9pt;
      color: #374151;
    }

    .top-grid {
      display: flex;
      gap: 4mm;
      align-items: stretch;
      margin-bottom: 3.5mm;
    }

    .personal-main {
      flex: 1 1 auto;
      border: 1.2px solid #1f2937;
    }

    .photo-box-wrap {
      flex: 0 0 32mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
      padding-top: 1mm;
    }

    .photo-img {
      width: 30mm;
      height: 40mm;
      object-fit: cover;
      border: 1px solid #374151;
      display: block;
    }

    .photo-placeholder {
      width: 30mm;
      height: 40mm;
      border: 1px dashed #6b7280;
      background: #f9fafb;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      color: #6b7280;
      padding: 2mm;
    }

    .photo-placeholder-title {
      font-size: 7.5pt;
      font-weight: 600;
      margin-bottom: 1.5mm;
    }

    .photo-placeholder-sub {
      font-size: 6.8pt;
    }

    .field-row {
      border-bottom: 0.8px solid #374151;
      padding: 1.6mm 2.8mm;
    }

    .field-row:last-child {
      border-bottom: none;
    }

    .field-row-dashed {
      border-bottom: 0.8px dashed #9ca3af;
      padding: 1.2mm 2.8mm;
    }

    .field-label {
      font-size: 7.2pt;
      color: #4b5563;
      line-height: 1.2;
      margin-bottom: 0.6mm;
    }

    .furigana-value {
      font-size: 8.2pt;
      color: #1f2937;
    }

    .name-value {
      font-size: 14.5pt;
      font-weight: 700;
      letter-spacing: 0.08em;
      padding: 1mm 0;
    }

    .birth-gender-row {
      display: flex;
      border-bottom: 0.8px solid #374151;
    }

    .birth-cell {
      flex: 1 1 auto;
      padding: 1.8mm 2.8mm;
    }

    .gender-cell {
      flex: 0 0 26mm;
      border-left: 0.8px solid #374151;
      padding: 1.8mm 2.4mm;
      text-align: center;
    }

    .gender-value {
      font-size: 9pt;
      margin-top: 0.6mm;
    }

    .contact-table {
      width: 100%;
      border-collapse: collapse;
      border: 1.2px solid #1f2937;
      margin-bottom: 4mm;
      table-layout: fixed;
    }

    .contact-table td {
      border: 0.8px solid #374151;
      padding: 1.6mm 2.8mm;
      vertical-align: top;
    }

    .contact-value {
      font-size: 9.2pt;
      word-break: break-all;
    }

    .contact-table a {
      color: #1d4ed8;
      text-decoration: none;
    }

    .jis-table {
      width: 100%;
      border-collapse: collapse;
      border: 1.2px solid #1f2937;
      table-layout: fixed;
    }

    .jis-table th {
      background: #f3f4f6;
      border: 0.8px solid #374151;
      padding: 1.6mm 2mm;
      font-size: 8.5pt;
      font-weight: 700;
      text-align: center;
    }

    .jis-table td {
      border: 0.8px solid #374151;
      padding: 1.55mm 2.4mm;
      font-size: 9pt;
      line-height: 1.35;
      vertical-align: middle;
    }

    .col-year {
      width: 17mm;
      text-align: center;
    }

    .col-month {
      width: 11mm;
      text-align: center;
    }

    .col-desc {
      text-align: left;
    }

    .cell-center-bold {
      text-align: center;
      font-weight: 700;
      letter-spacing: 0.3em;
      background: #f9fafb;
    }

    .cell-right {
      text-align: right;
      padding-right: 5mm;
    }

    .section-gap {
      margin-bottom: 4.5mm;
    }

    .meta-strip {
      width: 100%;
      border-collapse: collapse;
      border: 1.2px solid #1f2937;
      margin-bottom: 4.5mm;
      table-layout: fixed;
    }

    .meta-strip td {
      border: 0.8px solid #374151;
      padding: 1.8mm 2.8mm;
      vertical-align: top;
    }

    .meta-strip-value {
      font-size: 9.2pt;
      margin-top: 0.5mm;
    }

    .box-section {
      border: 1.2px solid #1f2937;
      margin-bottom: 4.5mm;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .box-header {
      background: #f3f4f6;
      border-bottom: 0.8px solid #374151;
      padding: 1.6mm 2.8mm;
      font-size: 8.6pt;
      font-weight: 700;
    }

    .box-body {
      padding: 3.2mm 3.6mm;
      min-height: 52mm;
      font-size: 9.2pt;
      line-height: 1.6;
      text-align: left;
    }

    .box-body-compact {
      min-height: 36mm;
    }

    .box-body p {
      margin: 0 0 2.5mm 0;
    }

    .box-body p:last-child {
      margin-bottom: 0;
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="header-row">
      <h1 class="doc-title">履歴書</h1>
      <div class="doc-date">${escapeHtml(updatedFormatted)}現在</div>
    </div>

    <div class="top-grid">
      <div class="personal-main">
        <div class="field-row-dashed">
          <div class="field-label">ふりがな</div>
          <div class="furigana-value">${escapeHtml(personal.furigana)}</div>
        </div>
        <div class="field-row">
          <div class="field-label">氏名</div>
          <div class="name-value">${escapeHtml(personal.fullName)}</div>
        </div>
        <div class="birth-gender-row">
          <div class="birth-cell">
            <div class="field-label">生年月日</div>
            <div>${escapeHtml(birthFormatted)}生（満 ${age} 歳）</div>
          </div>
          ${genderHtml}
        </div>
        <div class="field-row-dashed">
          <div class="field-label">ふりがな</div>
          <div class="furigana-value">${escapeHtml(personal.addressFurigana)}</div>
        </div>
        <div class="field-row">
          <div class="field-label">現住所</div>
          <div>〒${escapeHtml(personal.postalCode)}</div>
          <div>${escapeHtml(personal.address)}</div>
        </div>
      </div>

      <div class="photo-box-wrap">
        ${photoHtml}
      </div>
    </div>

    <table class="contact-table">
      <tr>
        <td style="width: 40%;">
          <div class="field-label">電話番号</div>
          <div class="contact-value">${escapeHtml(personal.phone)}</div>
        </td>
        <td style="width: 60%;">
          <div class="field-label">メールアドレス</div>
          <div class="contact-value"><a href="mailto:${escapeHtml(personal.email)}">${escapeHtml(personal.email)}</a></div>
        </td>
      </tr>
    </table>

    <table class="jis-table">
      <thead>
        <tr>
          <th class="col-year">年</th>
          <th class="col-month">月</th>
          <th class="col-desc">学歴・職歴</th>
        </tr>
      </thead>
      <tbody>
        ${historyRows.map(renderHistoryRow).join("\n        ")}
      </tbody>
    </table>
  </div>

  <div class="page page-break">
    <table class="jis-table section-gap">
      <thead>
        <tr>
          <th class="col-year">年</th>
          <th class="col-month">月</th>
          <th class="col-desc">免許・資格</th>
        </tr>
      </thead>
      <tbody>
        ${certRows.map(renderHistoryRow).join("\n        ")}
      </tbody>
    </table>

    ${metaStripHtml}

    <div class="box-section">
      <div class="box-header">${resume.prSummary ? "志望動機" : "志望動機・自己PR・特技など"}</div>
      <div class="box-body${resume.prSummary ? " box-body-compact" : ""}">
        ${motivationParagraphs}
      </div>
    </div>

    ${
      resume.prSummary
        ? `<div class="box-section">
      <div class="box-header">自己PR・強み</div>
      <div class="box-body box-body-compact">
        ${prParagraphs}
      </div>
    </div>`
        : ""
    }

    <div class="box-section">
      <div class="box-header">本人希望記入欄（特に給料・職種・勤務時間・勤務地・その他についての希望などがあれば記入）</div>
      <div class="box-body box-body-compact">
        ${preferencesParagraphs}
      </div>
    </div>
  </div>
</body>
</html>
`;
}
