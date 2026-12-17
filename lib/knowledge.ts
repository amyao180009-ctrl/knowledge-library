import { z } from "zod";
import { maxNoteText, richToText, validateRichDocument } from "./rich-notes.ts";

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const ids = z.array(id).max(50);
const shortList = z.array(z.string().min(1).max(80)).max(40);
const date = z.string().datetime();
export const noteTypeGroups = {
  知识理解: ["概念", "原理", "对比辨析"],
  实战记录: ["方案设计", "操作步骤", "代码片段", "排障", "案例复盘"],
  语言学习: ["词汇", "语法", "表达", "翻译对照"],
  工作参考: ["沟通模板", "检查清单", "参考资料"],
} as const;
export const noteTypes = [
  ...noteTypeGroups.知识理解, ...noteTypeGroups.实战记录,
  ...noteTypeGroups.语言学习, ...noteTypeGroups.工作参考, "其他",
] as const;

const sourceLink = z.string().max(2048).refine(value => {
  if (!value) return true;
  try {
    return ["https:", "http:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}, "请输入有效的网页地址");

const reviewSchema = z.object({
  rating: z.enum(["forgot", "uncertain", "learned"]),
  streak: z.number().int().min(0).max(1000),
  lastAt: date,
  dueAt: date,
});

const noteSchema = z.object({
  id,
  title: z.string().trim().min(1).max(140),
  body: z.string().max(maxNoteText),
  richBody: z.unknown().optional(),
  type: z.enum(noteTypes),
  topicIds: ids,
  aliases: shortList,
  relatedIds: ids,
  source: sourceLink,
  question: z.string().max(300),
  favorite: z.boolean(),
  review: reviewSchema.nullable(),
  createdAt: date,
  updatedAt: date,
}).transform((note, context) => {
  try {
    const { richBody: input, ...fields } = note;
    const richBody = input === undefined ? undefined : validateRichDocument(input);
    const body = richBody ? richToText(richBody) : fields.body.trim();
    if (!body.trim() || body.length > maxNoteText) throw new Error("请输入可保存的笔记正文。");
    return { ...fields, body, ...(richBody && { richBody }) };
  } catch (error) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: error instanceof Error ? error.message : "正文格式有误。" });
    return z.NEVER;
  }
});

const topicSchema = z.object({
  id,
  name: z.string().trim().min(1).max(60),
  group: z.string().trim().min(1).max(60),
});

const sceneSchema = z.object({
  id,
  name: z.string().trim().min(1).max(60),
  description: z.string().max(110),
  topicIds: ids,
  mode: z.enum(["search", "review"]),
  query: z.string().max(400),
  pinned: z.boolean(),
});

export const itemSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("note"), value: noteSchema }),
  z.object({ kind: z.literal("topic"), value: topicSchema }),
  z.object({ kind: z.literal("scene"), value: sceneSchema }),
]);
export const keySchema = z.object({ kind: z.enum(["note", "topic", "scene"]), id });
export const revisionSchema = id.nullable();
export const backupSchema = z.object({
  format: z.literal("knowledge-library"),
  version: z.literal(1),
  items: z.array(itemSchema).max(20000),
});

export type Note = z.infer<typeof noteSchema>;
export type Topic = z.infer<typeof topicSchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type Item = z.infer<typeof itemSchema>;
export type Row = Item & { revision: string };
export type Rating = z.infer<typeof reviewSchema>["rating"];

export function backupPayload(items: Item[]) {
  return { format: "knowledge-library" as const, version: 1 as const, items };
}

export const DEFAULT_TOPICS: Topic[] = [
  { id: "english", name: "英语", group: "语言学习" },
  { id: "japanese", name: "日语", group: "语言学习" },
  { id: "hrsd", name: "HRSD", group: "ServiceNow" },
  { id: "itsm", name: "ITSM", group: "ServiceNow" },
  { id: "itom", name: "ITOM", group: "ServiceNow" },
  { id: "orbit", name: "知识星图", group: "互动学习" },
];

export const DEFAULT_SCENES: Scene[] = [
  { id: "troubleshoot", name: "排查 ServiceNow", description: "查报错、配置和解决步骤", topicIds: ["hrsd", "itsm", "itom"], mode: "search", query: "", pinned: true },
  { id: "reporting", name: "给日本客户汇报", description: "日文表达、汇报范例和技术笔记", topicIds: ["japanese", "hrsd", "itsm", "itom"], mode: "search", query: "", pinned: true },
  { id: "english-review", name: "复习英语", description: "回顾短语、搭配和常用例句", topicIds: ["english"], mode: "review", query: "", pinned: true },
];

