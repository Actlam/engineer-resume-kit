import { execFile } from "node:child_process";
import { copyFile, lstat, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { checkPrivacyGitignore } from "../src/verify.js";

const execFileAsync = promisify(execFile);
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "resume-kit-guard-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) await rm(dir, { recursive: true, force: true });
  }
});

async function collectSymlinks(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const found: string[] = [];
  for (const entry of entries) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    const st = await lstat(full);
    if (st.isSymbolicLink()) {
      found.push(path.relative(projectRoot, full));
    } else if (st.isDirectory()) {
      found.push(...(await collectSymlinks(full)));
    }
  }
  return found;
}

describe("cross-platform skills consistency & privacy guards", () => {
  it("contains no symlinks in repository files (Windows core.symlinks=false safe)", async () => {
    const symlinks = await collectSymlinks(projectRoot);
    expect(symlinks).toEqual([]);

    const claudeSkillPath = path.join(projectRoot, ".claude/skills/resume-craft/SKILL.md");
    const claudeStat = await lstat(claudeSkillPath);
    expect(claudeStat.isFile()).toBe(true);

    const claudeContent = await readFile(claudeSkillPath, "utf8");
    expect(claudeContent).toContain("name: resume-craft");
    expect(claudeContent).toContain(".agents/skills/resume-craft/SKILL.md");
  });

  it("keeps skill documentation aligned with current schema keys", async () => {
    const skillMd = await readFile(
      path.join(projectRoot, ".agents/skills/resume-craft/SKILL.md"),
      "utf8",
    );
    const rulesMd = await readFile(
      path.join(projectRoot, ".agents/skills/resume-craft/references/writing-rules.md"),
      "utf8",
    );

    for (const obsoleteKey of ["qualityAndResults", "`decisions`", "`actions`", "`results`"]) {
      expect(skillMd).not.toContain(obsoleteKey);
      expect(rulesMd).not.toContain(obsoleteKey);
    }

    expect(skillMd).toContain("topics");
    expect(rulesMd).toContain("overview");
    expect(rulesMd).toContain("topics");
  });

  it("passes strict public privacy check on clean template repository", async () => {
    const result = await checkPrivacyGitignore(projectRoot, { strictPublic: true });
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it("warns in private mode and fails in strictPublic mode when personal outputs are tracked", async () => {
    const repoDir = await makeTempDir();
    await execFileAsync("git", ["init"], { cwd: repoDir });
    await copyFile(path.join(projectRoot, ".gitignore"), path.join(repoDir, ".gitignore"));

    await mkdir(path.join(repoDir, "output"), { recursive: true });
    await writeFile(path.join(repoDir, "output/README.md"), "# guide\n", "utf8");
    await writeFile(path.join(repoDir, "output/HISTORY.md"), "| v0.01 | secret |\n", "utf8");
    await execFileAsync("git", ["add", "output/README.md"], { cwd: repoDir });
    await execFileAsync("git", ["add", "-f", "output/HISTORY.md"], { cwd: repoDir });

    const privateCheck = await checkPrivacyGitignore(repoDir, { strictPublic: false });
    expect(privateCheck.errors).toEqual([]);
    expect(privateCheck.warnings.some((w) => w.includes("output/HISTORY.md"))).toBe(true);

    const publicCheck = await checkPrivacyGitignore(repoDir, { strictPublic: true });
    expect(publicCheck.errors.some((e) => e.includes("output/HISTORY.md"))).toBe(true);
  });
});
