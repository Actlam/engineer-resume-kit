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
import { escapeHtml, renderLinesWithBr, splitParagraphs } from "./html-utils.js";

export interface CvRenderOptions {
  readonly profile: Profile;
  readonly version: string;
}

function renderProjectsSection(projects: readonly ProjectEntry[], isCareerChange: boolean): string {
  if (projects.length === 0) return "";
  const heading = isCareerChange
    ? "個人開発・ポートフォリオ・業務自動化プロジェクト"
    : "個人開発・OSS・技術検証";

  const rowsHtml = projects
    .map((project) => {
      const [startLine, endLine] = formatPeriodLines(project.period);
      const linksHtml =
        project.links.length > 0
          ? `<div class="cell-links">${project.links
              .map(
                (link) =>
                  `<div class="link-row"><span class="link-label">${escapeHtml(link.label)}：</span><a href="${escapeHtml(link.url)}">${escapeHtml(link.url)}</a></div>`,
              )
              .join("")}</div>`
          : "";

      const decisionsHtml =
        project.decisions.length > 0
          ? `<div class="sub-block"><div class="sub-label">設計・技術選定の判断</div><ul class="compact-list">${project.decisions
              .map((item) => `<li>${escapeHtml(item)}</li>`)
              .join("")}</ul></div>`
          : "";

      const resultsHtml =
        project.qualityAndResults.length > 0
          ? `<div class="sub-block"><div class="sub-label">品質担保・成果</div><ul class="compact-list">${project.qualityAndResults
              .map((item) => `<li>${escapeHtml(item)}</li>`)
              .join("")}</ul></div>`
          : "";

      const scopeHtml = `<ul class="plain-list">${project.scope
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join("")}</ul>`;

      const techHtml = `<ul class="tech-list">${project.techStack
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join("")}</ul>`;

      return `<tr>
          <td class="col-period">${escapeHtml(startLine)}<br>${escapeHtml(endLine)}</td>
          <td class="col-main">
            <div class="item-title">${escapeHtml(project.title)}</div>
            <p class="item-summary">${escapeHtml(project.summary)}</p>
            ${decisionsHtml}
            ${resultsHtml}
            ${linksHtml}
          </td>
          <td class="col-scope">${scopeHtml}</td>
          <td class="col-tech">${techHtml}</td>
          <td class="col-role">${renderLinesWithBr(project.roleAndTeam)}</td>
        </tr>`;
    })
    .join("\n");

  return `<section class="cv-section">
      <h2>${escapeHtml(heading)}</h2>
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
            <th class="col-period">期間</th>
            <th class="col-main">プロダクト・取り組み概要</th>
            <th class="col-scope">担当範囲</th>
            <th class="col-tech">環境・技術</th>
            <th class="col-role">役割・体制</th>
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
  const sectionTitle = isCareerChange ? "職務経歴（実務経験）" : "職務経歴";
  const mainColHeader = isCareerChange ? "業務内容・課題と成果" : "プロジェクト概要・課題と成果";
  const scopeColHeader = isCareerChange ? "担当範囲" : "担当工程";
  const techColHeader = isCareerChange ? "活用ツール・環境" : "環境・技術";

  const blocks = experiences
    .map((exp) => {
      const metaParts = [`雇用形態：${exp.employmentType}`];
      if (exp.capital) metaParts.push(`資本金：${exp.capital}`);
      if (exp.employees) metaParts.push(`従業員数：${exp.employees}`);

      const rowsHtml = exp.engagements
        .map((eng) => {
          const [startLine, endLine] = formatPeriodLines(eng.period);
          const actionsHtml = `<div class="sub-block"><div class="sub-label">取り組み・工夫</div><ul class="compact-list">${eng.actions
            .map((a) => `<li>${escapeHtml(a)}</li>`)
            .join("")}</ul></div>`;
          const resultsHtml =
            eng.results.length > 0
              ? `<div class="sub-block"><div class="sub-label">成果</div><ul class="compact-list">${eng.results
                  .map((r) => `<li>${escapeHtml(r)}</li>`)
                  .join("")}</ul></div>`
              : "";
          const scopeHtml = `<ul class="plain-list">${eng.scope
            .map((s) => `<li>${escapeHtml(s)}</li>`)
            .join("")}</ul>`;
          const techHtml = `<ul class="tech-list">${eng.techStack
            .map((t) => `<li>${escapeHtml(t)}</li>`)
            .join("")}</ul>`;

          return `<tr>
              <td class="col-period">${escapeHtml(startLine)}<br>${escapeHtml(endLine)}</td>
              <td class="col-main">
                <div class="item-title">${escapeHtml(eng.title)}</div>
                <div class="sub-block"><div class="sub-label">課題</div><p class="item-summary">${escapeHtml(eng.challenge)}</p></div>
                ${actionsHtml}
                ${resultsHtml}
              </td>
              <td class="col-scope">${scopeHtml}</td>
              <td class="col-tech">${techHtml}</td>
              <td class="col-role">${renderLinesWithBr(eng.roleAndTeam)}</td>
            </tr>`;
        })
        .join("\n");

      return `<div class="company-block">
          <table class="five-col-table">
            <colgroup>
              <col class="col-period" />
              <col class="col-main" />
              <col class="col-scope" />
              <col class="col-tech" />
              <col class="col-role" />
            </colgroup>
            <thead>
              <tr class="company-banner-row">
                <th colspan="5" class="company-banner-cell">
                  <div class="company-title-row">
                    <span class="company-name">${escapeHtml(exp.company)}</span>
                    <span class="company-period">${escapeHtml(formatPeriodInline(exp.period))}</span>
                  </div>
                  <div class="company-meta">事業内容：${escapeHtml(exp.businessDescription)} ／ ${escapeHtml(metaParts.join(" ／ "))}</div>
                </th>
              </tr>
              <tr>
                <th class="col-period">期間</th>
                <th class="col-main">${escapeHtml(mainColHeader)}</th>
                <th class="col-scope">${escapeHtml(scopeColHeader)}</th>
                <th class="col-tech">${escapeHtml(techColHeader)}</th>
                <th class="col-role">役割・体制</th>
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
      <h2>${escapeHtml(sectionTitle)}</h2>
      ${blocks}
    </section>`;
}

export function renderCvHtml({ profile, version }: CvRenderOptions): string {
  const { meta, personal, cv } = profile;
  const isCareerChange = meta.mode === "career-change";
  const updatedFormatted = formatJapaneseDate(meta.updatedDate);
  const docTitle = `職務経歴書_${resolveFileNameLabel(profile)}_${version}`;

  const personalLinksHtml =
    personal.links.length > 0
      ? `<div class="header-links">${personal.links
          .map(
            (link) =>
              `<span class="header-link-item"><span class="header-link-label">${escapeHtml(link.label)}：</span><a href="${escapeHtml(link.url)}">${escapeHtml(link.url)}</a></span>`,
          )
          .join("")}</div>`
      : "";

  const summaryHtml = splitParagraphs(cv.summary)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("");

  const skillRowsHtml = cv.skillMatrix
    .map(
      (row) => `<tr>
          <td class="skill-cat">${escapeHtml(row.category)}</td>
          <td class="skill-items">${escapeHtml(row.items)}</td>
          <td class="skill-dur">${escapeHtml(row.duration)}</td>
          <td class="skill-prof">${escapeHtml(row.proficiency)}</td>
        </tr>`,
    )
    .join("\n");

  const projectsHtml = renderProjectsSection(cv.projects, isCareerChange);
  const experiencesHtml = renderExperiencesSection(cv.experiences, isCareerChange);

  const orderedMiddleSections = isCareerChange
    ? `${projectsHtml}\n${experiencesHtml}`
    : `${experiencesHtml}\n${projectsHtml}`;

  const selfPrHtml = cv.selfPr
    .map(
      (item) => `<div class="self-pr-item">
          <h3>■ ${escapeHtml(item.title)}</h3>
          ${splitParagraphs(item.body)
            .map((p) => `<p>${escapeHtml(p)}</p>`)
            .join("")}
        </div>`,
    )
    .join("\n");

  const outputsHtml =
    cv.outputs.length > 0
      ? `<section class="cv-section">
      <h2>技術アウトプット・学習継続</h2>
      <ul class="output-list">
        ${cv.outputs
          .map((item) => {
            const metaTag = [item.platform, item.date ? formatYearMonth(item.date) : null]
              .filter(Boolean)
              .join(" / ");
            const notePart = item.note ? `<div class="output-note">${escapeHtml(item.note)}</div>` : "";
            return `<li class="output-item">
              <div class="output-head">
                <a href="${escapeHtml(item.url)}">${escapeHtml(item.title)}</a>
                <span class="output-meta">（${escapeHtml(metaTag)}）</span>
              </div>
              ${notePart}
            </li>`;
          })
          .join("\n        ")}
      </ul>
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
      margin: 11mm 11.5mm 11.5mm 11.5mm;
    }

    * {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      color: #1e293b;
      font-family: "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Yu Gothic", "Meiryo", "Noto Sans CJK JP", "Noto Sans JP", sans-serif;
      font-size: 8.4pt;
      line-height: 1.44;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    a {
      color: #1d4ed8;
      text-decoration: underline;
      text-underline-offset: 2px;
      word-break: break-all;
    }

    .doc-header {
      border-bottom: 2px solid #1e3a5f;
      padding-bottom: 2.2mm;
      margin-bottom: 3.6mm;
    }

    .doc-header-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 4mm;
    }

    .doc-title {
      font-size: 14.5pt;
      font-weight: 700;
      letter-spacing: 0.25em;
      color: #0f172a;
      margin: 0;
    }

    .doc-headline {
      font-size: 8.2pt;
      color: #475569;
      margin-top: 0.8mm;
    }

    .doc-meta-right {
      text-align: right;
      font-size: 8.2pt;
      line-height: 1.4;
      flex-shrink: 0;
    }

    .doc-author {
      font-size: 10pt;
      font-weight: 700;
      color: #0f172a;
    }

    .header-links {
      margin-top: 1.6mm;
      display: flex;
      flex-wrap: wrap;
      gap: 1mm 4.5mm;
      font-size: 7.8pt;
    }

    .header-link-label {
      font-weight: 600;
      color: #334155;
    }

    .cv-section {
      margin-bottom: 3.8mm;
    }

    h2 {
      font-size: 9.6pt;
      font-weight: 700;
      color: #1e3a5f;
      background: #f1f5f9;
      border-left: 3.5px solid #1e3a5f;
      padding: 1.1mm 2.4mm;
      margin: 0 0 2mm 0;
      break-after: avoid;
      page-break-after: avoid;
    }

    .summary-box p {
      margin: 0 0 1.4mm 0;
      text-align: left;
    }

    .summary-box p:last-child {
      margin-bottom: 0;
    }

    /* Skill Matrix */
    .skill-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      border: 0.9px solid #94a3b8;
    }

    .skill-table thead {
      display: table-header-group;
    }

    .skill-table th {
      background: #e2e8f0;
      color: #0f172a;
      border: 0.7px solid #94a3b8;
      padding: 1.2mm 2mm;
      font-size: 8pt;
      font-weight: 700;
      text-align: left;
    }

    .skill-table td {
      border: 0.7px solid #cbd5e1;
      padding: 1.2mm 2mm;
      font-size: 8pt;
      line-height: 1.38;
      vertical-align: top;
      text-align: left;
      overflow-wrap: break-word;
    }

    .skill-table tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .skill-cat {
      width: 19.5%;
      font-weight: 700;
      background: #f8fafc;
      color: #1e3a5f;
    }

    .skill-items {
      width: 29.5%;
      font-size: 8pt;
    }

    .skill-dur {
      width: 12.5%;
      white-space: nowrap;
    }

    .skill-prof {
      width: 38.5%;
    }

    /* Company Header inside table thead so it never orphans or splits */
    .company-block {
      margin-bottom: 3.5mm;
    }

    .company-block:last-child {
      margin-bottom: 0;
    }

    .five-col-table th.company-banner-cell {
      background: #f8fafc;
      border: 0.7px solid #94a3b8;
      padding: 1.4mm 2.4mm;
      font-weight: 400;
      text-align: left;
    }

    .company-title-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 3mm;
    }

    .company-name {
      font-size: 9.4pt;
      font-weight: 700;
      color: #0f172a;
    }

    .company-period {
      font-size: 8.1pt;
      font-weight: 600;
      color: #334155;
      white-space: nowrap;
    }

    .company-meta {
      font-size: 7.7pt;
      color: #475569;
      margin-top: 0.6mm;
      font-weight: 400;
    }

    /* 5-Column Tables */
    .five-col-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      border: 0.9px solid #94a3b8;
    }

    .five-col-table thead {
      display: table-header-group;
    }

    .five-col-table th {
      background: #e2e8f0;
      color: #0f172a;
      border: 0.7px solid #94a3b8;
      padding: 1.1mm 1.6mm;
      font-size: 7.9pt;
      font-weight: 700;
      text-align: left;
    }

    .five-col-table td {
      border: 0.7px solid #cbd5e1;
      padding: 1.6mm 1.8mm;
      vertical-align: top;
      text-align: left;
      overflow-wrap: break-word;
      word-break: normal;
    }

    .five-col-table tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .col-period {
      width: 10.5%;
      font-size: 7.9pt;
      line-height: 1.38;
      color: #334155;
      text-align: left;
      white-space: nowrap;
    }

    .col-main {
      width: 43.2%;
      font-size: 8.1pt;
      line-height: 1.42;
      text-align: left;
    }

    .col-scope {
      width: 14.5%;
      font-size: 7.9pt;
      line-height: 1.38;
      text-align: left;
    }

    /* Fixed consistent font size in 環境・技術 column regardless of content length */
    .col-tech {
      width: 18%;
      font-size: 7.9pt;
      line-height: 1.38;
      text-align: left;
    }

    /* Narrow role column strictly left-aligned to prevent stretched letter spacing */
    .col-role {
      width: 13.8%;
      font-size: 7.9pt;
      line-height: 1.38;
      text-align: left;
    }

    .item-title {
      font-size: 8.6pt;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 0.9mm;
    }

    .item-summary {
      margin: 0 0 1mm 0;
    }

    .sub-block {
      margin-top: 1mm;
    }

    .sub-label {
      font-size: 7.6pt;
      font-weight: 700;
      color: #1e3a5f;
      margin-bottom: 0.4mm;
    }

    .compact-list {
      margin: 0;
      padding-left: 3.4mm;
    }

    .compact-list li {
      margin-bottom: 0.5mm;
    }

    .compact-list li:last-child {
      margin-bottom: 0;
    }

    .plain-list,
    .tech-list {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .plain-list li,
    .tech-list li {
      font-size: 7.9pt;
      line-height: 1.38;
      margin-bottom: 0.45mm;
      text-align: left;
    }

    .plain-list li::before {
      content: "・";
      color: #64748b;
    }

    .tech-list li::before {
      content: "・";
      color: #64748b;
    }

    .plain-list li:last-child,
    .tech-list li:last-child {
      margin-bottom: 0;
    }

    .cell-links {
      margin-top: 1.3mm;
      padding-top: 1mm;
      border-top: 0.6px dashed #cbd5e1;
      font-size: 7.5pt;
      line-height: 1.35;
    }

    .link-row {
      margin-bottom: 0.4mm;
    }

    .link-row:last-child {
      margin-bottom: 0;
    }

    .link-label {
      font-weight: 600;
      color: #334155;
    }

    /* Self PR */
    .self-pr-item {
      margin-bottom: 2.5mm;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .self-pr-item:last-child {
      margin-bottom: 0;
    }

    .self-pr-item h3 {
      font-size: 8.8pt;
      font-weight: 700;
      color: #0f172a;
      margin: 0 0 0.8mm 0;
    }

    .self-pr-item p {
      margin: 0 0 1.2mm 0;
      text-align: left;
    }

    .self-pr-item p:last-child {
      margin-bottom: 0;
    }

    /* Outputs */
    .output-list {
      margin: 0;
      padding-left: 4mm;
    }

    .output-item {
      margin-bottom: 1.6mm;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .output-item:last-child {
      margin-bottom: 0;
    }

    .output-head {
      font-size: 8.3pt;
    }

    .output-meta {
      font-size: 7.7pt;
      color: #475569;
    }

    .output-note {
      font-size: 7.8pt;
      color: #475569;
      margin-top: 0.3mm;
    }

    .doc-ending {
      text-align: right;
      font-size: 8.4pt;
      margin-top: 3mm;
      color: #334155;
    }
  </style>
</head>
<body>
  <header class="doc-header">
    <div class="doc-header-top">
      <div>
        <h1 class="doc-title">職務経歴書</h1>
        ${cv.headline ? `<div class="doc-headline">${escapeHtml(cv.headline)}</div>` : ""}
      </div>
      <div class="doc-meta-right">
        <div>${escapeHtml(updatedFormatted)}現在</div>
        <div class="doc-author">${escapeHtml(personal.fullName)}</div>
      </div>
    </div>
    ${personalLinksHtml}
  </header>

  <section class="cv-section summary-box">
    <h2>職務要約</h2>
    ${summaryHtml}
  </section>

  <section class="cv-section">
    <h2>技術スキル・開発環境</h2>
    <table class="skill-table">
      <colgroup>
        <col class="skill-cat" />
        <col class="skill-items" />
        <col class="skill-dur" />
        <col class="skill-prof" />
      </colgroup>
      <thead>
        <tr>
          <th class="skill-cat">カテゴリ</th>
          <th class="skill-items">技術・ツール</th>
          <th class="skill-dur">学習・実務期間</th>
          <th class="skill-prof">できること・活用レベル</th>
        </tr>
      </thead>
      <tbody>
        ${skillRowsHtml}
      </tbody>
    </table>
  </section>

  ${orderedMiddleSections}

  <section class="cv-section">
    <h2>自己PR</h2>
    ${selfPrHtml}
  </section>

  ${outputsHtml}

  <div class="doc-ending">以上</div>
</body>
</html>
`;
}
