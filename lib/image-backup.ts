import { backupSchema, type Item } from "./knowledge.ts";
import { imageDataUrl, imageId, imageIds, imageLimit, imageMime, loadImage } from "./note-images.ts";

export type ImageSources = Record<string, string>;

export async function collectImages(items: Item[], load = loadImage) {
  const images: ImageSources = {};
  for (const id of imageIds(items)) {
    const bytes = await load(id);
    if (await imageId(bytes) !== id) throw new Error("图片校验失败，请重新导出。");
    images[id] = imageDataUrl(id, bytes);
  }
  return images;
}

export async function readBackup(raw: string) {
  const input = JSON.parse(raw);
  const { items } = backupSchema.parse(input);
  const files = new Map<string, Blob>();
  if (input.images !== undefined) {
    for (const id of imageIds(items)) {
      const value = input.images?.[id];
      const type = imageMime(id);
      const prefix = "data:" + type + ";base64,";
      if (typeof value !== "string" || !value.startsWith(prefix) || value.length > prefix.length + Math.ceil(imageLimit / 3) * 4) {
        throw new Error("备份中的图片缺失或格式有误。");
      }
      const bytes = Uint8Array.from(atob(value.slice(prefix.length)), c => c.charCodeAt(0));
      if (await imageId(bytes) !== id) throw new Error("备份中的图片已损坏。");
      files.set(id, new Blob([bytes], { type }));
    }
  }
  return { items, files };
}
