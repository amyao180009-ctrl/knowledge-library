import { imageAlt, validImageId } from "./note-images.ts";
import type { ImageSources } from "./image-backup.ts";

export const fontFamilies = ["Arial", "Microsoft YaHei", "Meiryo", "Georgia", "Times New Roman", "Courier New"] as const;
const formatting = ["bold", "italic", "underline", "strike", "code"] as const;
type Formatting = (typeof formatting)[number];
export type TextStyle = { color?: string; backgroundColor?: string; fontSize?: string; fontFamily?: string };
export type RichMark = { type: Formatting } | { type: "textStyle"; attrs: TextStyle };

const blockTypes = ["paragraph", "heading", "bulletList", "orderedList", "blockquote", "codeBlock", "horizontalRule", "table", "image"] as const;
type Block = (typeof blockTypes)[number];
type NodeType = Block | "doc" | "listItem" | "tableRow" | "tableHeader" | "tableCell" | "text" | "hardBreak";
export type RichNode = {
  type: NodeType;
  content?: RichNode[];
  attrs?: { level?: number; start?: number; colspan?: number; rowspan?: number; colwidth?: number[]; imageId?: string; alt?: string };
  text?: string;
  marks?: RichMark[];
};
export type RichDocument = RichNode & { type: "doc"; content: RichNode[] };
const inline: NodeType[] = ["text", "hardBreak"];
const childTypes: Record<NodeType, readonly NodeType[]> = {
  doc: blockTypes, paragraph: inline, heading: inline, blockquote: blockTypes,
  bulletList: ["listItem"], orderedList: ["listItem"], listItem: blockTypes,
  codeBlock: ["text"], table: ["tableRow"], tableRow: ["tableHeader", "tableCell"], tableHeader: blockTypes, tableCell: blockTypes,
  text: [], hardBreak: [], horizontalRule: [], image: [],
};
const requiredChildren: NodeType[] = ["doc", "blockquote", "bulletList", "orderedList", "listItem", "table", "tableRow", "tableCell", "tableHeader"];
export const maxNoteText = 60000;

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || !value || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function boundedInteger(value: unknown, min: number, max: number, fallback: number) {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? value : fallback;
}

