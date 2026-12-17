import { makeNote, type Note } from "./knowledge.ts";

export type Planet = {
  label: string;
  color: string;
  type: string;
  title: string;
  body: string;
  quote?: string;
  lang?: "en" | "ja";
  links: [number, string][];
};

type Question = { q: string; answers: string[]; correct: number; id: number; why: string };

export const lesson: Planet[] = [
  {
    label: "Incident",
    color: "#75cfff",
    type: "ITSM · 事件管理",
    title: "VPN 恢复了，就能结案吗？",
    body: "切换到备用线路后，先请受影响的用户重新连接。确认服务恢复、记录处理经过，再按约定流程结案。根因调查可以继续。",
    links: [[1,"同一故障反复出现"], [4,"向日本客户汇报"], [5,"用英语交接进度"]],
  },
  {
    label: "Problem",
    color: "#ff9362",
    type: "ITSM · 问题管理",
    title: "一周内第三次断线",
    body: "每次切换线路都能恢复访问，断线原因却仍不清楚。把三次事件关联起来，对照故障时间、配置变动和日志，验证它们是否有共同原因。",
    links: [[3,"查看受影响的服务"], [2,"安排永久修复"], [4,"向日本客户汇报调查进度"]],
  },
  {
    label: "Change",
    color: "#ffd98e",
    type: "ITSM · 变更管理",
    title: "修复措施如何上线？",
    body: "团队已在测试环境验证修复。上线前需要明确影响范围、风险、实施窗口和回退条件，并按变更类型完成相应审批。",
    links: [[3,"确认依赖关系"], [1,"核对根因与修复方案"], [5,"准备英文交接"]],
  },
  {
    label: "CMDB",
    color: "#82e8f8",
    type: "ITOM · 配置管理",
    title: "一台网关影响哪些业务？",
    body: "沿已记录的依赖关系，从 VPN 网关找到依赖它的远程接入服务。再结合监控和用户反馈，核实哪些业务真的受到了影响。",
    links: [[6,"判断是否需要升级"], [0,"优先恢复访问"], [2,"评估变更影响"]],
  },
  {
    label: "日语汇报",
    color: "#ff99bb",
    type: "日本語 · 客户沟通",
    title: "已恢复，原因仍在调查",
    body: "先说明哪些服务已经恢复，再交代调查进度和下次汇报的时机。",
    quote: "VPN接続の復旧を確認いたしました。原因は現在調査中です。詳細が分かり次第、改めてご報告いたします。",
    lang: "ja",
    links: [[5,"切换到英语表达"], [1,"跟进根因调查"], [0,"核对恢复情况"]],
  },
  {
    label: "英语表达",
    color: "#c3a6ff",
    type: "English · 技术交接",
    title: "用英语交接恢复进度",
    body: "服务已经恢复，但根因尚未查明时，直接说明恢复了什么，以及哪些工作还在继续。",
    quote: "We restored VPN access by switching to the backup link. We’re still investigating the root cause.",
    lang: "en",
    links: [[4,"切换到日语汇报"], [0,"确认服务恢复"], [1,"跟进根因调查"]],
  },
  {
    label: "重大事件",
    color: "#79f2bf",
    type: "ITSM · Major Incident",
    title: "多人断线，要升级吗？",
    body: "核实受影响的关键业务、用户范围和可用的替代方案。对照组织的重大事件标准，决定是否提请升级，并安排协调与定期沟通。",
    links: [[3,"分析业务影响"], [4,"准备客户通知"], [0,"跟进服务恢复"]],
  },
];

export const quiz: Question[] = [
  {
    q: "员工突然无法通过 VPN 办公。已有可用的备用线路，眼下优先做什么？",
    answers: ["等根因报告完成","按预案恢复访问并验证","直接关闭事件"],
    correct: 1,
    id: 0,
    why: "先让员工恢复工作。备用线路可以作为临时措施，随后还需要验证连接。",
  },
  {
    q: "服务已恢复，这却是本周第三次断线。哪个流程最适合继续查找共同原因？",
    answers: ["Problem","Incident","Change"],
    correct: 0,
    id: 1,
    why: "把多次事件关联到问题记录，可以在恢复服务后继续调查根因。",
  },
  {
    q: "准备更换网关。想先查哪些服务依赖它，你会看哪里？",
    answers: ["客户通知名单","变更日历","CMDB 中的配置项关系"],
    correct: 2,
    id: 3,
    why: "配置项关系可以帮助梳理潜在影响范围。实际影响还要结合监控和现场情况核实。",
  },
  {
    q: "根因已经验证，准备把修复部署到生产环境。哪个流程负责控制上线风险？",
    answers: ["Incident","Change","Problem"],
    correct: 1,
    id: 2,
    why: "变更管理负责评估上线风险、安排实施与回退。问题记录仍可跟进修复成效。",
  },
  {
    q: "客户问故障原因。目前只确认了服务恢复，哪句日语最准确？",
    answers: ["原因を特定し、恒久対策を完了しました。","復旧の見込みは立っておりません。","復旧を確認しました。原因は現在調査中です。"],
    correct: 2,
    id: 4,
    why: "这句话分别说明已确认的恢复情况和仍在调查的原因，没有承诺永久修复。",
  },
];

