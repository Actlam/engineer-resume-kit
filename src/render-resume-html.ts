import {
  calculateAge,
  formatJapaneseDate,
  parseIsoDate,
  resolveFileNameLabel,
  type Profile,
} from "./schema.js";
import { escapeHtml, splitParagraphs, type LoadedImage } from "./html-utils.js";

export interface ResumeRenderOptions {
  readonly profile: Profile;
  readonly version: string;
  readonly photo?: LoadedImage | null;
}

function formatAmount(value: number | undefined): string {
  return value !== undefined ? String(value) : "";
}

export function renderResumeHtml({ profile, version, photo }: ResumeRenderOptions): string {
  const { personal, resume, meta } = profile;
  const age = calculateAge(personal.birthDate, meta.updatedDate);
  const birth = parseIsoDate(personal.birthDate);
  const birthLine = birth ? `${birth.year} 年 ${birth.month} 月 ${birth.day} 日` : personal.birthDate;
  const updatedFormatted = formatJapaneseDate(meta.updatedDate);
  const docTitle = `履歴書_${resolveFileNameLabel(profile)}_${version}`;

  const photoHtml = photo
    ? `<img src="${photo.dataUri}" alt="証明写真" class="photo-img" />`
    : `<div class="photo-placeholder">
         <div class="photo-placeholder-title">写真貼付欄</div>
         <div class="photo-placeholder-sub">縦40mm×横30mm</div>
       </div>`;

  // Adaptive density calculation to keep A4 1-page layout even with many history entries
  const hasSalary = resume.salary !== undefined;
  const eduCount = resume.education.length;
  const workCount = Math.max(resume.workHistory.length, 1);
  const certCount = resume.certifications.length;
  const certRowCount =
    hasSalary && eduCount + workCount >= 7 ? Math.max(2, certCount) : Math.max(4, certCount);
  const contentWeight = eduCount + workCount + certRowCount + (hasSalary ? 5 : 0);

  const densityClass =
    contentWeight >= 18
      ? "density-ultra-compact"
      : contentWeight >= 14
        ? "density-compact"
        : "density-normal";

  const eduBlankCount = contentWeight >= 14 ? 0 : eduCount <= 2 ? 2 : 1;
  const eduTotalRows = 1 + eduCount + eduBlankCount;

  const eduDataRowsHtml = resume.education
    .map(
      (edu, idx) => `<tr class="${idx === 0 ? "first-data-row" : "dotted-top-row"}">
          <td class="p-year">${edu.startYear}</td>
          <td class="p-month">${edu.startMonth}</td>
          <td class="p-tilde">～</td>
          <td class="p-year">${edu.endYear}</td>
          <td class="p-month">${edu.endMonth}</td>
          <td class="hist-detail"><div class="detail-flex"><span>${escapeHtml(edu.school)}</span><span class="detail-status">${escapeHtml(edu.status)}</span></div></td>
        </tr>`,
    )
    .join("\n");

  const eduBlankRowsHtml = Array.from({ length: eduBlankCount }, () => {
    return `<tr class="dotted-top-row">
          <td class="p-year">&nbsp;</td>
          <td class="p-month"></td>
          <td class="p-tilde">～</td>
          <td class="p-year"></td>
          <td class="p-month"></td>
          <td class="hist-detail"></td>
        </tr>`;
  }).join("\n");

  // Block 3: Work history rows + adaptive blank rows
  const workBlankCount = contentWeight >= 14 ? 0 : workCount <= 3 ? 2 : 1;
  const workTotalRows = 1 + workCount + workBlankCount;

  const workDataRowsHtml =
    resume.workHistory.length === 0
      ? `<tr class="first-data-row">
          <td class="p-year"></td>
          <td class="p-month"></td>
          <td class="p-tilde">～</td>
          <td class="p-year"></td>
          <td class="p-month"></td>
          <td class="hist-detail">なし</td>
        </tr>`
      : resume.workHistory
          .map((work, idx) => {
            const isCurrent = work.endYear === undefined || work.endMonth === undefined;
            const status = work.status ?? (isCurrent ? "現職" : "離職");
            const endCells = isCurrent
              ? `<td colspan="2" class="p-current">現在</td>`
              : `<td class="p-year">${work.endYear}</td><td class="p-month">${work.endMonth}</td>`;
            return `<tr class="${idx === 0 ? "first-data-row" : "dotted-top-row"}">
          <td class="p-year">${work.startYear}</td>
          <td class="p-month">${work.startMonth}</td>
          <td class="p-tilde">～</td>
          ${endCells}
          <td class="hist-detail"><div class="detail-flex"><span>${escapeHtml(work.company)}</span><span class="detail-status">${escapeHtml(status)}</span></div></td>
        </tr>`;
          })
          .join("\n");

  const workBlankRowsHtml = Array.from({ length: workBlankCount }, () => {
    return `<tr class="dotted-top-row">
          <td class="p-year">&nbsp;</td>
          <td class="p-month"></td>
          <td class="p-tilde">～</td>
          <td class="p-year"></td>
          <td class="p-month"></td>
          <td class="hist-detail"></td>
        </tr>`;
  }).join("\n");

  // Block 4: Salary (optional: hidden when resume.salary is omitted)
  const sal = resume.salary;
  const other0 = sal?.otherAllowances[0];
  const other1 = sal?.otherAllowances[1];
  const other2 = sal?.otherAllowances[2];

  const salaryBlockHtml = hasSalary
    ? `<!-- Block 4: Salary -->
  <table class="block-table sal-table block-gap">
    <colgroup>
      <col style="width: 5.2%;" />
      <col style="width: 35.8%;" />
      <col style="width: 35.8%;" />
      <col style="width: 23.2%;" />
    </colgroup>
    <tr>
      <th rowspan="5" class="v-label">年<br><br>収</th>
      <th class="gray-hdr">現職（退職時）の給与</th>
      <th class="gray-hdr">月収のうちの各種手当</th>
      <th class="gray-hdr">条件備考欄</th>
    </tr>
    <tr>
      <td class="sal-col-a sal-note">＊各種手当を含む（税込）</td>
      <td class="sal-col-b"><div class="sal-row-flex"><span>残業　手当</span><span><span class="sal-num">${escapeHtml(formatAmount(sal?.overtimeAllowance))}</span>万円</span></div></td>
      <td class="sal-col-c"><div class="sal-row-flex"><span>見込み残業</span><span><span class="sal-num" style="min-width: 7mm;">${escapeHtml(formatAmount(sal?.includedOvertimeHours))}</span>時間</span></div></td>
    </tr>
    <tr class="dotted-top-row">
      <td class="sal-col-a"><div class="sal-row-flex"><span>月収</span><span><span class="sal-num">${escapeHtml(formatAmount(sal?.monthly))}</span>万円</span></div></td>
      <td class="sal-col-b"><div class="sal-row-flex"><span>${escapeHtml(other0?.name ? `${other0.name}　手当` : "　　　手当")}</span><span><span class="sal-num">${escapeHtml(formatAmount(other0?.amount))}</span>万円</span></div></td>
      <td class="sal-col-c"></td>
    </tr>
    <tr class="dotted-top-row">
      <td class="sal-col-a"><div class="sal-row-flex"><span>年間賞与</span><span><span class="sal-num">${escapeHtml(formatAmount(sal?.annualBonus))}</span>万円</span></div></td>
      <td class="sal-col-b"><div class="sal-row-flex"><span>${escapeHtml(other1?.name ? `${other1.name}　手当` : "　　　手当")}</span><span><span class="sal-num">${escapeHtml(formatAmount(other1?.amount))}</span>万円</span></div></td>
      <td class="sal-col-c"></td>
    </tr>
    <tr class="dotted-top-row">
      <td class="sal-col-a"><div class="sal-row-flex"><span>年収</span><span><span class="sal-num">${escapeHtml(formatAmount(sal?.annualTotal))}</span>万円</span></div></td>
      <td class="sal-col-b"><div class="sal-row-flex"><span>${escapeHtml(other2?.name ? `${other2.name}　手当` : "　　　手当")}</span><span><span class="sal-num">${escapeHtml(formatAmount(other2?.amount))}</span>万円</span></div></td>
      <td class="sal-col-c"></td>
    </tr>
  </table>`
    : "";

  // Block 5: Certifications
  const certRowsHtml = Array.from({ length: certRowCount }, (_, idx) => {
    const cert = resume.certifications[idx];
    const rowClass = idx === 0 ? "first-data-row" : "dotted-top-row";
    if (!cert) {
      return `<tr class="${rowClass}">
          <td class="cert-year">&nbsp;</td>
          <td class="cert-month"></td>
          <td class="cert-name"></td>
        </tr>`;
    }
    return `<tr class="${rowClass}">
        <td class="cert-year">${cert.year}</td>
        <td class="cert-month">${cert.month}</td>
        <td class="cert-name">${escapeHtml(cert.name)}</td>
      </tr>`;
  }).join("\n");

  const remarksHtml = resume.remarks
    ? splitParagraphs(resume.remarks)
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join("")
    : "";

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
      color: #000000;
      background: #ffffff;
      font-family: "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Noto Sans CJK JP", sans-serif;
      font-size: 8.2pt;
      line-height: 1.35;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    a {
      color: #000000;
      text-decoration: none;
    }

    .doc-title {
      text-align: center;
      font-size: 14pt;
      font-weight: 700;
      letter-spacing: 0.25em;
      margin: 0 0 1.5mm 0;
      line-height: 1.2;
    }

    /* Block 1: Basic Info + Photo */
    .top-wrap {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 5mm;
      margin-bottom: 3.5mm;
    }

    .basic-col {
      flex: 1 1 auto;
      min-width: 0;
    }

    .date-above-table {
      text-align: right;
      font-size: 7.6pt;
      margin-bottom: 1mm;
    }

    .photo-col {
      flex: 0 0 30mm;
      display: flex;
      align-items: flex-end;
      justify-content: center;
    }

    .photo-img {
      width: 30mm;
      height: 40mm;
      object-fit: cover;
      border: 0.5pt solid #000000;
      display: block;
    }

    .photo-placeholder {
      width: 30mm;
      height: 40mm;
      border: 0.6pt dashed #000000;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      color: #444444;
      padding: 2mm;
    }

    .photo-placeholder-title {
      font-size: 7.5pt;
      margin-bottom: 1mm;
    }

    .photo-placeholder-sub {
      font-size: 6.6pt;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }

    .block-table {
      border: 0.5pt solid #000000;
    }

    .block-gap {
      margin-bottom: 3.5mm;
    }

    /* Basic Info Table (6 cols) */
    .basic-table td {
      padding: 1.3mm 2mm;
      vertical-align: middle;
      border-bottom: 0.5pt solid #000000;
      font-size: 8pt;
      overflow-wrap: break-word;
    }

    .basic-table tr:last-child td {
      border-bottom: none;
    }

    .b-lbl {
      font-size: 7.2pt;
      text-align: center;
      border-right: 0.5pt dotted #000000;
      white-space: nowrap;
    }

    .b-dotted-bottom {
      border-bottom: 0.5pt dotted #000000 !important;
    }

    .b-solid-left {
      border-left: 0.5pt solid #000000;
    }

    .b-phone-val {
      white-space: nowrap;
      font-size: 7.8pt;
    }

    .b-center-hdr {
      font-size: 7.2pt;
      text-align: center;
      border-left: 0.5pt solid #000000;
      border-bottom: 0.5pt solid #000000;
    }

    .b-name-val {
      font-size: 13pt;
      font-weight: 700;
      letter-spacing: 0.05em;
      padding: 2mm 2.2mm !important;
    }

    .b-gender-val {
      text-align: center;
      border-left: 0.5pt solid #000000;
      font-size: 8.5pt;
    }

    .b-birth-val {
      border-left: 0.5pt solid #000000;
      vertical-align: top !important;
      padding: 1.4mm 2mm !important;
    }

    .birth-date-line {
      font-size: 8pt;
    }

    .birth-age-line {
      text-align: right;
      font-size: 7.8pt;
      margin-top: 1.4mm;
    }

    .b-email-cell {
      border-left: 0.5pt solid #000000;
      vertical-align: top !important;
      padding: 1mm 2mm !important;
    }

    .b-email-lbl {
      font-size: 6.8pt;
      margin-bottom: 0.5mm;
    }

    .b-email-val {
      font-size: 7.5pt;
      word-break: break-all;
    }

    /* Block 2: Desired Location */
    .loc-table td {
      padding: 1.6mm 2.2mm;
      font-size: 8.2pt;
      vertical-align: middle;
    }

    .loc-lbl {
      width: 14%;
      font-size: 7.5pt;
      text-align: center;
      border-right: 0.5pt dotted #000000;
    }

    .loc-val {
      width: 56%;
      border-right: 0.5pt dotted #000000;
    }

    .loc-note {
      width: 30%;
    }

    /* Shared vertical label column & gray headers */
    .v-label {
      width: 5.2%;
      text-align: center;
      vertical-align: middle;
      font-size: 7.8pt;
      font-weight: 700;
      line-height: 1.5;
      border-right: 0.5pt solid #000000;
      padding: 1mm 0.5mm;
    }

    .gray-hdr {
      background: #eaeaea;
      font-size: 7.6pt;
      font-weight: 700;
      text-align: center;
      padding: 1.3mm 2mm;
      border-bottom: 0.5pt solid #000000;
    }

    .gray-hdr-left {
      text-align: left;
      padding-left: 2.5mm;
    }

    /* Block 3: Education & Work History */
    .hist-table td,
    .hist-table th {
      font-size: 8pt;
    }

    .hist-section-divider td,
    .hist-section-divider th {
      border-top: 0.5pt solid #000000;
    }

    .hist-table tr.dotted-top-row td {
      border-top: 0.5pt dotted #000000;
    }

    .p-year {
      width: 6.4%;
      text-align: center;
      padding: 1.25mm 0.8mm;
      border-right: 0.5pt dotted #000000;
    }

    .p-month {
      width: 3.8%;
      text-align: center;
      padding: 1.25mm 0.5mm;
      border-right: 0.5pt dotted #000000;
    }

    .p-tilde {
      width: 3.0%;
      text-align: center;
      padding: 1.25mm 0.3mm;
      border-right: 0.5pt dotted #000000;
    }

    .p-current {
      text-align: center;
      padding: 1.25mm 0.8mm;
      border-right: 0.5pt solid #000000;
    }

    .hist-table td.p-month:nth-of-type(5) {
      border-right: 0.5pt solid #000000;
    }

    .hist-table tr td:last-child {
      border-left: 0.5pt solid #000000;
    }

    .hist-hdr-period {
      border-right: 0.5pt solid #000000;
    }

    .hist-detail {
      width: 71.4%;
      padding: 1.25mm 2.4mm;
      text-align: left;
    }

    .detail-flex {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 2mm;
    }

    .detail-status {
      white-space: nowrap;
      flex-shrink: 0;
    }

    /* Block 4: Salary */
    .sal-table th {
      border-right: 0.5pt solid #000000;
    }

    .sal-table th:last-child {
      border-right: none;
    }

    .sal-table td {
      padding: 1.2mm 2.2mm;
      font-size: 7.9pt;
      vertical-align: middle;
    }

    .sal-table tr.dotted-top-row td {
      border-top: 0.5pt dotted #000000;
    }

    .sal-col-a {
      width: 35.8%;
      border-right: 0.5pt solid #000000;
    }

    .sal-col-b {
      width: 35.8%;
      border-right: 0.5pt solid #000000;
    }

    .sal-col-c {
      width: 23.2%;
    }

    .sal-row-flex {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 2mm;
    }

    .sal-note {
      font-size: 7.1pt;
    }

    .sal-num {
      display: inline-block;
      min-width: 11mm;
      text-align: right;
      margin-right: 1mm;
    }

    /* Block 5: Certifications */
    .cert-hdr-ym {
      width: 14.8%;
      border-right: 0.5pt solid #000000;
    }

    .cert-year {
      width: 8.8%;
      text-align: center;
      padding: 1.25mm 1mm;
      border-right: 0.5pt dotted #000000;
    }

    .cert-month {
      width: 6.0%;
      text-align: center;
      padding: 1.25mm 1mm;
      border-right: 0.5pt solid #000000;
    }

    .cert-name {
      width: 80.0%;
      padding: 1.25mm 2.4mm;
      text-align: left;
    }

    .cert-table tr.dotted-top-row td {
      border-top: 0.5pt dotted #000000;
    }

    /* Block 6: Remarks */
    .remarks-body {
      padding: 2mm 2.6mm;
      min-height: 20mm;
      vertical-align: top;
      text-align: left;
      font-size: 8.1pt;
      line-height: 1.45;
    }

    .remarks-body p {
      margin: 0 0 1.2mm 0;
    }

    .remarks-body p:last-child {
      margin-bottom: 0;
    }

    /* Adaptive compact density for candidates with extensive work/education history */
    body.density-compact .top-wrap,
    body.density-compact .block-gap {
      margin-bottom: 2.2mm;
    }

    body.density-compact .basic-table td,
    body.density-compact .loc-table td,
    body.density-compact .p-year,
    body.density-compact .p-month,
    body.density-compact .p-tilde,
    body.density-compact .p-current,
    body.density-compact .hist-detail,
    body.density-compact .sal-table td,
    body.density-compact .cert-year,
    body.density-compact .cert-month,
    body.density-compact .cert-name {
      padding-top: 0.9mm;
      padding-bottom: 0.9mm;
    }

    body.density-compact .gray-hdr {
      padding-top: 0.95mm;
      padding-bottom: 0.95mm;
    }

    body.density-compact .remarks-body {
      min-height: 13mm;
      padding-top: 1.5mm;
      padding-bottom: 1.5mm;
    }

    body.density-ultra-compact {
      font-size: 7.8pt;
      line-height: 1.25;
    }

    body.density-ultra-compact .doc-title {
      font-size: 13pt;
      margin-bottom: 1mm;
    }

    body.density-ultra-compact .top-wrap,
    body.density-ultra-compact .block-gap {
      margin-bottom: 1.5mm;
    }

    body.density-ultra-compact .basic-table td,
    body.density-ultra-compact .loc-table td,
    body.density-ultra-compact .p-year,
    body.density-ultra-compact .p-month,
    body.density-ultra-compact .p-tilde,
    body.density-ultra-compact .p-current,
    body.density-ultra-compact .hist-detail,
    body.density-ultra-compact .sal-table td,
    body.density-ultra-compact .cert-year,
    body.density-ultra-compact .cert-month,
    body.density-ultra-compact .cert-name {
      padding-top: 0.65mm;
      padding-bottom: 0.65mm;
    }

    body.density-ultra-compact .gray-hdr {
      padding-top: 0.75mm;
      padding-bottom: 0.75mm;
    }

    body.density-ultra-compact .remarks-body {
      min-height: 10mm;
      padding-top: 1.2mm;
      padding-bottom: 1.2mm;
    }
  </style>
</head>
<body class="${densityClass}">
  <h1 class="doc-title">履歴書</h1>

  <!-- Block 1: Basic Info + Photo -->
  <div class="top-wrap">
    <div class="basic-col">
      <div class="date-above-table">${escapeHtml(updatedFormatted)}</div>
      <table class="block-table basic-table">
        <colgroup>
          <col style="width: 12%;" />
          <col style="width: 26%;" />
          <col style="width: 8%;" />
          <col style="width: 22%;" />
          <col style="width: 10.5%;" />
          <col style="width: 21.5%;" />
        </colgroup>
        <tr>
          <td class="b-lbl b-dotted-bottom">ふりがな</td>
          <td class="b-dotted-bottom">${escapeHtml(personal.furigana)}</td>
          <td class="b-center-hdr">性別</td>
          <td class="b-center-hdr">生年月日</td>
          <td class="b-lbl b-solid-left">電話番号</td>
          <td class="b-phone-val">${escapeHtml(personal.phone)}</td>
        </tr>
        <tr>
          <td class="b-lbl">氏名</td>
          <td class="b-name-val">${escapeHtml(personal.fullName)}</td>
          <td class="b-gender-val">${escapeHtml(personal.gender ?? "")}</td>
          <td class="b-birth-val">
            <div class="birth-date-line">${escapeHtml(birthLine)}</div>
            <div class="birth-age-line">満 ${age} 歳</div>
          </td>
          <td colspan="2" class="b-email-cell">
            <div class="b-email-lbl">Email</div>
            <div class="b-email-val"><a href="mailto:${escapeHtml(personal.email)}">${escapeHtml(personal.email)}</a></div>
          </td>
        </tr>
        <tr>
          <td class="b-lbl b-dotted-bottom">ふりがな</td>
          <td colspan="5" class="b-dotted-bottom">${escapeHtml(personal.addressFurigana)}</td>
        </tr>
        <tr>
          <td class="b-lbl">現住所</td>
          <td colspan="5">
            <div>〒 ${escapeHtml(personal.postalCode)}</div>
            <div>${escapeHtml(personal.address)}</div>
          </td>
        </tr>
        <tr>
          <td class="b-lbl">最寄り駅</td>
          <td colspan="5">${escapeHtml(personal.nearestStation ?? "")}</td>
        </tr>
      </table>
    </div>
    <div class="photo-col">
      ${photoHtml}
    </div>
  </div>

  <!-- Block 2: Desired Location -->
  <table class="block-table loc-table block-gap">
    <tr>
      <td class="loc-lbl">希望勤務地</td>
      <td class="loc-val">${escapeHtml(resume.desiredLocation?.location ?? "")}</td>
      <td class="loc-note">${escapeHtml(resume.desiredLocation?.note ?? "")}</td>
    </tr>
  </table>

  <!-- Block 3: Education & Work History -->
  <table class="block-table hist-table block-gap">
    <colgroup>
      <col style="width: 5.2%;" />
      <col style="width: 6.4%;" />
      <col style="width: 3.8%;" />
      <col style="width: 3.0%;" />
      <col style="width: 6.4%;" />
      <col style="width: 3.8%;" />
      <col style="width: 71.4%;" />
    </colgroup>
    <tr>
      <th rowspan="${eduTotalRows}" class="v-label">学<br><br>歴</th>
      <th colspan="5" class="gray-hdr hist-hdr-period">期間</th>
      <th class="gray-hdr">学校名・学部・学科</th>
    </tr>
    ${eduDataRowsHtml}
    ${eduBlankRowsHtml}
    <tr class="hist-section-divider">
      <th rowspan="${workTotalRows}" class="v-label">職<br><br>歴</th>
      <th colspan="5" class="gray-hdr hist-hdr-period">期間</th>
      <th class="gray-hdr">会社名・部署名</th>
    </tr>
    ${workDataRowsHtml}
    ${workBlankRowsHtml}
  </table>

  ${salaryBlockHtml}

  <!-- Block 5: Certifications -->
  <table class="block-table cert-table block-gap">
    <colgroup>
      <col style="width: 5.2%;" />
      <col style="width: 8.8%;" />
      <col style="width: 6.0%;" />
      <col style="width: 80.0%;" />
    </colgroup>
    <tr>
      <th rowspan="${1 + certRowCount}" class="v-label">資<br>格<br>・<br>免<br>許</th>
      <th colspan="2" class="gray-hdr cert-hdr-ym">取得年月</th>
      <th class="gray-hdr">資格名</th>
    </tr>
    ${certRowsHtml}
  </table>

  <!-- Block 6: Remarks -->
  <table class="block-table">
    <tr>
      <th class="gray-hdr gray-hdr-left">備考欄</th>
    </tr>
    <tr>
      <td class="remarks-body">${remarksHtml || "&nbsp;"}</td>
    </tr>
  </table>
</body>
</html>
`;
}
