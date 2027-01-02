import { execFile } from "node:child_process";
import { access, copyFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { parseArgs, promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type ProfileMode = "experienced" | "career-change";

export interface InitProfileOptions {
  readonly mode: ProfileMode;
  readonly outputPath?: string;
  readonly force?: boolean;
  readonly projectRoot: string;
}

export interface InitProfileResult {
  readonly mode: ProfileMode;
  readonly sourcePath: string;
  readonly outputPath: string;
  readonly isGitIgnored: boolean;
}

async function checkIsGitIgnored(targetAbs: string, projectRoot: string): Promise<boolean> {
  try {
    await execFileAsync("git", ["rev-parse", "--is-inside-work-tree"], { cwd: projectRoot });
  } catch {
    return false;
  }
  try {
    const rel = path.relative(projectRoot, targetAbs);
    if (rel.startsWith("..") || path.isAbsolute(rel)) return false;
    await execFileAsync("git", ["check-ignore", "--quiet", "--no-index", rel], {
      cwd: projectRoot,
    });
    return true;
  } catch {
    return false;
  }
}

async function fileExists(target: string): Promise<boolean> {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
}

export function parseProfileMode(raw: string | undefined): ProfileMode | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  if (normalized === "experienced" || normalized === "exp" || normalized === "1") {
    return "experienced";
  }
  if (
    normalized === "career-change" ||
    normalized === "career" ||
    normalized === "cc" ||
    normalized === "2"
  ) {
    return "career-change";
  }
  return null;
}

export async function initProfileFile(options: InitProfileOptions): Promise<InitProfileResult> {
  const relOutput = options.outputPath ?? "data/profile.yaml";
  const outputAbs = path.resolve(options.projectRoot, relOutput);
  const sourceRel =
    options.mode === "experienced"
      ? "data/profile.experienced.example.yaml"
      : "data/profile.career-change.example.yaml";
  const sourceAbs = path.resolve(options.projectRoot, sourceRel);

  if (!(await fileExists(sourceAbs))) {
    throw new Error(`テンプレートファイルが見つかりません: ${sourceAbs}`);
  }

  if (!options.force && (await fileExists(outputAbs))) {
    throw new Error(
      `既に出力先ファイルが存在します: ${path.relative(options.projectRoot, outputAbs)}\n上書きして初期化する場合は --force を付けて実行してください。`,
    );
  }

  await copyFile(sourceAbs, outputAbs);
  const isGitIgnored = await checkIsGitIgnored(outputAbs, options.projectRoot);

  return {
    mode: options.mode,
    sourcePath: sourceAbs,
    outputPath: outputAbs,
    isGitIgnored,
  };
}

async function promptModeInteractively(): Promise<ProfileMode> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    process.stdout.write(
      [
        "作成するプロフィールのモードを選んでください:",
        "  1) experienced    (実務経験ありのエンジニア転職)",
        "  2) career-change  (未経験・異業種からのエンジニア転職)",
        "",
      ].join("\n"),
    );
    const answer = await rl.question("番号またはモード名を入力 [1]: ");
    const trimmed = answer.trim();
    if (trimmed === "") return "experienced";
    const parsed = parseProfileMode(trimmed);
    if (!parsed) {
      throw new Error(
        `無効なモード指定です: "${trimmed}"（"experienced" または "career-change" を指定してください）`,
      );
    }
    return parsed;
  } finally {
    rl.close();
  }
}

async function runCli(): Promise<void> {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      mode: { type: "string", short: "m" },
      output: { type: "string", short: "o", default: "data/profile.yaml" },
      force: { type: "boolean", short: "f", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    process.stdout.write(
      [
        "使い方: pnpm init:profile [options]",
        "",
        "Options:",
        "  -m, --mode <mode>     experienced（経験者）または career-change（未経験転職）",
        "  -o, --output <path>   出力先ファイルパス (default: data/profile.yaml)",
        "  -f, --force           既存の data/profile.yaml を上書きする",
        "  -h, --help            このヘルプを表示",
        "",
      ].join("\n"),
    );
    return;
  }

  let mode = parseProfileMode(values.mode);
  if (!mode) {
    if (values.mode !== undefined) {
      throw new Error(
        `無効な --mode 指定です: "${values.mode}"（"experienced" または "career-change" を指定してください）`,
      );
    }
    if (!process.stdin.isTTY) {
      throw new Error(
        "非対話環境では --mode experienced または --mode career-change を明示指定してください。",
      );
    }
    mode = await promptModeInteractively();
  }

  const result = await initProfileFile({
    mode,
    outputPath: values.output,
    force: values.force,
    projectRoot: process.cwd(),
  });

  const relOut = path.relative(process.cwd(), result.outputPath);
  const relSrc = path.relative(process.cwd(), result.sourcePath);
  const protectionLabel = result.isGitIgnored
    ? "(.gitignore 保護済み)"
    : "(注意: .gitignore 対象外)";
  const warningLines = result.isGitIgnored
    ? []
    : [
        "",
        `  [WARN] "${relOut}" は .gitignore で除外されていません。個人情報を誤って Git にコミットしないよう注意してください。`,
      ];

  process.stdout.write(
    [
      `プロフィール初期ファイルを作成しました (${result.mode})`,
      `  - コピー元: ${relSrc}`,
      `  - 作成先  : ${relOut} ${protectionLabel}`,
      ...warningLines,
      "",
      "次のステップ:",
      "  1. AI エージェント（Claude Code / Cursor / Codex 等）で開き、ヒアリングしながら書き換える",
      "     ※サンプル由来の氏名・企業名・URL は本番検品（pnpm verify）で検出されるため、すべてご自身の情報へ置換してください。",
      "     ※直接応募などで履歴書に現職年収欄を載せない場合は、resume.salary ブロックを削除してください。",
      "  2. ビルド & 自動検品を実行する:",
      '     pnpm build --note "初版作成" && pnpm verify',
      "",
    ].join("\n"),
  );
}

const isDirectEntry =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectEntry) {
  runCli().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`エラー: ${message}\n`);
    process.exitCode = 1;
  });
}
