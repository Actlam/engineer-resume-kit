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
import { escapeHtml, renderLinesWithBr, splitParagraphs } from "./html-utils.js";

export interface CvRenderOptions {
  readonly profile: Profile;
  readonly version: string;
}

function renderPlainLines(items: readonly string[]): string {
  return items.map((item) => `<div>${escapeHtml(item)}</div>`).join("");
}

function renderProjectsSection(projects: readonly ProjectEntry[]): string {
  if (projects.length === 0) return "";

  const rowsHtml = projects
    .map((project) => {
      const [startLine, tildeLine, endLine] = formatPeriodLines(project.period);

      const topicsHtml = project.topics
        .map(
          (topic) => `<div class="topic-block">
              <div class="topic-heading">■${escapeHtml(topic.heading)}</div>
              <p class="topic-body">${escapeHtml(topic.body)}</p>
            </div>`,
        )
        .join("");

      const linksHtml =
        project.links.length > 0
          ? `<div class="cell-links">${project.links
              .map(
                (link) =>
                  `<div>${escapeHtml(link.label)}：<a href="${escapeHtml(link.url)}">${escapeHtml(link.url)}</a></div>`,
              )
              .join("")}</div>`
          : "";

      return `<tr>
          <td class="col-period">${escapeHtml(startLine)}<br>${escapeHtml(tildeLine)}<br>${escapeHtml(endLine)}</td>
          <td class="col-main">
            <div class="item-title">${escapeHtml(project.title)}</div>
            <p class="item-overview">${escapeHtml(project.overview)}</p>
            ${topicsHtml}
            ${linksHtml}
          </td>
          <td class="col-scope">${renderPlainLines(project.scope)}</td>
          <td class="col-tech">${renderPlainLines(project.techStack)}</td>
          <td class="col-role">${renderLinesWithBr(project.roleAndTeam)}</td>
        </tr>`;
    })
    .join("\n");

  return `<section class="cv-section">
      <h2>■個人開発・業務改善実績</h2>
      <table class="five-col-table">
        <colgroup>
          <col class="col-period" />
          <col class="col-main" />
          <col class="col-scope" />
          <col class="col-tech" />
          <col class="col-role" />
        </colgroup>
        <thead>
          <tr>
            <th>担当期間</th>
            <th>担当領域・概要</th>
            <th>担当業務</th>
            <th>環境・言語</th>
            <th>役割・規模</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </section>`;
}

function renderExperiencesSection(
  experiences: readonly ExperienceEntry[],
  isCareerChange: boolean,
): string {
  const sectionHeading = isCareerChange ? "■職務経歴" : "■開発経歴・部門運営";

  const blocksHtml = experiences
    .map((exp) => {
      const companyTitle = `${exp.company}（${exp.employmentType}）　${formatPeriodInline(exp.period)}`;
      const workLineHtml = exp.workOverview
        ? `<div class="company-desc">【業務内容】${escapeHtml(exp.workOverview)}</div>`
        : "";

      const rowsHtml = exp.engagements
        .map((eng) => {
          const [startLine, tildeLine, endLine] = formatPeriodLines(eng.period);
          const topicsHtml = eng.topics
            .map(
              (topic) => `<div class="topic-block">
                  <div class="topic-heading">■${escapeHtml(topic.heading)}</div>
                  <p class="topic-body">${escapeHtml(topic.body)}</p>
                </div>`,
            )
            .join("");

          const linksHtml =
            eng.links.length > 0
              ? `<div class="cell-links">${eng.links
                  .map(
                    (link) =>
                      `<div>${escapeHtml(link.label)}：<a href="${escapeHtml(link.url)}">${escapeHtml(link.url)}</a></div>`,
                  )
                  .join("")}</div>`
              : "";

          return `<tr>
              <td class="col-period">${escapeHtml(startLine)}<br>${escapeHtml(tildeLine)}<br>${escapeHtml(endLine)}</td>
              <td class="col-main">
                <div class="item-title">${escapeHtml(eng.title)}</div>
                <p class="item-overview">${escapeHtml(eng.overview)}</p>
                ${topicsHtml}
                ${linksHtml}
              </td>
              <td class="col-scope">${renderPlainLines(eng.scope)}</td>
              <td class="col-tech">${renderPlainLines(eng.techStack)}</td>
              <td class="col-role">${renderLinesWithBr(eng.roleAndTeam)}</td>
            </tr>`;
        })
        .join("\n");

      return `<div class="company-block">
          <div class="company-header-group">
            <div class="company-heading">${escapeHtml(companyTitle)}</div>
            <div class="company-desc">【事業内容】${escapeHtml(exp.businessDescription)}</div>
            ${workLineHtml}
          </div>
          <table class="five-col-table">
            <colgroup>
              <col class="col-period" />
              <col class="col-main" />
              <col class="col-scope" />
              <col class="col-tech" />
              <col class="col-role" />
            </colgroup>
            <thead>
              <tr>
                <th>担当期間</th>
                <th>担当領域・概要</th>
                <th>担当業務</th>
                <th>環境・言語</th>
                <th>役割・規模</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>`;
    })
    .join("\n");

  return `<section class="cv-section">
      <h2>${escapeHtml(sectionHeading)}</h2>
      ${blocksHtml}
    </section>`;
}

