"use client";

import { BookOpen, CircleHelp, Download, FileJson, Link2, Plus, Upload, X } from "lucide-react";
import { lazy, Suspense, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { backupPayload, makeNote, noteTypeGroups, normalize, type Item, type Note, type Scene, type Topic } from "@/lib/knowledge";
import { collectImages, readBackup } from "@/lib/image-backup";
import { imageIds } from "@/lib/note-images";
import { plainToRich, richToMarkdown } from "@/lib/rich-notes";

const RichEditor = lazy(() => import("./rich-editor"));

export function Panel({ title, description, close, children, actions, variant = "drawer", wide = false }: {
  title: string; description?: string; close: () => void; children: ReactNode; actions?: ReactNode; variant?: "drawer" | "modal"; wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>("[data-initial-focus]")?.focus();
    return () => { dialog?.close(); };
  }, []);
  return (
    <dialog ref={ref} className={"panel panel-" + variant + (wide ? " panel-wide" : "")} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); close(); }}
      onClose={event => {
        // Repeated Esc can force a native close even when the editor is waiting for a decision.
        const dialog = event.currentTarget;
        if (dialog.isConnected && !dialog.open) dialog.showModal();
      }}
      onClick={event => { if (event.target === ref.current) close(); }}>
      <div className="panel-shell">
        <header className="panel-header">
          <div><h2 id={titleId}>{title}</h2>{description && <p>{description}</p>}</div>
          <div className="panel-actions">{actions}<button type="button" className="icon-button" aria-label="关闭" onClick={close}><X size={20} /></button></div>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function RulesPanel({ close }: { close: () => void }) {
  const rules = [
    ["保存笔记", "点「随手记」，粘贴内容即可保存。暂时没有专题的笔记会出现在「待整理」，正文保存后就能搜到。", "先粘贴一段 ServiceNow 排查经过，之后再补标题或专题。"],
    ["保存图片", "点「图片」选图，或直接把截图粘贴到正文。支持拖入图片，每张最大 10 MB。保存后点图可查看原图。", "选中图片后按 Delete 即可从正文移除。搜索文件名也能找到这条笔记。"],
    ["排版与表格", "选中文字后，可用工具栏调整字体、字号、字色和背景色。点「表格」选择行列数。点击单元格后，可以增删行列。", "用表格整理日语表达、中文含义和使用场景。表格里的文字也能搜到。"],
    ["查找知识", "在首页输入术语、表名、报错或一句问题。默认搜索所有专题，可按专题和类型缩小范围。", "搜 task_sla、復旧，或「证书再发日期为什么被当成取得日」。"],
    ["整理专题", "一张笔记可以加入多个专题。留好来源、术语别名和相关笔记，方便从不同入口查到它。", "把故障恢复汇报同时加入「日语」和「ITSM」。"],
    ["查看导图", "在「知识导图」选择专题。点笔记节点打开原文，或从笔记打开「关联导图」查看直接相关的卡片。", "在 ITSM 专题查看 Incident、Problem 和故障恢复通知。"],
    ["探索知识星图", "在「我的专题」打开「知识星图」。点星球切换知识点，完成 VPN 故障复盘的 5 道情境题。把笔记加入这个专题，就能在「我的星图」里探索自己的笔记。", "点 Problem，再点「向日本客户汇报调查进度」。想留作复习时，点「存为笔记」并保存。"],
    ["安排复习", "选择专题后先回忆，再查看答案。按掌握程度标记，忘记和模糊的内容会更早出现。", "忘记后 1 天再复习，模糊后 3 天。首次标为掌握后 7 天再复习。"],
    ["备份和恢复", "笔记和图片保存在当前浏览器。换设备或清除网站数据前，请在「数据与备份」导出完整 JSON。", "在另一台电脑打开知识库，选择 JSON 并合并导入。已有的笔记和复习进度会保留。"],
  ];
  return (
    <Panel title="使用规则" description="随时查阅保存、搜索和复习的操作方法。" close={close}>
      <div className="panel-content rules-content">
        {rules.map(([title, rule, example]) => <section className="rule" key={title}>
          <h3><BookOpen size={17} />{title}</h3><p>{rule}</p><p className="rule-example">{example}</p>
        </section>)}
      </div>
    </Panel>
  );
}

