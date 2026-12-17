import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_TOPICS,
  EXAMPLE_NOTES,
  buildMap,
  getReviewQueue,
  getSnippet,
  makeNote,
  noteTypes,
  parseBackup,
  reviewNote,
  searchNotes,
} from "../lib/knowledge.ts";

const notes = EXAMPLE_NOTES;
const now = new Date("2026-12-09T12:00:00Z");

test("importing knowledge and example records never consumes random identifiers", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  try {
    Object.defineProperty(globalThis, "crypto", {
      configurable: true,
      get() { throw new Error("Random identifiers require an active request"); },
    });
    const fresh = await import("../lib/knowledge.ts?module-initialization");
    assert.equal(fresh.EXAMPLE_NOTES[0].id, "example-lens");
  } finally {
    Object.defineProperty(globalThis, "crypto", descriptor);
  }
});

test("quick capture preserves the original body and makes an unclassified note searchable", () => {
  const note = makeNote("  问题记录\n\nsn_hr_core_case 的附件检查。  ");
  assert.equal(note.title, "问题记录");
  assert.equal(note.body, "问题记录\n\nsn_hr_core_case 的附件检查。");
  assert.deepEqual(note.topicIds, []);
  assert.equal(searchNotes([note], "sn_hr_core_case", DEFAULT_TOPICS)[0].note.id, note.id);
});

test("search identifies a table name and ranks an exact title ahead of a passing mention", () => {
  const note = { ...makeNote("写入日志时请关联 task_sla"), title: "日志" };
  const primary = { ...makeNote("配置经过时长和暂停条件"), title: "task_sla" };
  assert.equal(searchNotes([note, primary], "ＴＡＳＫ＿ＳＬＡ", DEFAULT_TOPICS)[0].note.id, primary.id);
});

test("a technical identifier will not match two adjacent copies inside another identifier", () => {
  const note = makeNote("task_slatask_sla");
  assert.deepEqual(searchNotes([note], "task_sla", DEFAULT_TOPICS), []);
});

test("search finds the relevant paragraph using words in a natural question", () => {
  const first = searchNotes(notes, "为什么证书再发日期会被当成取得日", DEFAULT_TOPICS)[0];
  assert.equal(first.note.id, "example-lens");
  assert.match(first.snippet.text, /再发|再発|取得/);
  assert.ok(first.snippet.line >= 0);
});

test("known aliases and personal aliases are searchable across languages", () => {
  assert.ok(searchNotes(notes, "恢复服务", DEFAULT_TOPICS).some(x => x.note.id === "example-restore"));
  const note = { ...makeNote("交付后的可用性跟踪"), aliases: ["稼働確認", "operation check"] };
  assert.equal(searchNotes([note], "operation check", DEFAULT_TOPICS)[0].note.id, note.id);
});

test("topic filters match any selected topic and leave unrelated notes out", () => {
  const ids = searchNotes(notes, "", DEFAULT_TOPICS, { topicIds: ["japanese", "itsm"] }).map(x => x.note.id);
  assert.ok(ids.includes("example-incident") && ids.includes("example-japanese"));
  assert.ok(!ids.includes("example-discovery"));
});

test("matched snippets point to the original line", () => {
  assert.deepEqual(getSnippet("第一行\n术语 Incident", ["incident"]), { text: "术语 Incident", line: 1 });
});

test("maps include multi-topic notes and use only existing related cards", () => {
  const map = buildMap(notes, DEFAULT_TOPICS);
  assert.ok(map.find(x => x.id === "japanese")?.notes.some(n => n.id === "example-japanese"));
  assert.ok(map.find(x => x.id === "itsm")?.notes.some(n => n.id === "example-japanese"));
  const related = buildMap(notes.filter(n => n.id !== "example-japanese"), DEFAULT_TOPICS, "", "example-incident");
  assert.ok(related.flatMap(x => x.notes).every(n => n.id !== "example-japanese"));
});

test("review ratings defer correctly and preserve progress for unrelated cards", () => {
  const one = reviewNote(notes[0], "forgot", now);
  const two = reviewNote(notes[1], "uncertain", now);
  const three = reviewNote(notes[2], "learned", now);
  assert.equal(one.review.dueAt, "2026-12-10T12:00:00.000Z");
  assert.equal(two.review.dueAt, "2026-12-12T12:00:00.000Z");
  assert.equal(three.review.dueAt, "2026-12-16T12:00:00.000Z");
  assert.deepEqual(getReviewQueue([one,two,three], [], new Date("2026-12-11T12:00:00Z")).map(n=>n.id), [one.id]);
});

test("backups preserve linked notes and review dates and reject malformed records", () => {
  const example = reviewNote(notes[0], "learned", now);
  const value = { format: "knowledge-library", version: 1, items: [{ kind: "note", value: example }] };
  assert.deepEqual(parseBackup(JSON.stringify(value)), value.items);
  assert.throws(() => parseBackup(JSON.stringify({ ...value, items: [{ kind:"note", value: { id:"broken" } }] })));
});

test("old and new note types survive backup, filtering and topic maps", () => {
  const legacy = ["概念", "操作步骤", "排障", "词汇", "表达", "语法", "其他"];
  for (const type of [...legacy, "对比辨析", "代码片段", "翻译对照", "沟通模板"]) {
    assert.ok(noteTypes.includes(type), type);
  }
  assert.equal(new Set(noteTypes).size, noteTypes.length);
  const items = noteTypes.map(type => ({
    kind: "note", value: { ...makeNote(type), type, topicIds: ["itsm"] },
  }));
  const restored = parseBackup(JSON.stringify({ format: "knowledge-library", version: 1, items })).map(item => item.value);
  const branches = buildMap(restored, DEFAULT_TOPICS, "itsm");
  for (const { value: note } of items) {
    const matches = searchNotes(restored, "", DEFAULT_TOPICS, { type: note.type });
    assert.deepEqual(matches.map(hit => hit.note.id), [note.id]);
    assert.deepEqual(branches.find(branch => branch.id === note.type)?.notes, [note]);
  }
});
