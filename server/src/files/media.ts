import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";
import { HttpError } from "../middleware/error.js";

const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function saveUploadedImage(
  userId: string,
  fileName: string,
  contentType: keyof typeof extensions,
  base64: string,
  publicOrigin: string,
): Promise<string> {
  const extension = extensions[contentType];
  if (!extension) throw new HttpError(400, "Unsupported image type.");
  const contents = Buffer.from(base64, "base64");
  if (contents.length > 3 * 1024 * 1024) throw new HttpError(413, "Image must be 3 MB or smaller.");
  const validSignature =
    (contentType === "image/jpeg" && contents.length >= 3 && contents[0] === 0xff && contents[1] === 0xd8 && contents[2] === 0xff) ||
    (contentType === "image/png" && contents.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) ||
    (contentType === "image/webp" && contents.toString("ascii", 0, 4) === "RIFF" && contents.toString("ascii", 8, 12) === "WEBP");
  if (!validSignature) throw new HttpError(400, "The uploaded file does not match its image type.");
  const safeName = fileName.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40) || "image";
  const relativePath = path.join("managers", userId, `${randomUUID()}-${safeName}.${extension}`);
  const fullPath = path.resolve(env.MEDIA_DIR, relativePath);
  const mediaRoot = path.resolve(env.MEDIA_DIR);
  if (!fullPath.startsWith(`${mediaRoot}${path.sep}`)) throw new Error("Invalid upload path.");
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, contents, { flag: "wx" });
  const publicBase = (env.PUBLIC_API_URL || publicOrigin).replace(/\/+$/, "");
  const urlPath = relativePath.split(path.sep).map(encodeURIComponent).join("/");
  return `${publicBase}/uploads/${urlPath}`;
}