export function TopicPicker({ topics, selected, onChange }: {
  topics: Topic[]; selected: string[]; onChange: (next: string[]) => void;
}) {
  return <div className="topic-picker">{topics.map(topic => {
    const checked = selected.includes(topic.id);
    return <button type="button" className={"chip" + (checked ? " chip-selected" : "")}
      aria-pressed={checked} key={topic.id}
      onClick={() => onChange(checked ? selected.filter(id => id !== topic.id) : [...selected, topic.id])}>
      {topic.name}
    </button>;
  })}</div>;
}

export function NoteTypeOptions() {
  return <>
    {Object.entries(noteTypeGroups).map(([label, types]) => (
      <optgroup key={label} label={label}>
        {types.map(type => <option key={type} value={type}>{type}</option>)}
      </optgroup>
    ))}
    <option value="其他">其他</option>
  </>;
}

const typeHints: Record<Note["type"], string> = {
  概念: "解释是什么，例如 CMDB 中的配置项（CI）。",
  原理: "说明如何运作，例如 SLA 如何计算经过时间。",
  对比辨析: "区分容易混淆的知识点，例如 Incident 和 Problem 的区别。",
  方案设计: "记录需求、方案和取舍，例如如何拆分 HR Case 和任务。",
  操作步骤: "按顺序写下做法，例如如何配置重大事件触发规则。",
  代码片段: "保存可复用的代码，例如日期格式转换函数。",
  排障: "记录故障现象、原因和解决方法，例如 Discovery 找不到设备。",
  案例复盘: "回顾一次实际经历，记下结果和下次可以改进的地方。",
  词汇: "记录单词或短语的含义和搭配，例如 restore service。",
  语法: "记录句型和用法，例如日语「〜次第」的接续方式。",
  表达: "记录特定场合的一句话，例如「復旧を確認しました」。",
  翻译对照: "把原文和译文放在一起，例如英文文档和中文译文。",
  沟通模板: "保存可整段套用的邮件、客户汇报或会议纪要。",
  检查清单: "列出要逐项核对的内容，例如上线前的检查项。",
  参考资料: "留存以后要查的资料，例如官方文档、表名或字段速查表。",
  其他: "按这条笔记的主要用途选一种，拿不准时可以先选「其他」。",
};

function draftSnapshot(note: Note) {
  return JSON.stringify({ ...note, richBody: note.richBody ?? plainToRich(note.body) });
}

