import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_TOPICS, itemSchema, makeNote, parseBackup, searchNotes } from "../lib/knowledge.ts";
import { plainToRich, richToText, richToMarkdown, validateRichDocument } from "../lib/rich-notes.ts";

const p = (text, marks) => ({
  type: "paragraph",
  ...(text ? { content: [{ type: "text", text, ...(marks ? { marks } : {}) }] } : {}),
});
const row = (values, head = false) => ({
  type: "tableRow",
  content: values.map(text => ({ type: head ? "tableHeader" : "tableCell", content: [p(text)] })),
});
const example = {
  type: "doc",
  content: [
    p("取得年月日", [
      { type: "bold" },
      { type: "textStyle", attrs: { fontFamily: "Meiryo", fontSize: "24px", color: "#b42318", backgroundColor: "#fff0aa" } },
    ]),
    { type: "table", content: [row(["项目", "例子"], true), row(["日文", "再発行日"]), row(["英文", "date of reissue"])] },
    p("保留原文"),
  ],
};

test("old text opens in the editor without losing line breaks or indentation", () => {
  const text = "旧笔记\n  var field = task_sla;\n\n最後";
  assert.equal(richToText(plainToRich(text)), text);
  const old = itemSchema.parse({ kind: "note", value: makeNote(text) });
  assert.equal(old.value.body, text);
  assert.equal(old.value.richBody, undefined);
});

test("formatted text and table cells survive JSON save and backup restore", () => {
  const value = itemSchema.parse({ kind: "note", value: { ...makeNote("过时的搜索内容"), richBody: example } });
  assert.deepEqual(value.value.richBody.content[0], example.content[0]);
  assert.equal(value.value.body, "取得年月日\n项目\t例子\n日文\t再発行日\n英文\tdate of reissue\n保留原文");
  const backup = { format: "knowledge-library", version: 1, items: [value] };
  assert.deepEqual(parseBackup(JSON.stringify(backup))[0], value);
});

test("searches can locate the table row containing an original note fragment", () => {
  const { value } = itemSchema.parse({ kind: "note", value: { ...makeNote("日期示例"), richBody: example } });
  const [hit] = searchNotes([value], "date of reissue", DEFAULT_TOPICS);
  assert.deepEqual(hit.snippet, { line: 3, text: "英文\tdate of reissue" });
});

test("native color strings are normalized and unsafe styles and links are dropped", () => {
  const changed = validateRichDocument({ type: "doc", content: [
    p("示例", [
      { type: "textStyle", attrs: { color: "rgb(255, 0, 10)", backgroundColor: "url(javascript:alert(1))", fontSize: "400vh", fontFamily: "x;display:none" } },
      { type: "link", attrs: { href: "javascript:alert(1)" } },
    ]),
  ] });
  assert.deepEqual(changed.content[0].content[0].marks, [
    { type: "textStyle", attrs: { color: "#ff000a" } },
  ]);
  assert.throws(() => validateRichDocument({ type: "doc", content: [{ type: "iframe" }] }));
});

test("Markdown export keeps table rows and emphasis", () => {
  const markdown = richToMarkdown(validateRichDocument(example));
  assert.match(markdown, /\*\*.*取得年月日.*\*\*/);
  assert.match(markdown, /\| 项目 \| 例子 \|\n\| --- \| --- \|\n\| 日文 \| 再発行日 \|/);
});