// Prompts stand on their own when a saved note is shown outside the multiple-choice lesson.
const recall = [
  "切换备用线路后，结案前还要确认和记录什么？",
  "一周内反复断线，如何跟进共同原因？",
  "准备部署永久修复时，需要控制哪些风险？",
  "如何从 VPN 网关查找可能受影响的业务？",
  "请用日语向客户说明 VPN 已恢复、原因仍在调查，并约定后续汇报。",
  "请用英语交接切换备用线路后的恢复情况和根因调查进度。",
  "判断是否升级为重大事件前，要核实哪些信息？",
];

// The case study is read-only. A lesson only becomes a private note on explicit save.
export function lessonDraft(index: number): Note {
  const entry = lesson[index];
  const fields = [entry.body, entry.quote].filter(Boolean).join("\n\n");
  return {
    ...makeNote(fields, entry.label + " · " + entry.title),
    topicIds: ["orbit"],
    aliases: [entry.label, "VPN"],
    type: entry.lang ? "表达" : "概念",
    question: recall[index],
  };
}

export type OrbitState = {
  order: number[];
  seen: number[];
  step: number | null;
  answers: number[];
};
export type OrbitAction =
  | { type: "visit"; id: number } | { type: "start" } | { type: "answer"; index: number }
  | { type: "next" } | { type: "exit" };

export const initialOrbit: OrbitState = {
  order: lesson.map((_, i) => i), seen: [0], step: null, answers: [],
};

function center(state: OrbitState, id: number, mark = true): OrbitState {
  const index = state.order.indexOf(id);
  if (index === -1) return state;
  const order = state.order.slice();
  [order[0], order[index]] = [order[index], order[0]];
  const seen = mark && !state.seen.includes(id) ? state.seen.concat(id) : state.seen;
  return { ...state, order, seen };
}

export function navigateOrbit(state: OrbitState, action: OrbitAction): OrbitState {
  const { step, answers } = state;
  switch (action.type) {
    case "visit":
      if (step === quiz.length) return center({ ...state, step: null }, action.id);
      return center(state, action.id, step === null);
    case "start":
      return { ...state, step: 0, answers: [] };
    case "answer":
      if (step === null || !quiz[step]?.answers[action.index] || answers.length !== step) return state;
      return center({ ...state, answers: answers.concat(action.index) }, quiz[step].id);
    case "next":
      if (step === null || answers.length !== step + 1 || step >= quiz.length) return state;
      return { ...state, step: step + 1 };
    case "exit":
      return center({ ...state, step: null }, state.order[0]);
  }
}

export function linked(a: Note, b: Note) {
  return a.id !== b.id && (a.relatedIds.includes(b.id) || b.relatedIds.includes(a.id));
}

// Use the saved, bidirectional links before nearby notes. Never invent edges.
export function personalOrbit(pool: Note[], focus: string) {
  const center = pool.find(note => note.id === focus) ?? pool[0];
  if (!center) return [];
  const related: Note[] = [], nearby: Note[] = [];
  for (const note of pool) {
    if (note.id !== center.id) (linked(center, note) ? related : nearby).push(note);
  }
  return [center, ...related, ...nearby].slice(0, lesson.length);
}

// Positions are percentages of the sky container, independent of viewport and font scaling.
export function position(slot: number, count: number): { x: number; y: number } {
  if (slot === 0) return { x: 50, y: 45.7 };
  const slots = [[], [], [3], [3, 6], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 4, 6]];
  const angle = ((slots[count]?.[slot - 1] ?? slot) - 3) * Math.PI / 3;
  return { x: 50 + 36 * Math.cos(angle), y: 45.7 + 34.6 * Math.sin(angle) };
}