export function EditorPanel({ note, initialTopicId, topics, notes, close, showRules, onSave, busy, error }: {
  note?: Note; initialTopicId?: string; topics: Topic[]; notes: Note[]; close: () => void; showRules: () => void;
  onSave: (note: Note, files: Map<string, Blob>) => Promise<void>; busy: boolean; error: string;
}) {
  const [original] = useState<Note>(() => note ?? { ...makeNote(""), title: "", topicIds: initialTopicId ? [initialTopicId] : [] });
  const [draft, setDraft] = useState(original);
  const formId = useId();
  const bodyLabel = useId();
  const typeId = useId();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [invalidBody, setInvalidBody] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [files] = useState(() => new Map<string, Blob>());
  const hasImagesToSave = files.size > 0 && imageIds([{ kind: "note", value: draft }]).some(id => files.has(id));
  const [aliasText, setAliasText] = useState(draft.aliases.join("、"));
  const [relatedQuery, setRelatedQuery] = useState("");
  const lessonCopy = note?.topicIds.includes("orbit") && !notes.some(item => item.id === note.id);
  const related = notes.filter(item => item.id !== draft.id &&
    (draft.relatedIds.includes(item.id) || normalize(item.title).includes(normalize(relatedQuery))));
  const dismiss = () => {
    if (busy) return;
    if (confirmDiscard) {
      setConfirmDiscard(false);
      return;
    }
    if (preparing || invalidBody || aliasText !== original.aliases.join("、") || draftSnapshot(draft) !== draftSnapshot(original)) {
      setConfirmDiscard(true);
      return;
    }
    close();
  };
  function update<T extends keyof Note>(field: T, value: Note[T]) {
    setDraft(previous => ({ ...previous, [field]: value }));
  }
  return (
    <Panel title={lessonCopy ? "存为笔记" : note ? "编辑笔记" : "随手记"} description={lessonCopy ? "保存后，副本会加入你选择的专题。" : note ? undefined : "粘贴原文，保存后即可搜索。"} close={dismiss} wide
      actions={<button className="icon-button" type="button" aria-label="使用规则" onClick={showRules}><CircleHelp size={19} /></button>}>
      <form id={formId} className="panel-content form-stack" inert={confirmDiscard} onSubmit={event => {
        event.preventDefault();
        if (!draft.body.trim() || invalidBody || preparing || busy || confirmDiscard) return;
        const base = makeNote(draft.body, draft.title);
        const aliases = [...new Set(aliasText.split(/[,，、\n]/).map(value => value.trim()).filter(Boolean))].slice(0, 40);
        void onSave({ ...draft, title: base.title, body: draft.richBody ? draft.body : base.body, source: draft.source.trim(), aliases, updatedAt: base.updatedAt }, files);
      }}>
        <label className="field"><span>标题 <small>选填</small></span>
          <input value={draft.title} maxLength={140} placeholder="留空时取笔记第一行"
            onChange={event => update("title", event.target.value)} /></label>
        <div className="field"><span id={bodyLabel}>笔记正文</span>
          <Suspense fallback={<div className="editor-loading" role="status">正在打开编辑器…</div>}>
            <RichEditor body={draft.body} richBody={draft.richBody} labelId={bodyLabel} disabled={busy} files={files} onPreparing={setPreparing} onChange={value => {
              setInvalidBody(value === null);
              if (value) setDraft(previous => ({ ...previous, ...value }));
            }} />
          </Suspense>
        </div>
        <fieldset className="field"><legend>专题 <small>可多选</small></legend>
          <TopicPicker topics={topics} selected={draft.topicIds} onChange={value => update("topicIds", value)} />
        </fieldset>
        <details className="form-details" open={note ? true : undefined}>
          <summary>类型、术语和关联</summary>
          <div className="form-stack">
            <div className="field">
              <span><label htmlFor={typeId}>类型</label></span>
              <select id={typeId} aria-describedby={typeId + "-hint"} value={draft.type}
                onChange={event => update("type", event.target.value as Note["type"])}>
                <NoteTypeOptions />
              </select>
              <p className="quiet" id={typeId + "-hint"} aria-live="polite">{typeHints[draft.type]}</p>
            </div>
            <label className="field"><span>术语别名</span><input value={aliasText} maxLength={800} placeholder="如 恢复服务、復旧、restore service"
              onChange={event => setAliasText(event.target.value)} /></label>
            <label className="field"><span>来源链接</span><input type="url" maxLength={2048} value={draft.source} placeholder="https://"
              onChange={event => update("source", event.target.value)} /></label>
            <label className="field"><span>复习题</span><input value={draft.question} maxLength={300} placeholder="留空时会按笔记类型生成提示"
              onChange={event => update("question", event.target.value)} /></label>
            {notes.some(item => item.id !== draft.id) && <fieldset className="field"><legend>相关笔记</legend>
              <input value={relatedQuery} placeholder="按标题筛选现有笔记" aria-label="筛选相关笔记" onChange={event => setRelatedQuery(event.target.value)} />
              {related.length > 0 && <div className="related-picker">{related.map(item => (
                <label key={item.id}><input type="checkbox" checked={draft.relatedIds.includes(item.id)}
                  onChange={event => update("relatedIds", event.target.checked ? [...draft.relatedIds, item.id] : draft.relatedIds.filter(id => id !== item.id))} />
                  <span>{item.title}</span></label>
              ))}</div>}
            </fieldset>}
          </div>
        </details>
        {error && !hasImagesToSave && <p className="inline-error" role="alert">{error}</p>}
      </form>
      {confirmDiscard ? <footer className="panel-footer" key="discard">
        <span role="alert">修改还没保存，要放弃吗？</span>
        <button className="button button-secondary" type="button" autoFocus onClick={() => setConfirmDiscard(false)}>继续编辑</button>
        <button className="button button-danger" type="button" onClick={close}>放弃修改</button>
      </footer> : <footer className="panel-footer" key="edit">
        {hasImagesToSave && (error
          ? <span className="inline-error" role="alert">{error}</span>
          : <small className="image-save-status" role="status">{busy ? "正在保存图文…" : "图片已插入，保存后保存在本机"}</small>)}
        <button className="button button-secondary" type="button" disabled={busy} onClick={dismiss}>取消</button>
        <button className="button button-primary" form={formId} type="submit" disabled={busy || preparing || invalidBody || !draft.body.trim()}>
          {busy ? "保存中…" : preparing ? "正在读取图片…" : "保存笔记"}
        </button>
      </footer>}
    </Panel>
  );
}

