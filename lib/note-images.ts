import type { Item } from "./knowledge.ts";
import type { RichNode } from "./rich-notes.ts";

export const imageLimit = 10 * 1024 * 1024;
const formats = { png: "image/png", jpg: "image/jpeg", gif: "image/gif", webp: "image/webp" };
export const acceptedImages = Object.values(formats).join(",");

export function validImageId(id: unknown): id is string {
  return typeof id === "string" && /^[a-f0-9]{64}\.(?:png|jpg|gif|webp)$/.test(id);
}

export function imageMime(id: string) {
  if (!validImageId(id)) throw new Error("图片标识无效。");
  return formats[id.slice(65) as keyof typeof formats];
}

const saved = new Map<string, { url: string; file: Blob }>();

export function syncPictures(pictures: Map<string, Blob>) {
  for (const [id, value] of saved) if (!pictures.has(id)) {
    URL.revokeObjectURL(value.url);
    saved.delete(id);
  }
  for (const [id, file] of pictures) if (!saved.has(id) && validImageId(id)) {
    saved.set(id, { file, url: URL.createObjectURL(file) });
  }
}

export function imageUrl(id: string) {
  const image = saved.get(id);
  if (!image) throw new Error("找不到这张图片，请重新导入完整备份。");
  return image.url;
}

export async function loadImage(id: string) {
  const image = saved.get(id);
  if (!image) throw new Error("找不到这张图片，请重新导入完整备份。");
  return new Uint8Array(await image.file.arrayBuffer());
}

export function imageDataUrl(id: string, bytes: Uint8Array) {
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 8192) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  return "data:" + imageMime(id) + ";base64," + btoa(chunks.join(""));
}

export function imageAlt(name: unknown) {
  return typeof name === "string" ? Array.from(name.replace(/[\u0000-\u001f\u007f]/g, "").trim()).slice(0, 120).join("") : "";
}

// Derive the type from the file, never from a client-supplied MIME type or suffix.
export async function imageId(bytes: Uint8Array<ArrayBuffer>) {
  if (bytes.length > imageLimit) throw new Error("每张图片最大 10 MB，请缩小后重试。");
  const starts = (...prefix: number[]) => prefix.every((byte, i) => bytes[i] === byte);
  const header = String.fromCharCode(...bytes.subarray(0, 16));
  let ext: keyof typeof formats;
  if (bytes.length >= 45 && starts(137, 80, 78, 71, 13, 10, 26, 10) && header.endsWith("IHDR")) ext = "png";
  else if (bytes.length >= 20 && starts(255, 216, 255)) ext = "jpg";
  else if (bytes.length >= 26 && /^GIF8[79]a/.test(header)) ext = "gif";
  else if (bytes.length >= 20 && header.startsWith("RIFF") && /^WEBPVP8[ LX]/.test(header.slice(8))) ext = "webp";
  else throw new Error("请选择有效的 PNG、JPG、WebP 或 GIF 图片。");
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("") + "." + ext;
}

export function imageIds(items: Item[]) {
  const found = new Set<string>();
  function walk(node: RichNode) {
    if (node.type === "image" && node.attrs?.imageId) found.add(node.attrs.imageId);
    node.content?.forEach(walk);
  }
  for (const item of items) {
    if (item.kind === "note" && item.value.richBody) walk(item.value.richBody);
  }
  return [...found];
}
