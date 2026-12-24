import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";
import { HttpError } from "../middleware/error.js";

const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function validateImagePayload(
  contentType: keyof typeof extensions,
  base64: string,
  maxBytes = 5 * 1024 * 1024,
): { extension: string; contents: Buffer } {
  const extension = extensions[contentType];
  if (!extension) throw new HttpError(400, "Unsupported image type. Use JPG, PNG, or WEBP.");
  const cleanBase64 = base64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "").trim();
  const contents = Buffer.from(cleanBase64, "base64");
  if (!contents.length) throw new HttpError(400, "Image data is empty.");
  if (contents.length > maxBytes) {
    throw new HttpError(413, `Image must be ${Math.round(maxBytes / (1024 * 1024))} MB or smaller.`);
  }
  const validSignature =
    (contentType === "image/jpeg" && contents.length >= 3 && contents[0] === 0xff && contents[1] === 0xd8 && contents[2] === 0xff) ||
    (contentType === "image/png" && contents.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) ||
    (contentType === "image/webp" && contents.toString("ascii", 0, 4) === "RIFF" && contents.toString("ascii", 8, 12) === "WEBP");
  if (!validSignature) throw new HttpError(400, "The uploaded file does not match its image type.");
  return { extension, contents };
}

export async function saveUploadedImage(
  userId: string,
  fileName: string,
  contentType: keyof typeof extensions,
  base64: string,
  publicOrigin: string,
  folder = "managers",
): Promise<string> {
  const { extension, contents } = validateImagePayload(contentType, base64, 3 * 1024 * 1024);
  const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, "") || "managers";
  const safeName = fileName.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40) || "image";
  const relativePath = path.join(safeFolder, userId, `${randomUUID()}-${safeName}.${extension}`);
  const fullPath = path.resolve(env.MEDIA_DIR, relativePath);
  const mediaRoot = path.resolve(env.MEDIA_DIR);
  if (!fullPath.startsWith(`${mediaRoot}${path.sep}`)) throw new Error("Invalid upload path.");
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, contents, { flag: "wx" });
  const publicBase = (env.PUBLIC_API_URL || publicOrigin).replace(/\/+$/, "");
  const urlPath = relativePath.split(path.sep).map(encodeURIComponent).join("/");
  return `${publicBase}/uploads/${urlPath}`;
}

function getPrivateMediaRoot(): string {
  return path.resolve(env.MEDIA_DIR, "..", "_private_media");
}

export async function savePrivatePaymentScreenshot(
  applicationCode: string,
  fileName: string,
  contentType: keyof typeof extensions,
  base64: string,
): Promise<{ relativePath: string; mimeType: string }> {
  const { extension, contents } = validateImagePayload(contentType, base64, 6 * 1024 * 1024);
  const safeCode = applicationCode.replace(/[^a-zA-Z0-9_-]/g, "_") || "app";
  const safeName = fileName.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40) || "payment";
  const relativePath = path.join("payments", safeCode, `${randomUUID()}-${safeName}.${extension}`);
  const privateRoot = getPrivateMediaRoot();
  const fullPath = path.resolve(privateRoot, relativePath);
  if (!fullPath.startsWith(`${privateRoot}${path.sep}`)) throw new Error("Invalid private upload path.");
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, contents, { flag: "wx" });
  return { relativePath, mimeType: contentType };
}

export async function readPrivatePaymentScreenshot(relativePath: string): Promise<Buffer> {
  const privateRoot = getPrivateMediaRoot();
  const fullPath = path.resolve(privateRoot, relativePath);
  if (!fullPath.startsWith(`${privateRoot}${path.sep}`)) {
    throw new HttpError(400, "Invalid screenshot path.");
  }
  return readFile(fullPath);
}