export function TopicPanel({ topic, topics, close, save, busy, error }: {
  topic?: Topic; topics: Topic[]; close: () => void; save: (topic: Topic) => Promise<void>; busy: boolean; error: string;
}) {
  const [name, setName] = useState(topic?.name ?? "");
  const [group, setGroup] = useState(topic?.group ?? "");
  const formId = useId();
  const groups = Array.from(new Set([...topics.map(value => value.group), "其他领域"]));
  const duplicate = topics.some(value => value.id !== topic?.id && normalize(value.name) === normalize(name) && normalize(value.group) === normalize(group));
  return <Panel title={topic ? "编辑专题" : "新建专题"} close={close} variant="modal">
    <form id={formId} className="panel-content form-stack" onSubmit={event => {
      event.preventDefault();
      if (!duplicate && name.trim() && group.trim() && !busy) void save({ id: topic?.id ?? crypto.randomUUID(), name: name.trim(), group: group.trim() });
    }}>
      <label className="field"><span>领域</span><input required data-initial-focus list="topic-groups" maxLength={60}
        placeholder="如 ServiceNow、语言学习或自定义领域" value={group} onChange={event => setGroup(event.target.value)} /></label>
      <datalist id="topic-groups">{groups.map(name => <option value={name} key={name} />)}</datalist>
      <label className="field"><span>专题名称</span><input required maxLength={60} placeholder="如 客户汇报" value={name} onChange={event => setName(event.target.value)} /></label>
      {(error || duplicate) && <p className="inline-error" role="alert">{error || "这个领域已经有同名专题。"}</p>}
    </form>
    <footer className="panel-footer">
      <button type="button" className="button button-secondary" onClick={close} disabled={busy}>取消</button>
      <button type="submit" className="button button-primary" form={formId} disabled={busy || duplicate || !name.trim() || !group.trim()}>保存专题</button>
    </footer>
  </Panel>;
}

export function ScenePanel({ scene, scenes, topics, query, topicIds, close, save, busy, error }: {
  scene?: Scene; scenes: Scene[]; topics: Topic[]; query: string; topicIds: string[];
  close: () => void; save: (scene: Scene) => Promise<void>; busy: boolean; error: string;
}) {
  const [active, setActive] = useState<Scene | null>(() => scene ?? null);
  const formId = useId();
  const draft = () => ({ id: crypto.randomUUID(), name: "", description: "", topicIds, mode: "search" as const, query, pinned: true });
  return <Panel title={active ? "设置场景入口" : "管理场景入口"} close={close} variant="modal">
    {active ? <>
      <form id={formId} className="panel-content form-stack" onSubmit={event => {
        event.preventDefault();
        if (active.name.trim() && !busy) void save({ ...active, name: active.name.trim() });
      }}>
        <label className="field"><span>入口名称</span><input required maxLength={60} value={active.name} data-initial-focus onChange={event => setActive({ ...active, name: event.target.value })} /></label>
        <label className="field"><span>说明 <small>选填</small></span><input maxLength={110} value={active.description} onChange={event => setActive({ ...active, description: event.target.value })} /></label>
        <label className="field"><span>打开方式</span><select value={active.mode} onChange={event => setActive({ ...active, mode: event.target.value as Scene["mode"] })}>
          <option value="search">搜索笔记</option><option value="review">开始复习</option>
        </select></label>
        {active.mode === "search" && <label className="field"><span>预填搜索词 <small>选填</small></span>
          <input maxLength={400} value={active.query} onChange={event => setActive({ ...active, query: event.target.value })} /></label>}
        <fieldset className="field"><legend>搜索或复习范围 <small>默认全部</small></legend>
          <TopicPicker topics={topics} selected={active.topicIds} onChange={value => setActive({ ...active, topicIds: value })} />
        </fieldset>
        <label className="check-label"><input type="checkbox" checked={active.pinned} onChange={event => setActive({ ...active, pinned: event.target.checked })} />固定在首页</label>
        {error && <p className="inline-error" role="alert">{error}</p>}
      </form>
      <footer className="panel-footer"><button className="button button-secondary" onClick={() => setActive(null)} disabled={busy}>返回</button>
        <button className="button button-primary" type="submit" form={formId} disabled={busy || !active.name.trim()}>保存场景</button></footer>
    </> : <div className="panel-content form-stack">
      <button className="button button-primary" onClick={() => setActive(draft())}><Plus size={18} />新建场景</button>
      {scenes.map(item => <button className="manage-row" key={item.id} onClick={() => setActive(item)}>
        <span>{item.name}</span><small>{item.pinned ? "已固定" : "未固定"}</small>
      </button>)}
    </div>}
  </Panel>;
}

