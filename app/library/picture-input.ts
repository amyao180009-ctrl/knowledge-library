import { imageAlt, imageDataUrl, imageId, imageLimit, imageMime } from "../../lib/note-images.ts";

export function transferPictures(data: DataTransfer) {
  const isPicture = (file: File) => file.type.startsWith("image/") || /\.(?:png|jpe?g|jfif|webp|gif)$/i.test(file.name);
  const files = Array.from(data.files).filter(isPicture);
  if (files.length) return files;
  return Array.from(data.items ?? []).flatMap(item => {
    const file = item.kind === "file" ? item.getAsFile() : null;
    return file && isPicture(file) ? [file] : [];
  });
}

function checkPreview(src: string) {
  return new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("无法显示图片，请尝试另存为 PNG 或 JPG。"));
    img.src = src;
  });
}

export async function preparePictures(
  selection: File[], files: Map<string, Blob>, previews: Map<string, string>, check = checkPreview,
) {
  const nodes = [];
  const errors: string[] = [];
  for (const file of selection) {
    const alt = imageAlt(file.name);
    try {
      if (file.size > imageLimit) throw new Error("每张图片最大 10 MB，请缩小后重试。");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const id = await imageId(bytes);
      if (!previews.has(id)) {
        // Use the bytes read during selection for both preview and save. A local file
        // may have moved or become unavailable by the time the user saves the note.
        const src = imageDataUrl(id, bytes);
        await check(src);
        previews.set(id, src);
        files.set(id, new Blob([bytes], { type: imageMime(id) }));
      }
      nodes.push({ type: "image" as const, attrs: { imageId: id, alt } });
    } catch (error) {
      const message = error instanceof Error && /[\u3400-\u9fff]/.test(error.message)
        ? error.message : "无法读取文件，请重新选择本地图片。";
      errors.push((alt || "图片") + " · " + message);
    }
  }
  return { nodes, problem: errors.length > 1 ? errors.length + " 张图片未插入。" + errors[0] : errors[0] ?? "" };
}