export function makeNote(body: string, title = "", now = new Date()): Note {
  return noteFromText(crypto.randomUUID(), title, body, now.toISOString());
}

function noteFromText(noteId: string, title: string, body: string, timestamp: string): Note {
  const cleanBody = body.trim().replace(/\r\n?/g, "\n");
  const firstLine = cleanBody.split("\n", 1)[0].replace(/^#{1,6}\s+/, "").trim();
  return {
    id: noteId,
    title: title.trim() || Array.from(firstLine).slice(0, 90).join("") || "未命名笔记",
    body: cleanBody,
    type: "其他",
    topicIds: [],
    aliases: [],
    relatedIds: [],
    source: "",
    question: "",
    favorite: false,
    review: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function example(id: string, title: string, body: string, fields: Partial<Note>): Note {
  return { ...noteFromText(id, title, body, "2026-12-09T00:00:00.000Z"), ...fields };
}

export const EXAMPLE_NOTES: Note[] = [
  example("example-lens", "AI Lens · 取得日期的判定", "先从证书上识别日期和对应项目名。\n优先采用认定日、合格日或取得日。缺少这些日期时，再考虑证书发放日。\n排除出生日期、有效期限，以及证书再发、补发或再交付的日期。日文标签常见「再発行日」「再交付日」。\n测试时可准备一份同时写有合格日和再交付日的证书，确认取得日期仍取合格日。", {
    type: "操作步骤", topicIds: ["hrsd"], aliases: ["取得年月日", "再発行日", "qualification acquisition date", "证书再发日期"], question: "证书上同时有合格日和再交付日，应该取哪个作为取得日期？",
  }),
  example("example-japanese", "故障恢复后如何向日本客户汇报", "サービスの復旧を確認しました。\n現在、正常にご利用いただける状態です。\n原因の詳細については、確認が取れ次第、改めてご報告いたします。\n第一句用于确认服务已经恢复。仍在调查的原因可以在后续另行汇报。", {
    type: "表达", topicIds: ["japanese", "itsm"], aliases: ["客户汇报", "復旧報告", "已确认恢复"], relatedIds: ["example-incident", "example-restore"], question: "用日语向客户说明，已确认故障服务恢复，原因确认后再汇报。",
  }),
  example("example-incident", "Incident 与 Problem 的处理目标", "Incident 处理的目标是尽快恢复服务。对于达到组织重大故障标准的事件，可以启动 Major Incident 协调流程。\nProblem 用于调查根因和管理已知错误。故障反复发生时，可以跟进 Problem 记录。\n永久修复涉及生产配置调整时，可在 Change 中评估风险并控制实施。", {
    type: "概念", topicIds: ["itsm"], aliases: ["事件管理", "インシデント", "重大故障", "root cause"], relatedIds: ["example-japanese"], question: "VPN 已经恢复，但同类故障反复发生。接下来用什么流程跟进根因？",
  }),
  example("example-discovery", "Discovery 排查时先看哪里", "确认发现计划、目标 IP 和使用的 MID Server。\n再查看 Discovery Status 及相关 ECC Queue 记录，按执行进度定位到具体失败步骤。\n涉及凭据时，记录凭据类型和验证结果，避免把密码写进排障笔记。", {
    type: "排障", topicIds: ["itom"], aliases: ["发现", "MID Server", "ECC Queue"], question: "一次 Discovery 没有发现目标设备，你会先查看哪些记录？",
  }),
  example("example-restore", "restore service · 恢复服务", "restore service 表示恢复服务。\nThe team restored service after switching to the backup connection.\n团队切换到备用连接后恢复了服务。\n常见表达还有 service restoration、restore normal operation。", {
    type: "词汇", topicIds: ["english", "itsm"], aliases: ["恢复服务", "服务恢复", "復旧", "service restoration"], relatedIds: ["example-incident"], question: "用英文表达「团队切换到备用连接后恢复了服务」。",
  }),
  example("example-sla", "task_sla · 从任务查看 SLA", "核对 task_sla 上关联的任务、SLA 定义和阶段。\n排查计时异常时，依次检查开始、暂停和停止条件，再对照业务时段与事件时间。", {
    type: "操作步骤", topicIds: ["hrsd", "itsm"], aliases: ["Task SLA", "暂停计时", "SLA 计时"], question: "SLA 计时与预期不同，可以先核对哪些条件？",
  }),
];

export function normalize(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/\s+/gu, " ").trim();
}

const terminology = [
  ["证书", "資格証明書", "資格証", "certificate"],
  ["再发", "补发", "重发", "再发行", "再発行", "再交付", "reissue", "reissued"],
  ["取得日", "取得日期", "取得年月日", "资格取得日", "acquisition date", "date obtained"],
  ["恢复服务", "服务恢复", "復旧", "restore service", "service restoration"],
  ["事件管理", "インシデント", "incident", "incident management"],
  ["重大故障", "重大インシデント", "major incident"],
  ["根因", "根本原因", "root cause"],
  ["故障", "障害", "outage"],
  ["客户汇报", "顧客報告", "客户报告", "報告"],
].map(group => group.map(normalize));

const segmenter = new Intl.Segmenter(["zh", "ja"], { granularity: "word" });
const ignored = new Set(["为什么", "怎么", "如何", "可以", "需要", "请问", "一下", "会被", "什么", "the", "for", "how", "does", "can", "what", "why", "when", "with"]);

function contains(text: string, term: string) {
  let index = text.indexOf(term);
  if (index === -1 || /[^\x00-\x7F]/.test(term)) return index !== -1;
  while (index !== -1) {
    const before = text.charAt(index - 1);
    const after = text.charAt(index + term.length);
    if (!/[a-z0-9_]/.test(before) && !/[a-z0-9_]/.test(after)) return true;
    index = text.indexOf(term, index + 1);
  }
  return false;
}

function queryTerms(query: string) {
  const words = Array.from(segmenter.segment(query))
    .filter(x => x.isWordLike && x.segment.length >= 2 && !ignored.has(x.segment))
    .map(x => x.segment);
  const synonyms = terminology.filter(group => group.some(term => contains(query, term))).flat();
  return { direct: Array.from(new Set([query, ...words])), synonyms: Array.from(new Set(synonyms)) };
}

export type Snippet = { text: string; line: number };
export function getSnippet(body: string, needles: string[]): Snippet {
  const lines = body.split("\n");
  let bestLine = lines.findIndex(line => line.trim());
  bestLine = Math.max(bestLine, 0);
  let bestCoverage = 0;
  for (const [index, line] of lines.entries()) {
    const normalized = normalize(line);
    const coverage = needles.reduce((sum, needle) => sum + (contains(normalized, needle) ? needle.length : 0), 0);
    if (coverage > bestCoverage) {
      bestCoverage = coverage;
      bestLine = index;
    }
  }
  const text = lines[bestLine].trim();
  const lineText = normalize(text);
  const match = needles.map(needle => lineText.indexOf(needle)).find(index => index >= 0);
  const start = Math.max(0, (match ?? 0) - 32);
  const end = Math.min(text.length, start + 150);
  return { text: (start > 0 ? "…" : "") + text.slice(start, end) + (end < text.length ? "…" : ""), line: bestLine };
}

export type SearchFilters = {
  topicIds?: string[];
  view?: "all" | "inbox" | "favorites";
  type?: Note["type"] | "";
};

export type SearchHit = { note: Note; score: number; snippet: Snippet; matches: string[] };

export function searchNotes(notes: Note[], input: string, topics: Topic[], filters: SearchFilters = {}): SearchHit[] {
  const query = normalize(input).slice(0, 400);
  const { direct, synonyms } = query ? queryTerms(query) : { direct: [], synonyms: [] };
  const visible = notes.filter(note =>
    (!filters.topicIds?.length || filters.topicIds.some(id => note.topicIds.includes(id))) &&
    (filters.view !== "inbox" || note.topicIds.length === 0) &&
    (filters.view !== "favorites" || note.favorite) &&
    (!filters.type || note.type === filters.type),
  );

  return visible.flatMap(note => {
    if (!query) return [{ note, score: 0, snippet: getSnippet(note.body, []), matches: [] }];
    const title = normalize(note.title);
    const aliases = note.aliases.map(normalize);
    const body = normalize(note.body);
    const context = normalize([
      note.type, note.question, note.source, ...topics.filter(x => note.topicIds.includes(x.id)).map(x => x.name + " " + x.group),
    ].join(" "));
    const allTerms = Array.from(new Set([...direct, ...synonyms]));
    const matches: string[] = [];
    let score = title === query ? 90 : aliases.includes(query) ? 72 : 0;
    for (const term of allTerms) {
      const strength = term === query ? 5 : direct.includes(term) ? 2 : 1;
      if (contains(title, term) || aliases.some(alias => contains(alias, term))) {
        score += strength * 7;
      } else if (contains(body, term)) {
        score += strength * 3;
      } else if (contains(context, term)) {
        score += strength;
      } else {
        continue;
      }
      matches.push(term);
    }
    if (!score) return [];
    return [{ note, score, snippet: getSnippet(note.body, matches), matches }];
  }).sort((a, b) => b.score - a.score || b.note.updatedAt.localeCompare(a.note.updatedAt));
}

export type MapBranch = { id: string; name: string; notes: Note[] };
export function buildMap(notes: Note[], topics: Topic[], topicId = "", focusId = ""): MapBranch[] {
  if (focusId) {
    const focused = notes.find(note => note.id === focusId);
    return focused ? [{
      id: focusId,
      name: "相关笔记",
      notes: notes.filter(note => note.id !== focusId && (focused.relatedIds.includes(note.id) || note.relatedIds.includes(focusId))),
    }] : [];
  }
  if (topicId === "inbox") return [{ id: "inbox", name: "待整理", notes: notes.filter(note => !note.topicIds.length) }];
  if (topicId) {
    return noteTypes.map(type => ({ id: type, name: type, notes: notes.filter(note => note.topicIds.includes(topicId) && note.type === type) }))
      .filter(branch => branch.notes.length);
  }
  return [
    ...topics.map(topic => ({ id: topic.id, name: topic.name, notes: notes.filter(note => note.topicIds.includes(topic.id)) })),
    { id: "inbox", name: "待整理", notes: notes.filter(note => note.topicIds.length === 0) },
  ].filter(branch => branch.notes.length);
}

export function getReviewQueue(notes: Note[], topicIds: string[], now: Date) {
  const today = now.toISOString();
  return notes.filter(note => (!topicIds.length || topicIds.some(id => note.topicIds.includes(id))) && (!note.review || note.review.dueAt <= today))
    .sort((a, b) => (a.review?.dueAt ?? a.createdAt).localeCompare(b.review?.dueAt ?? b.createdAt));
}

export function reviewNote(note: Note, rating: Rating, now: Date): Note {
  const streak = rating === "learned" ? Math.min(1000, (note.review?.streak ?? 0) + 1) : 0;
  const learnedDays = [7, 14, 30, 60];
  const days = rating === "forgot" ? 1 : rating === "uncertain" ? 3 : learnedDays[Math.min(streak - 1, learnedDays.length - 1)];
  return {
    ...note,
    review: { rating, streak, lastAt: now.toISOString(), dueAt: new Date(now.getTime() + days * 86400000).toISOString() },
  };
}

export function reviewQuestion(note: Note) {
  if (note.question) return note.question;
  const prompts: Partial<Record<Note["type"], string>> = {
    概念: "用自己的话解释「{title}」，并想一个使用场景。",
    原理: "「{title}」是如何运作的？哪些条件会影响结果？",
    对比辨析: "「{title}」里最容易混淆的地方是什么？举例说明怎么区分。",
    方案设计: "「{title}」要解决什么问题？为什么选这个方案？",
    操作步骤: "回忆「{title}」的关键步骤和检查点。",
    代码片段: "回忆「{title}」的输入、关键逻辑和输出。",
    排障: "遇到「{title}」时，你会先检查什么？",
    案例复盘: "回顾「{title}」，下次遇到类似情况你会怎么做？",
    词汇: "回忆「{title}」的意思，并试着说一个例句。",
    表达: "想一个可以使用「{title}」的场景，用自己的话表达一遍。",
    语法: "说明「{title}」的用法，并想一个例句。",
    翻译对照: "试着翻译「{title}」，再对照原文检查关键词。",
    沟通模板: "「{title}」适合发给谁？使用前需要替换哪些内容？",
    检查清单: "不看笔记，列出「{title}」最容易遗漏的检查项。",
    参考资料: "遇到什么问题时，你会查阅「{title}」？",
  };
  return (prompts[note.type] ?? "回忆「{title}」里你想记住的内容。").replace("{title}", note.title);
}

export function parseBackup(raw: string): Item[] {
  return backupSchema.parse(JSON.parse(raw)).items;
}

export function mergeDefaults<T extends { id: string }>(defaults: T[], changes: T[]) {
  const merged = new Map(defaults.map(item => [item.id, item]));
  for (const item of changes) merged.set(item.id, item);
  return Array.from(merged.values());
}