function download(filename: string, data: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function BackupPanel({ notes, topics, items, close, restore, busy, error }: {
  notes: Note[]; topics: Topic[]; items: Item[]; close: () => void; restore: (items: Item[], files: Map<string, Blob>) => Promise<void>; busy: boolean; error: string;
}) {
  const [backup, setBackup] = useState<Awaited<ReturnType<typeof readBackup>>>();
  const [parseError, setParseError] = useState("");
  const [exporting, setExporting] = useState<"json" | "md" | null>(null);
  const day = new Date().toISOString().slice(0, 10);
  async function exportNotes(format: "json" | "md") {
    setExporting(format);
    setParseError("");
    try {
      const images = await collectImages(items);
      if (format === "json") {
        const payload = { ...backupPayload(items), ...(Object.keys(images).length && { images }) };
        download("knowledge-backup-" + day + ".json", JSON.stringify(payload, null, 2), "application/json");
      } else {
        const text = notes.map(note => [
          "## " + note.title.replace(/\r?\n/g, " "),
          ...[topics.filter(t => note.topicIds.includes(t.id)).map(t => t.name).join(" · "), note.source].filter(Boolean),
          note.richBody ? richToMarkdown(note.richBody, images) : note.body,
        ].join("\n\n")).join("\n\n---\n\n");
        download("knowledge-notes-" + day + ".md", "# 我的知识库\n\n" + text, "text/markdown;charset=utf-8");
      }
    } catch {
      setParseError("导出未完成，请确认笔记图片可以正常打开后重试。");
    } finally { setExporting(null); }
  }
  return <Panel title="数据与备份" close={close} variant="modal">
    <div className="panel-content form-stack backup-panel-content">
      <section className="import-guide">
        <h3>从原知识库迁移</h3>
        <p>在原网站打开「数据与备份」，点击「导出 JSON」。在下方选择下载的完整备份，再点「合并导入」。</p>
        <p>图文和复习进度保存在当前浏览器。清除网站数据或换设备前，请先导出完整备份。不要把备份上传到公开仓库。</p>
      </section>
      <section className="backup-action">
        <div><h3><FileJson size={19} />完整备份</h3><p>导出笔记、图片、专题、场景、关联和复习进度。</p></div>
        <button className="button button-secondary" disabled={!!exporting} onClick={() => void exportNotes("json")}><Download size={16} />{exporting === "json" ? "正在导出…" : "导出 JSON"}</button>
      </section>
      <section className="backup-action">
        <div><h3><BookOpen size={19} />Markdown 笔记</h3><p>导出便于阅读的图文笔记。</p></div>
        <button className="button button-secondary" disabled={!!exporting} onClick={() => void exportNotes("md")}><Download size={16} />{exporting === "md" ? "正在导出…" : "导出 Markdown"}</button>
      </section>
      <section className="form-stack">
        <h3 className="inline-heading"><Upload size={19} />合并导入备份</h3>
        <p className="quiet">导入缺少的项目，保留库里已有的笔记和进度。</p>
        <input aria-label="选择 JSON 备份文件" type="file" accept=".json,application/json" disabled={busy} onChange={async event => {
          const file = event.target.files?.[0];
          setBackup(undefined);
          setParseError("");
          if (!file) return;
          if (file.size > 80_000_000) { setParseError("文件过大，请选择 80 MB 以内的备份。"); return; }
          try {
            const result = await readBackup(await file.text());
            setBackup(result);
            if (result.items.length === 0) setParseError("此备份没有可导入的项目。");
          } catch { setParseError("无法读取备份。请选择从本工具导出的 JSON 文件。"); }
        }} />
        {backup && backup.items.length > 0 && <p role="status" className="quiet">备份中有 {backup.items.filter(item => item.kind === "note").length} 条笔记、{backup.files.size} 张图片。确认后会一起保存到本机。</p>}
        {backup && backup.items.length > 0 && <button className="button button-primary" disabled={busy} onClick={() => void restore(backup.items, backup.files)}>
          {busy ? "导入中…" : "合并导入 " + backup.items.length + " 项"}
        </button>}
        {(error || parseError) && <p className="inline-error" role="alert">{error || parseError}</p>}
      </section>
    </div>
  </Panel>;
}

export function SourceLink({ url }: { url: string }) {
  return url ? <a className="source-link" href={url} target="_blank" rel="noreferrer"><Link2 size={16} />查看来源</a> : null;
}