export function normalizeColor(value: unknown): string | undefined {
  if (typeof value !== "string") return;
  const text = value.toLowerCase().trim();
  if (/^#[0-9a-f]{6}$/.test(text)) return text;
  if (/^#[0-9a-f]{3}$/.test(text)) return "#" + [...text.slice(1)].map(ch => ch + ch).join("");
  const rgb = /^rgb\(\s*(\d{1,3})[,\s]+\s*(\d{1,3})[,\s]+\s*(\d{1,3})\s*\)$/.exec(text);
  if (rgb && rgb.slice(1).every(channel => Number(channel) <= 255)) {
    return "#" + rgb.slice(1).map(channel => Number(channel).toString(16).padStart(2, "0")).join("");
  }
}

function marks(raw: unknown): RichMark[] {
  if (!Array.isArray(raw)) return [];
  const safe: RichMark[] = [];
  for (const value of raw.slice(0, 12)) {
    const mark = record(value);
    if (mark.type === "textStyle") {
      const values = record(mark.attrs);
      const attrs: TextStyle = {};
      const color = normalizeColor(values.color);
      const background = normalizeColor(values.backgroundColor);
      const size = typeof values.fontSize === "string" ? values.fontSize.trim().match(/^(\d{1,2})px$/i) : null;
      const family = typeof values.fontFamily === "string" ? values.fontFamily.trim().replace(/^["']|["']$/g, "") : "";
      if (color) attrs.color = color;
      if (background) attrs.backgroundColor = background;
      if (size && Number(size[1]) >= 8 && Number(size[1]) <= 72) attrs.fontSize = Number(size[1]) + "px";
      const allowedFamily = fontFamilies.find(font => font.toLowerCase() === family.toLowerCase());
      if (allowedFamily) attrs.fontFamily = allowedFamily;
      if (Object.keys(attrs).length) safe.push({ type: "textStyle", attrs });
    } else {
      const type = formatting.find(type => type === mark.type);
      if (type) safe.push({ type });
    }
  }
  return safe;
}

export function validateRichDocument(input: unknown): RichDocument {
  let nodeCount = 0;
  let textLength = 0;

  function visit(value: unknown, allowed: readonly NodeType[], depth: number): RichNode {
    const source = record(value);
    const type = allowed.find(kind => kind === source.type);
    if (!type || ++nodeCount > 12000 || depth > 24) throw new Error("正文格式过于复杂，请缩短或拆成多条笔记。");
    if (type === "text") {
      if (typeof source.text !== "string" || !source.text) throw new Error("正文中有无法读取的文字。");
      textLength += source.text.length;
      if (textLength > maxNoteText) throw new Error("正文最多可保存 60,000 个字符。");
      const styles = marks(source.marks);
      return { type, text: source.text, ...(styles.length > 0 && { marks: styles }) };
    }
    if (type === "hardBreak" || type === "horizontalRule") return { type };
    if (type === "image") {
      const { imageId, alt } = record(source.attrs);
      if (!validImageId(imageId)) throw new Error("图片信息不完整，请重新插入。");
      return { type, attrs: { imageId, alt: imageAlt(alt) } };
    }
    const children = Array.isArray(source.content) ? source.content.map(child => visit(child, childTypes[type], depth + 1)) : [];
    if (requiredChildren.includes(type) && !children.length) throw new Error("正文中有不完整的段落或表格。");
    const node: RichNode = { type, ...(children.length > 0 && { content: children }) };
    const attrs = record(source.attrs);
    if (type === "heading") node.attrs = { level: boundedInteger(attrs.level, 1, 3, 2) };
    if (type === "orderedList") node.attrs = { start: boundedInteger(attrs.start, 1, 99999, 1) };
    if (type === "tableCell" || type === "tableHeader") {
      const colspan = boundedInteger(attrs.colspan, 1, 120, 1);
      const rowspan = boundedInteger(attrs.rowspan, 1, 120, 1);
      const colwidth = Array.isArray(attrs.colwidth) ? attrs.colwidth.slice(0, colspan).map(width => boundedInteger(width, 25, 1600, 0)) : [];
      if (colspan > 1 || rowspan > 1 || colwidth.some(Boolean)) {
        node.attrs = { ...(colspan > 1 && { colspan }), ...(rowspan > 1 && { rowspan }), ...(colwidth.some(Boolean) && { colwidth }) };
      }
    }
    return node;
  }

  const document = visit(input, ["doc"], 0) as RichDocument;
  if (JSON.stringify(document).length > 220000) throw new Error("正文格式较多，请拆成多条笔记后保存。");
  return document;
}

export function plainToRich(text: string): RichDocument {
  return {
    type: "doc",
    content: text.replace(/\r\n?/g, "\n").split("\n").map(line => ({
      type: "paragraph",
      ...(line && { content: [{ type: "text", text: line }] }),
    })),
  };
}

function inlineText(node: RichNode): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  return (node.content ?? []).map(inlineText).join("");
}

export function richLines(node: RichNode): string[] {
  switch (node.type) {
    case "image":
      return [["[图片]", node.attrs?.alt].filter(Boolean).join(" ")];
    case "table":
      return (node.content ?? []).map(row => (row.content ?? []).map(cell => richLines(cell).join(" ")).join("\t"));
    case "doc":
    case "blockquote":
    case "orderedList":
    case "bulletList":
    case "listItem":
    case "tableCell":
    case "tableHeader":
      return (node.content ?? []).flatMap(richLines);
    default:
      return inlineText(node).split("\n");
  }
}

export function richToText(document: RichDocument) {
  return richLines(document).join("\n");
}

function escapeMarkdown(raw: string) {
  return raw.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/([\\*_#\[\]\x60~])/g, "\\$1");
}

function htmlText(raw: string) {
  return raw.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function styleString(style: TextStyle) {
  return [
    style.color && "color:" + style.color,
    style.backgroundColor && "background-color:" + style.backgroundColor,
    style.fontSize && "font-size:" + style.fontSize,
    style.fontFamily && "font-family:" + style.fontFamily,
  ].filter(Boolean).join(";");
}

function inlineMarkdown(node: RichNode, html = false, images: ImageSources = {}): string {
  if (node.type === "image") {
    const id = node.attrs!.imageId!;
    const src = images[id] || "knowledge-images/" + id;
    const alt = node.attrs?.alt || "图片";
    return html ? '<img src="' + htmlText(src) + '" alt="' + htmlText(alt) + '">' : "![" + escapeMarkdown(alt) + "](" + src + ")";
  }
  if (node.type === "hardBreak") return "<br>";
  if (node.type !== "text") return (node.content ?? []).map(child => inlineMarkdown(child, html, images)).join("");
  let text = html ? htmlText(node.text ?? "") : escapeMarkdown(node.text ?? "");
  for (const mark of node.marks ?? []) {
    if (mark.type === "textStyle") {
      text = '<span style="' + styleString(mark.attrs) + '">' + text + "</span>";
      continue;
    }
    const tags: Record<Formatting, string> = { bold: "strong", italic: "em", underline: "u", strike: "s", code: "code" };
    const delimiters: Partial<Record<Formatting, string>> = { bold: "**", italic: "*", strike: "~~" };
    const delimiter = html ? undefined : delimiters[mark.type];
    text = delimiter ? delimiter + text + delimiter : "<" + tags[mark.type] + ">" + text + "</" + tags[mark.type] + ">";
  }
  return text;
}

function cellMarkdown(cell: RichNode, images: ImageSources, html = false) {
  return (cell.content ?? []).map(child => inlineMarkdown(child, html, images)).join("<br>");
}

function tableMarkdown(node: RichNode, images: ImageSources) {
  const rows = node.content ?? [];
  const header = rows[0]?.content ?? [];
  const simpleTable = header.length && header.every(cell => cell.type === "tableHeader") &&
    rows.every(row => row.content?.length === header.length && row.content.every(cell => !cell.attrs?.colspan && !cell.attrs?.rowspan));
  if (simpleTable) {
    const lines = rows.map(row => "| " + (row.content ?? []).map(cell => cellMarkdown(cell, images).replace(/\|/g, "\\|")).join(" | ") + " |");
    lines.splice(1, 0, "| " + header.map(() => "---").join(" | ") + " |");
    return lines.join("\n");
  }
  return "<table>\n" + rows.map(row => "<tr>" + (row.content ?? []).map(cell => {
    const tag = cell.type === "tableHeader" ? "th" : "td";
    const columns = cell.attrs?.colspan ? ' colspan="' + cell.attrs.colspan + '"' : "";
    const rows = cell.attrs?.rowspan ? ' rowspan="' + cell.attrs.rowspan + '"' : "";
    return "<" + tag + columns + rows + ">" + cellMarkdown(cell, images, true) + "</" + tag + ">";
  }).join("") + "</tr>").join("\n") + "\n</table>";
}

function blockMarkdown(node: RichNode, images: ImageSources): string {
  switch (node.type) {
    case "heading": return "#".repeat(node.attrs?.level ?? 2) + " " + inlineMarkdown(node);
    case "paragraph": return inlineMarkdown(node);
    case "horizontalRule": return "---";
    case "image": return inlineMarkdown(node, false, images);
    case "table": return tableMarkdown(node, images);
    case "codeBlock": return inlineText(node).split("\n").map(line => "    " + line).join("\n");
    case "blockquote": return (node.content ?? []).map(child => blockMarkdown(child, images)).join("\n").split("\n").map(line => "> " + line).join("\n");
    case "bulletList":
    case "orderedList": return (node.content ?? []).map((child, i) => {
      const prefix = node.type === "orderedList" ? (i + (node.attrs?.start ?? 1)) + ". " : "- ";
      return prefix + (child.content ?? []).map(block => blockMarkdown(block, images)).join("\n").replace(/\n/g, "\n" + " ".repeat(prefix.length));
    }).join("\n");
    default: return inlineMarkdown(node);
  }
}

export function richToMarkdown(document: RichDocument, images: ImageSources = {}) {
  return document.content.map(block => blockMarkdown(block, images)).join("\n\n");
}
