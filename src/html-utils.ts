import { readFile } from "node:fs/promises";
import path from "node:path";

export function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function splitParagraphs(text: string): string[] {
  return text
    .trim()
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function renderLinesWithBr(text: string): string {
  return text
    .trim()
    .split(/\n/)
    .map((line) => escapeHtml(line.trim()))
    .join("<br>");
}

export interface LoadedImage {
  readonly dataUri: string;
  readonly buffer: Buffer;
  readonly extension: "png" | "jpg" | "gif" | "bmp";
}

function mimeAndExtensionForPath(filePath: string): {
  mime: string;
  extension: "png" | "jpg" | "gif" | "bmp";
} {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".png":
      return { mime: "image/png", extension: "png" };
    case ".jpg":
    case ".jpeg":
      return { mime: "image/jpeg", extension: "jpg" };
    case ".gif":
      return { mime: "image/gif", extension: "gif" };
    case ".bmp":
      return { mime: "image/bmp", extension: "bmp" };
    default:
      throw new Error(
        `未対応の画像形式です (${ext}): PNG / JPEG / GIF / BMP を指定してください (${filePath})`,
      );
  }
}

export async function loadPhotoImage(
  photoPath: string,
  baseDir: string,
): Promise<LoadedImage> {
  const resolved = path.isAbsolute(photoPath) ? photoPath : path.resolve(baseDir, photoPath);
  const buffer = await readFile(resolved);
  const { mime, extension } = mimeAndExtensionForPath(resolved);
  const dataUri = `data:${mime};base64,${buffer.toString("base64")}`;
  return { dataUri, buffer, extension };
}