export function renderCvHtml({ profile, version }: CvRenderOptions): string {
  const { meta, personal, cv } = profile;
  const isCareerChange = meta.mode === "career-change";
  const updatedFormatted = formatJapaneseDate(meta.updatedDate);
  const docTitle = `職務経歴書_${resolveFileNameLabel(profile)}_${version}`;
  const overviewRows = resolveCareerOverviewRows(profile);

  const personalLinksHtml =
    personal.links.length > 0
      ? personal.links
          .map(
            (link) =>
              `<div class="doc-meta-link">${escapeHtml(link.label)}：<a href="${escapeHtml(link.url)}">${escapeHtml(link.url)}</a></div>`,
          )
          .join("\n      ")
      : "";

  const summaryHtml = splitParagraphs(cv.summary)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("");

  const overviewRowsHtml = overviewRows
    .map(
      (row) => `<tr>
          <td class="overview-period">${escapeHtml(row.period)}</td>
          <td class="overview-desc">${escapeHtml(row.description)}</td>
        </tr>`,
    )
    .join("\n");

  const skillRowsHtml = cv.skillMatrix
    .map(
      (row) => `<tr>
          <td class="skill-tech">${escapeHtml(row.tech)}</td>
          <td class="skill-years">${escapeHtml(row.years)}</td>
          <td class="skill-level">${escapeHtml(row.level)}</td>
        </tr>`,
    )
    .join("\n");

  const projectsHtml = renderProjectsSection(cv.projects);
  const experiencesHtml = renderExperiencesSection(cv.experiences, isCareerChange);

  const orderedDetailSections = isCareerChange
    ? `${projectsHtml}\n${experiencesHtml}`
    : `${experiencesHtml}\n${projectsHtml}`;

  const strengthsHtml =
    cv.strengths.length > 0
      ? `<section class="cv-section">
      <h2>■得意分野・経験</h2>
      <div class="strengths-list">
        ${cv.strengths.map((item) => `<div class="strength-item">・${escapeHtml(item)}</div>`).join("\n        ")}
      </div>
    </section>`
      : "";

  const selfPrHtml = cv.selfPr
    .map(
      (item) => `<div class="self-pr-item">
          <div class="self-pr-title">${escapeHtml(item.title)}</div>
          ${splitParagraphs(item.body)
            .map((p) => `<p>${escapeHtml(p)}</p>`)
            .join("")}
        </div>`,
    )
    .join("\n");

  const outputsHeading = isCareerChange ? "■技術記事・アウトプット" : "■登壇・技術記事";
  const outputsHtml =
    cv.outputs.length > 0
      ? `<section class="cv-section">
      <h2>${escapeHtml(outputsHeading)}</h2>
      <div class="output-links">
        ${cv.outputs
          .map(
            (item) =>
              `<div class="output-link-row"><a href="${escapeHtml(item.url)}">${escapeHtml(item.title)}</a></div>`,
          )
          .join("\n        ")}
      </div>
    </section>`
      : "";

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 18mm 17.5mm 18mm 17.5mm;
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
      font-size: 9pt;
      line-height: 1.38;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    a {
      color: #1f4e79;
      text-decoration: underline;
      text-underline-offset: 2px;
      word-break: break-all;
    }

    .doc-title {
      text-align: center;
      font-size: 14pt;
      font-weight: 700;
      color: #000000;
      margin: 0 0 2.5mm 0;
      line-height: 1.3;
    }

    .doc-meta-right {
      text-align: right;
      font-size: 10pt;
      font-weight: 400;
      color: #000000;
      line-height: 1.5;
      margin-bottom: 4.5mm;
    }

    .doc-meta-link {
      font-size: 8.5pt;
      line-height: 1.4;
      overflow-wrap: anywhere;
    }

    .cv-section {
      margin-bottom: 4.2mm;
    }

    h2 {
      font-size: 10.5pt;
      font-weight: 700;
      color: #000000;
      margin: 0 0 1.8mm 0;
      padding: 0;
      background: none;
      border: none;
      break-after: avoid;
      page-break-after: avoid;
    }

    .summary-box p {
      margin: 0 0 2.2mm 0;
      font-size: 9pt;
      line-height: 1.48;
      text-align: left;
    }

    .summary-box p:last-child {
      margin-bottom: 0;
    }

    /* ■職務経歴　概略（ヘッダー行なしの2列テーブル） */
    .overview-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      border: 0.5pt solid #000000;
    }

    .overview-table td {
      padding: 3pt 5.5pt;
      font-size: 9pt;
      line-height: 1.4;
      color: #000000;
      vertical-align: middle;
      border-top: 0.5pt solid #000000;
      border-bottom: 0.5pt solid #000000;
      text-align: left;
    }

    .overview-period {
      width: 42.5%;
      border-right: 0.5pt dotted #000000;
    }

    .overview-desc {
      width: 57.5%;
    }

    /* ■スキルレベル・経験年数（3列テーブル） */
    .skill-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      border: 0.5pt solid #000000;
    }

    .skill-table thead {
      display: table-header-group;
    }

    .skill-table th {
      background: #e4e4e4;
      color: #000000;
      font-size: 9pt;
      font-weight: 700;
      text-align: center;
      padding: 2.8pt 5pt;
      border: 0.5pt solid #000000;
    }

    .skill-table td {
      font-size: 9pt;
      line-height: 1.38;
      color: #000000;
      padding: 2.5pt 5pt;
      border: 0.5pt solid #000000;
      vertical-align: middle;
      overflow-wrap: break-word;
    }

    .skill-table tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .skill-tech {
      width: 29.0%;
      text-align: left;
    }

    .skill-years {
      width: 19.1%;
      text-align: center;
      white-space: nowrap;
    }

    .skill-level {
      width: 51.9%;
      text-align: left;
    }

    /* Page 2 starts cleanly from detailed career tables */
    .page-break-before {
      page-break-before: always;
      break-before: page;
    }

    /* Company heading outside 5-col table */
    .company-block {
      margin-bottom: 5.5mm;
    }

    .company-block:last-child {
      margin-bottom: 0;
    }

    .company-header-group {
      margin-bottom: 2mm;
      break-inside: avoid;
      page-break-inside: avoid;
      break-after: avoid;
      page-break-after: avoid;
    }

    .company-heading {
      font-size: 10pt;
      font-weight: 700;
      color: #000000;
      text-decoration: underline;
      text-underline-offset: 2px;
      margin: 0 0 1.2mm 0;
    }

    .company-desc {
      font-size: 9pt;
      line-height: 1.4;
      color: #000000;
      margin: 0 0 0.6mm 0;
    }

    /* 5-Column Tables: solid outer & horizontal, dotted vertical */
    .five-col-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      border: 0.5pt solid #000000;
    }

    .five-col-table thead {
      display: table-header-group;
    }

    .five-col-table th {
      background: #e6e6e6;
      color: #000000;
      font-size: 9pt;
      font-weight: 700;
      text-align: center;
      padding: 3pt 4pt;
      border-top: 0.5pt solid #000000;
      border-bottom: 0.5pt solid #000000;
      border-left: 0.5pt dotted #000000;
      border-right: 0.5pt dotted #000000;
    }

    .five-col-table th:first-child {
      border-left: 0.5pt solid #000000;
    }

    .five-col-table th:last-child {
      border-right: 0.5pt solid #000000;
    }

    .five-col-table td {
      font-size: 9pt;
      line-height: 1.36;
      color: #000000;
      padding: 3.2pt 4pt;
      vertical-align: top;
      text-align: left;
      overflow-wrap: break-word;
      word-break: normal;
      border-top: 0.5pt solid #000000;
      border-bottom: 0.5pt solid #000000;
      border-left: 0.5pt dotted #000000;
      border-right: 0.5pt dotted #000000;
    }

    .five-col-table td:first-child {
      border-left: 0.5pt solid #000000;
      padding-left: 3pt;
      padding-right: 2.5pt;
    }

    .five-col-table td:last-child {
      border-right: 0.5pt solid #000000;
    }

    .five-col-table tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .col-period {
      width: 12.2%;
      text-align: left;
      white-space: nowrap;
    }

    .five-col-table td.col-period {
      font-size: 8.5pt;
    }

    .col-main {
      width: 44.3%;
      text-align: left;
      font-size: 9pt;
    }

    .col-scope {
      width: 14.4%;
      text-align: left;
      font-size: 9pt;
    }

    .five-col-table td.col-scope {
      padding-left: 2.5pt;
      padding-right: 2.5pt;
    }

    .col-tech {
      width: 15.7%;
      text-align: left;
      font-size: 9pt;
    }

    .col-role {
      width: 13.4%;
      text-align: left;
      font-size: 9pt;
    }

    .five-col-table td.col-role {
      padding-left: 3pt;
      padding-right: 3pt;
    }

    .item-title {
      font-size: 9pt;
      font-weight: 700;
      text-decoration: underline;
      text-underline-offset: 2px;
      margin: 0 0 1.1mm 0;
    }

    .item-overview {
      margin: 0 0 1.4mm 0;
      text-align: left;
    }

    .topic-block {
      margin-top: 1.3mm;
    }

    .topic-heading {
      font-size: 9pt;
      font-weight: 700;
      margin: 0 0 0.4mm 0;
    }

    .topic-body {
      margin: 0;
      text-align: left;
    }

    .cell-links {
      margin-top: 1.4mm;
      font-size: 8.4pt;
      line-height: 1.34;
    }

    /* Trailing 3 sections */
    .strengths-list {
      font-size: 9pt;
      line-height: 1.42;
    }

    .strength-item {
      margin-bottom: 0.5mm;
    }

    .self-pr-item {
      margin-bottom: 2.2mm;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .self-pr-item:last-child {
      margin-bottom: 0;
    }

    .self-pr-title {
      font-size: 9pt;
      font-weight: 700;
      text-decoration: underline;
      text-underline-offset: 2px;
      margin: 0 0 0.7mm 0;
    }

    .self-pr-item p {
      margin: 0 0 1mm 0;
      font-size: 9pt;
      line-height: 1.4;
      text-align: left;
    }

    .self-pr-item p:last-child {
      margin-bottom: 0;
    }

    .output-links {
      font-size: 9pt;
      line-height: 1.45;
    }

    .output-link-row {
      margin-bottom: 0.5mm;
    }

    .doc-ending {
      text-align: right;
      font-size: 9pt;
      color: #000000;
      margin-top: 2.5mm;
    }
  </style>
</head>
<body>
  <div class="page-1">
    <h1 class="doc-title">職　務　経　歴　書</h1>
    <div class="doc-meta-right">
      <div>${escapeHtml(updatedFormatted)}現在</div>
      <div>氏名：${escapeHtml(personal.fullName)}</div>
      ${personalLinksHtml}
    </div>

    <section class="cv-section summary-box">
      <h2>■職務概要</h2>
      ${summaryHtml}
    </section>

    <section class="cv-section">
      <h2>■職務経歴　概略</h2>
      <table class="overview-table">
        <colgroup>
          <col class="overview-period" />
          <col class="overview-desc" />
        </colgroup>
        <tbody>
          ${overviewRowsHtml}
        </tbody>
      </table>
    </section>

    <section class="cv-section">
      <h2>■スキルレベル・経験年数</h2>
      <table class="skill-table">
        <colgroup>
          <col class="skill-tech" />
          <col class="skill-years" />
          <col class="skill-level" />
        </colgroup>
        <thead>
          <tr>
            <th>技術</th>
            <th>経験年数</th>
            <th>スキルレベル</th>
          </tr>
        </thead>
        <tbody>
          ${skillRowsHtml}
        </tbody>
      </table>
    </section>
  </div>

  <div class="page-break-before">
    ${orderedDetailSections}

    ${strengthsHtml}

    <section class="cv-section">
      <h2>■自己PR</h2>
      ${selfPrHtml}
    </section>

    ${outputsHtml}

    <div class="doc-ending">以上</div>
  </div>
</body>
</html>
`;
}
