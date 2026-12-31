import { execFile } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { initProfileFile, parseProfileMode } from "../src/init-profile.js";
import { parseProfileYaml } from "../src/schema.js";

const execFileAsync = promisify(execFile);

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "resume-kit-init-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) await rm(dir, { recursive: true, force: true });
  }
});

describe("pnpm init:profile helper", () => {
  it("parses mode aliases cleanly", () => {
    expect(parseProfileMode("experienced")).toBe("experienced");
    expect(parseProfileMode("1")).toBe("experienced");
    expect(parseProfileMode("career-change")).toBe("career-change");
    expect(parseProfileMode("2")).toBe("career-change");
    expect(parseProfileMode("unknown")).toBeNull();
  });

  it("initializes valid profile.yaml and protects existing file unless force=true", async () => {
    const dir = await makeTempDir();
    const targetPath = path.join(dir, "profile.yaml");

    const expRes = await initProfileFile({
      mode: "experienced",
      outputPath: targetPath,
      projectRoot,
    });
    expect(expRes.mode).toBe("experienced");
    const expProfile = parseProfileYaml(await readFile(targetPath, "utf8"));
    expect(expProfile.meta.mode).toBe("experienced");

    // Refuses overwrite without force
    await expect(
      initProfileFile({
        mode: "career-change",
        outputPath: targetPath,
        projectRoot,
      }),
    ).rejects.toThrowError(/--force/);

    // Overwrites when force=true
    const ccRes = await initProfileFile({
      mode: "career-change",
      outputPath: targetPath,
      force: true,
      projectRoot,
    });
    const ccProfile = parseProfileYaml(await readFile(targetPath, "utf8"));
    expect(ccProfile.meta.mode).toBe("career-change");
    // Outside repository gitignore -> accurately reports not ignored
    expect(ccRes.isGitIgnored).toBe(false);
  });

  it("checks actual git check-ignore status for default vs custom output paths", async () => {
    const repoDir = await makeTempDir();
    await execFileAsync("git", ["init"], { cwd: repoDir });
    await copyFile(path.join(projectRoot, ".gitignore"), path.join(repoDir, ".gitignore"));
    await mkdir(path.join(repoDir, "data"), { recursive: true });
    await copyFile(
      path.join(projectRoot, "data/profile.experienced.example.yaml"),
      path.join(repoDir, "data/profile.experienced.example.yaml"),
    );

    const safeRes = await initProfileFile({
      mode: "experienced",
      outputPath: "data/profile.yaml",
      projectRoot: repoDir,
    });
    expect(safeRes.isGitIgnored).toBe(true);

    const unignoredRes = await initProfileFile({
      mode: "experienced",
      outputPath: "profile.yaml",
      projectRoot: repoDir,
    });
    expect(unignoredRes.isGitIgnored).toBe(false);
  });
});
