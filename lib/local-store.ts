import { itemSchema, type Item, type Row } from "./knowledge.ts";
import { imageIds, syncPictures } from "./note-images.ts";

type Change =
  | { type: "load" }
  | { type: "merge"; items: Item[] }
  | { type: "save"; item: Item; revision: string | null }
  | { type: "delete"; kind: Item["kind"]; id: string; revision: string | null };

const dbName = "personal-knowledge-library-v1";
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error("此环境无法保存笔记，请在启用网站存储的浏览器中打开。"));
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("entries");
      request.result.createObjectStore("images");
    };
    request.onerror = () => reject(new Error("无法打开本机知识库，请检查浏览器的网站存储权限。"));
    request.onblocked = () => reject(new Error("请关闭其他知识库标签页，再重试。"));
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
}

function get<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

const key = (row: Item) => row.kind + "/" + row.value.id;
function validateRow(row: Row): Row {
  return { ...itemSchema.parse(row), revision: row.revision };
}

// Read revisions and commit all note and image changes in one IndexedDB transaction.
export async function library(change: Change = { type: "load" }, files = new Map<string, Blob>()) {
  const db = await openDatabase();
  try {
    const reading = change.type === "load";
    const tx = db.transaction(["entries", "images"], reading ? "readonly" : "readwrite");
    const records = tx.objectStore("entries");
    const images = tx.objectStore("images");
    const done = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error || new Error("未能保存，请重试。"));
    });
    try {
      const [values, keys, blobs] = await Promise.all([
        get<Row[]>(records.getAll()), get(images.getAllKeys()), get<Blob[]>(images.getAll()),
      ]);
      const pictures = new Map(keys.map((k,i) => [String(k),blobs[i]]));
      const rows = new Map(values.map(validateRow).map(row => [key(row), row]));
      const changed: Row[] = [];
      function put(item: Item) {
        const row: Row = { ...itemSchema.parse(item), revision: crypto.randomUUID() };
        rows.set(key(row), row);
        records.put(row, key(row));
        changed.push(row);
      }
      if (change.type === "merge") {
        for (const item of change.items) if (!rows.has(key(item))) put(item);
      }
      if (change.type === "save" || change.type === "delete") {
        const id = change.type === "delete" ? change.kind + "/" + change.id : key(change.item);
        if ((rows.get(id)?.revision ?? null) !== change.revision) {
          throw new Error("另一标签页已更新此笔记，请保留当前修改，重新打开知识库后再合并。");
        }
        if (change.type === "save") put(change.item);
        else { records.delete(id); rows.delete(id); }
      }
      const items = [...rows.values()];
      const refs = new Set(imageIds(items));
      for (const id of refs) {
        if (pictures.has(id)) continue;
        const file = files.get(id);
        if (!file || reading) throw new Error("缺少原图，请从原知识库的「数据与备份」导出完整 JSON 后再导入。");
        images.put(file, id);
        pictures.set(id, file);
      }
      if (!reading) {
        for (const id of pictures.keys()) if (!refs.has(id)) {
          images.delete(id);
          pictures.delete(id);
        }
      }
      await done;
      syncPictures(pictures);
      return { items, changed };
    } catch (reason) {
      try { tx.abort(); } catch { /* Already aborted. */ }
      await done.catch(() => {});
      if (reason instanceof DOMException && reason.name === "QuotaExceededError") throw new Error("浏览器存储空间不足，保存失败。请先导出备份并释放空间。");
      throw reason;
    }
  } finally { db.close(); }
}
