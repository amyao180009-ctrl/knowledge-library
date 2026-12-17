"use client";

import {
  BookOpen, ChevronDown, ClipboardList, Clock3, Folder, Inbox, Languages,
  LibraryBig, Pin, Plus, Search, SlidersHorizontal, Wrench, X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  DEFAULT_SCENES, DEFAULT_TOPICS, EXAMPLE_NOTES, getReviewQueue, mergeDefaults,
  reviewNote, searchNotes, type Item, type Note, type Rating, type Row, type Scene, type SearchHit, type Topic,
} from "@/lib/knowledge";
import { cover, Desk, type Page, usePreference } from "./desk";
import { library } from "@/lib/local-store";
import { IllustratedSearch, TopicShelf, Workbench } from "./overview";
import { OrbitTopic } from "./orbit";
import { BackupPanel, EditorPanel, NoteTypeOptions, RulesPanel, ScenePanel, TopicPanel, TopicPicker } from "./panels";
import { ComparePanel, EmptyState, EnglishNoteList, JapaneseNoteList, MapView, NoteList, NotePanel, ResultEmpty, ReviewView } from "./views";

type InitialTopic = "english" | "japanese" | "orbit";
type NoteScope = "all" | "inbox" | "favorites" | "recent";
type Modal = "backup" | "scene" | "topic" | "compare";

export default function Workspace({ educationStyle = false, name, initialTopic }: { educationStyle?: boolean; name?: string; initialTopic?: InitialTopic }) {
  const [night, toggleNight] = usePreference("library-night");
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [loadError, setLoadError] = useState("");
  const [page, setPage] = useState<Page>(initialTopic ? "notes" : "home");
  const [query, setQuery] = useState("");
  const [suggest, setSuggest] = useState(false);
  const [topicIds, setTopicIds] = useState<string[]>(initialTopic ? [initialTopic] : []);
  const [noteScope, setNoteScope] = useState<NoteScope>("all");
  const [noteType, setNoteType] = useState<Note["type"] | "">("");
  const [sceneName, setSceneName] = useState("");
  const [mapTopic, setMapTopic] = useState("");
  const [mapFocus, setMapFocus] = useState("");
  const [reviewTopics, setReviewTopics] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [now, setNow] = useState(() => new Date());
  const [modal, setModal] = useState<Modal | null>(null);
  const [rules, setRules] = useState(false);
  const [editTopic, setEditTopic] = useState<Topic>();
  const [editor, setEditor] = useState<"new" | Note | null>(null);
  const [opened, setOpened] = useState<{ id: string; line?: number; matches: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [toast, setToast] = useState("");
  const [compare, setCompare] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const lock = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLElement>(null);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    setStatus("loading");
    setLoadError("");
    try {
      const data = await library();
      setRows(data.items);
      setStatus("ready");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "无法打开知识库。");
      setStatus("failed");
    }
  }, []);

  useEffect(() => {
    void load();
    try {
      const cached: unknown = JSON.parse(localStorage.getItem("knowledge-recent-v1") || "[]");
      if (Array.isArray(cached)) setRecent(cached.filter((value): value is string => typeof value === "string").slice(0, 20));
    } catch { /* Browser storage is optional for recently opened notes. */ }
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3300);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notes = useMemo(() => rows.flatMap(row => row.kind === "note" ? [row.value] : []), [rows]);
  const topics = useMemo(() => mergeDefaults(DEFAULT_TOPICS, rows.flatMap(row => row.kind === "topic" ? [row.value] : [])), [rows]);
  const scenes = useMemo(() => mergeDefaults(DEFAULT_SCENES, rows.flatMap(row => row.kind === "scene" ? [row.value] : [])), [rows]);
  const topicGroups = [...new Set(topics.map(topic => topic.group))];
  const counts = useMemo(() => {
    const result = new Map<string, number>();
    if (status === "ready") {
      for (const topic of topics) result.set(topic.id, 0);
      for (const note of notes) for (const id of new Set(note.topicIds)) result.set(id, (result.get(id) ?? 0) + 1);
    }
    return result;
  }, [notes, topics, status]);
  const pinned = scenes.filter(scene => scene.pinned);
  const dueCount = getReviewQueue(notes, [], now).length;
  const inboxCount = notes.filter(note => !note.topicIds.length).length;
  const activeNote = opened ? notes.find(note => note.id === opened.id) : undefined;
  const englishTopic = page === "notes" && topicIds.length === 1 && topicIds[0] === "english";
  const japaneseTopic = page === "notes" && topicIds.length === 1 && topicIds[0] === "japanese";
  const orbitTopic = page === "notes" && topicIds.length === 1 && topicIds[0] === "orbit";
  const showOrbitNotes = !!counts.get("orbit") || !!query.trim();
  useEffect(() => {
    const url = new URL(window.location.href);
    if (orbitTopic && url.searchParams.get("topic") !== "orbit") url.searchParams.set("topic", "orbit");
    else if (!orbitTopic && url.searchParams.get("topic") === "orbit") url.searchParams.delete("topic");
    else return;
    window.history.replaceState(window.history.state, "", url);
  }, [orbitTopic]);
  const languageTopic = englishTopic ? "english" : japaneseTopic ? "japanese" : undefined;
  const japaneseDue = japaneseTopic && status === "ready" ? getReviewQueue(notes, ["japanese"], now).length : null;
  const englishName = topics.find(topic => topic.id === "english")?.name ?? "英语";
  const emptyLanguageTopic = languageTopic && !notes.some(note => note.topicIds.includes(languageTopic));
  const editCurrentTopic = () => {
    setEditTopic(topicIds.length === 1 ? topics.find(topic => topic.id === topicIds[0]) : undefined);
    beginModal("topic");
  };
  const resultMode = page === "notes" || query.trim() !== "" || topicIds.length > 0 || noteScope !== "all" || noteType !== "";
  const hits = useMemo(() => {
    const pool = noteScope === "recent" ? notes.filter(note => recent.includes(note.id)) : notes;
    const results = searchNotes(pool, query, topics, {
      topicIds,
      type: noteType,
      view: noteScope === "recent" ? "all" : noteScope,
    });
    return noteScope === "recent" && !query.trim()
      ? results.sort((a, b) => recent.indexOf(a.note.id) - recent.indexOf(b.note.id))
      : results;
  }, [notes, query, topics, topicIds, noteScope, noteType, recent]);

  function resetFilters() {
    setQuery("");
    setTopicIds([]);
    setNoteScope("all");
    setNoteType("");
    setSceneName("");
    setCompare(false);
    setChecked([]);
  }

  function go(next: Page) {
    setPage(next);
    setSuggest(false);
    setActionError("");
    if (next === "home" || next === "notes") resetFilters();
    if (next === "map") { setMapTopic(""); setMapFocus(""); }
    if (next === "review") setReviewTopics([]);
    window.scrollTo(0, 0);
  }

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      const target = event.target;
      const shortcut = event.key === "/" && !event.ctrlKey && !event.metaKey ||
        (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
      if (!shortcut || event.altKey || event.isComposing ||
        (target instanceof HTMLElement && (target.closest("input, textarea, select, [contenteditable=true], dialog") || target.isContentEditable)) ||
        document.querySelector("dialog[open]")) return;
      event.preventDefault();
      if (page === "map" || page === "review" || (orbitTopic && !searchRef.current)) go("home");
      window.scrollTo(0, 0);
      window.requestAnimationFrame(() => searchRef.current?.focus());
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, [page, orbitTopic]);

  function openNote(note: Note, hit?: SearchHit) {
    setOpened({ id: note.id, line: hit?.snippet.line, matches: hit?.matches ?? [] });
    setActionError("");
    setRecent(previous => {
      const next = [note.id, ...previous.filter(id => id !== note.id)].slice(0, 20);
      try { localStorage.setItem("knowledge-recent-v1", JSON.stringify(next)); } catch { /* Optional preference. */ }
      return next;
    });
  }

  async function perform(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setActionError("");
    try { await action(); }
    catch (error) { setActionError(error instanceof Error ? error.message : "操作失败，请重试。"); }
    finally { setBusy(false); lock.current = false; }
  }

  async function storeItem(item: Item, files?: Map<string, Blob>) {
    const revision = rows.find(row => row.kind === item.kind && row.value.id === item.value.id)?.revision ?? null;
    const data = await library({ type: "save", item, revision }, files);
    setRows(data.items);
  }

  async function importItems(items: Item[], files?: Map<string, Blob>) {
    const data = await library({ type: "merge", items }, files);
    setRows(data.items);
    return data.changed.length;
  }

  function importExamples() {
    void perform(async () => {
      const count = await importItems(EXAMPLE_NOTES.map(value => ({ kind: "note", value })));
      setToast(count ? "已添加 " + count + " 张示例笔记" : "示例笔记已在知识库中");
    });
  }

  function newNote() {
    setActionError("");
    setEditor("new");
  }

  function beginModal(next: Modal) {
    setModal(next);
    setActionError("");
  }

  function showScope(scope: NoteScope, topicId?: string) {
    go("notes");
    setNoteScope(scope);
    if (topicId) setTopicIds([topicId]);
  }

  function openScene(scene: Scene) {
    if (scene.mode === "review") {
      go("review");
      setReviewTopics(scene.topicIds);
      return;
    }
    go("notes");
    setTopicIds(scene.topicIds);
    setQuery(scene.query);
    setSceneName(scene.name);
    window.requestAnimationFrame(() => searchRef.current?.focus());
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resultMode) { searchRef.current?.focus(); return; }
    resultHeadingRef.current?.focus({ preventScroll: true });
    resultRef.current?.scrollIntoView({ block: "start" });
  }

  function changeCheck(id: string) {
    setChecked(previous => previous.includes(id) ? previous.filter(item => item !== id) : previous.length < 3 ? [...previous, id] : previous);
  }

  const searchTopicValue = topicIds.length > 1 ? "multiple" : topicIds.length === 1 ? "topic:" + topicIds[0] : "all";
  const scopeSelect = <select aria-label="专题范围" value={searchTopicValue} onChange={event => {
    const value = event.target.value;
    if (value === "topic:orbit" && !query.trim()) { showScope("all", "orbit"); return; }
    setTopicIds(value.startsWith("topic:") ? [value.slice("topic:".length)] : []);
  }}>
    <option value="all">全部专题</option>
    {topicIds.length > 1 && <option value="multiple" disabled>已选 {topicIds.length} 个专题</option>}
    {topicGroups.map(group => <optgroup key={group} label={group}>
      {topics.filter(topic => topic.group === group).map(topic =>
        <option key={topic.id} value={"topic:" + topic.id}>{topic.name}</option>)}
    </optgroup>)}
  </select>;
  const createTopic = () => { setEditTopic(undefined); beginModal("topic"); };
  const lake = page === "home" && (!educationStyle || night);
  const active = page === "notes" && topicIds.length === 1 ? topicIds[0] : undefined;
  const title = topics.find(t => t.id === active)?.name;
  const art = cover(active ?? "");
  const searchForm = (hero = false) => <form onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setSuggest(false);
  }} onKeyDown={event => { if (event.key === "Escape") setSuggest(false); }} className={hero ? "home-search-form" : undefined} onSubmit={submitSearch} role="search">
    <div className={"search-box" + (hero ? " search-hero" : "")}>
      {lake ? <button type="submit" className="glass" aria-label="搜索"><Search size={21}/></button> : <Search size={21} aria-hidden="true" />}
      <input ref={searchRef} type="search" onFocus={() => setSuggest(true)} onClick={() => setSuggest(true)} aria-label={englishTopic ? "搜索英语笔记" : japaneseTopic ? "搜索日语笔记" : "搜索知识库"}
        placeholder={englishTopic ? "搜索单词、短语或例句" : japaneseTopic ? "搜日文原句或中文" : hero ? "搜索笔记或关键词…" : "搜索笔记、术语、报错或一句问题"} maxLength={400}
        enterKeyHint="search" aria-keyshortcuts="/ Control+k Meta+k" value={query} onChange={event => setQuery(event.target.value)} />
      {query ? <button type="button" className="icon-button search-clear" aria-label="清空搜索词" onClick={() => { setQuery(""); searchRef.current?.focus(); }}><X size={19} aria-hidden="true" /></button> :
        <kbd aria-label="按斜线聚焦搜索">/</kbd>}
      {lake ? <div className="lake-scope">{scopeSelect}<ChevronDown size={16} aria-hidden="true"/></div> :
        <button className="button search-submit" type="submit">搜索</button>}
    </div>
    {hero && (!lake || (suggest && !resultMode)) && <div className="home-search-options">
      {!lake && <label className="search-scope">
        <SlidersHorizontal size={16} aria-hidden="true" />
        <span>专题范围</span>
        {scopeSelect}
      </label>}
      {!resultMode && <div className="search-examples" role="group" aria-label="试搜"><span aria-hidden="true">试搜</span>
        {["task_sla", "重大故障", "Discovery"].map(example =>
          <button key={example} type="button" onMouseDown={event => event.preventDefault()} onClick={() => {
            setSuggest(false);
            setQuery(example);
            window.requestAnimationFrame(() => resultHeadingRef.current?.focus());
          }}>{example}</button>)}
      </div>}
    </div>}
  </form>;

  const resultHeading = query.trim() ? "搜索结果" : noteScope === "inbox" ? "待整理" : noteScope === "favorites" ? "收藏的笔记" :
    noteScope === "recent" ? "最近打开" : sceneName || title || "所有笔记";

  return <Desk theme={"workspace-" + page + (page === "home" && educationStyle && !night ? " workspace-education" : "") +
    (languageTopic ? " workspace-" + languageTopic : "")}
    page={page} topics={topics} counts={counts} active={active} favorites={page === "notes" && noteScope === "favorites" && !active}
    due={dueCount} now={now} night={night} toggleNight={toggleNight} language={!!languageTopic}
    go={key => key === "favorites" ? showScope("favorites") : go(key)}
    select={id => showScope("all", id)} newTopic={createTopic} backup={() => beginModal("backup")}
    rules={() => setRules(true)} newNote={newNote}>
        {status === "failed" && <div className="connection-alert" role="alert">
          <span>{loadError}</span>
          <button className="text-button" onClick={() => void load()}>重试</button>
        </div>}
        {actionError && !modal && !editor && !opened && page !== "review" && <p className="inline-error error-banner" role="alert">{actionError}</p>}

        {lake ? <IllustratedSearch now={now} name={name} night={night}
          total={status === "ready" ? notes.length : undefined} due={status === "ready" ? dueCount : undefined}
          inbox={status === "ready" ? inboxCount : undefined}
          notes={() => go("notes")} review={() => go("review")} organize={() => showScope("inbox")}>
          {searchForm(true)}
        </IllustratedSearch> : page === "home" && <section className="home-hero" aria-labelledby="home-title">
          <div className="home-hero-copy">
            <h1 id="home-title">搜索<span>学习笔记</span></h1>
            <p>查找你的中、日、英文笔记。</p>
            {searchForm(true)}
          </div>
          <aside className="education-review" aria-label="复习入口">
            <header>
              <span className="education-review-icon"><BookOpen size={22} aria-hidden="true" /></span>
              <div><h2>今日复习</h2>
                <p>{status === "ready" ? <><strong>{dueCount}</strong> 条笔记待复习</> : "查看你的复习计划"}</p></div>
            </header>
            <button className="button button-primary" type="button" onClick={() => go("review")}>查看复习</button>
          </aside>
        </section>}

        {orbitTopic ? <>
          <OrbitTopic title={title ?? "知识星图"} notes={notes} status={status} open={openNote} create={newNote} edit={editCurrentTopic}
            draft={draft => { setActionError(""); setEditor(draft); }}/>
          {showOrbitNotes && <section className="orbit-notes">
            <div className="desk-heading"><h2><BookOpen size={20}/>专题笔记</h2>
              <button className="desk-link" type="button" onClick={newNote}><Plus size={17}/>新笔记</button>
            </div>
            {searchForm()}
          </section>}
        </> : englishTopic ? <header className="english-masthead destination" data-cover="english">
          <div className="english-masthead-row">
            <h1>{englishName}手账</h1>
            <button className="button button-secondary english-review-link" type="button" onClick={() => { go("review"); setReviewTopics(["english"]); }}>
              <BookOpen size={17} aria-hidden="true" />复习英语
            </button>
          </div>
          {searchForm()}
        </header> : japaneseTopic ? <header className="japanese-masthead destination" data-cover="japanese">
          <div className="japanese-masthead-row">
            <h1><span lang="ja">日本語</span><span className="japanese-title-detail">{title ?? "日语"}笔记</span></h1>
            <button className="japanese-review" type="button" onClick={() => { go("review"); setReviewTopics(["japanese"]); }}>
              <BookOpen size={17} aria-hidden="true" /><span>复习日语</span>
              {japaneseDue !== null && <span className="japanese-due" aria-label={japaneseDue + " 条待复习"}>{japaneseDue}</span>}
            </button>
          </div>
          {searchForm()}
        </header> : page === "notes" && <div className={"notes-head destination" + (active ? "" : " index-head")} data-cover={art}>
          <div className="page-intro"><div><h1>{sceneName || title || (noteScope === "favorites" ? "我的收藏" : noteScope === "recent" ? "最近打开" : noteScope === "inbox" ? "待整理" : "所有笔记")}</h1>
            <p>{active ? topics.find(t => t.id === active)?.group : "按专题、笔记类型或关键词查找原文"}</p></div>
            <button className="button button-secondary" onClick={editCurrentTopic}>
              {topicIds.length === 1 ? <Folder size={17} /> : <Plus size={17} />}{topicIds.length === 1 ? "编辑专题" : "新建专题"}
            </button>
          </div>
          {searchForm()}
        </div>}

        {(page === "notes" || page === "home") && resultMode && (!orbitTopic || showOrbitNotes) && <section className="results-section" ref={resultRef}>
          {languageTopic ? <div className="english-filters">
            <div className="english-types" role="group" aria-label={japaneseTopic ? "日语笔记类型" : "英语笔记类型"}>
              {(["", "词汇", "表达", "语法"] as const).map(type => <button type="button" key={type}
                aria-pressed={noteType === type} onClick={() => setNoteType(type)}>{type || "全部"}</button>)}
            </div>
            <details className="filter-popover english-options">
              <summary aria-label="更多筛选和专题设置"><SlidersHorizontal size={17} aria-hidden="true" /><span>筛选</span></summary>
              <div className="filter-menu">
                <label>笔记范围 <select className="type-select" value={noteScope} onChange={event => setNoteScope(event.target.value as NoteScope)}>
                  <option value="all">全部笔记</option><option value="favorites">收藏</option>
                  <option value="recent">最近打开</option>
                </select></label>
                <label>笔记类型 <select className="type-select" value={noteType} onChange={event => setNoteType(event.target.value as Note["type"] | "")}>
                  <option value="">全部类型</option><NoteTypeOptions />
                </select></label>
                {japaneseTopic && <TopicPicker topics={topics} selected={topicIds} onChange={setTopicIds} />}
                <button className="text-button" type="button" onClick={editCurrentTopic}>编辑专题</button>
              </div>
            </details>
          </div> : <>

          <div className="filters">
            <div className="filter-tabs" aria-label="笔记范围">
              {([["all", "全部"], ["inbox", "待整理"], ["favorites", "收藏"], ["recent", "最近打开"]] as const).map(([value, label]) =>
                <button key={value} className={"filter-tab" + (noteScope === value ? " filter-current" : "")}
                  aria-pressed={noteScope === value} onClick={() => setNoteScope(value)}>{label}</button>,
              )}
            </div>
            <div className="filter-controls">
              <details className="filter-popover"><summary><SlidersHorizontal size={16} />专题{topicIds.length ? " " + topicIds.length : ""}</summary>
                <div className="filter-menu"><TopicPicker topics={topics} selected={topicIds} onChange={setTopicIds} />
                  <button className="text-button" onClick={() => setTopicIds([])}>清除专题筛选</button></div></details>
              <select className="type-select" aria-label="笔记类型筛选" value={noteType} onChange={event => setNoteType(event.target.value as Note["type"] | "")}>
                <option value="">所有类型</option><NoteTypeOptions />
              </select>
            </div>
          </div>
          {topicIds.length > 0 && <div className="active-filters">{topics.filter(topic => topicIds.includes(topic.id)).map(topic =>
            <button className="chip chip-selected" onClick={() => setTopicIds(topicIds.filter(id => id !== topic.id))} key={topic.id}
              aria-label={"移除专题筛选 " + topic.name}>{topic.name}<X size={14} /></button>)}</div>}
          </>}
          <div className="section-heading result-heading">
            <div><h2 ref={resultHeadingRef} tabIndex={-1}>{languageTopic && !query.trim() && noteScope === "all" ? noteType || "我的笔记" : resultHeading}</h2>
              <span className="result-count" aria-live="polite" aria-atomic="true">{status === "ready" ? (languageTopic ? hits.length + " 条" : "找到 " + hits.length + " 条笔记") : ""}</span></div>
            {hits.length >= 2 && <div className="heading-actions">
              {compare && <button className="button button-secondary" disabled={checked.length < 2} onClick={() => beginModal("compare")}>比较所选（{checked.length}）</button>}
              <button className="text-button" onClick={() => { setCompare(!compare); setChecked([]); }}>{compare ? "取消对比" : "对比笔记"}</button>
            </div>}
          </div>
          <div className={englishTopic ? "english-note-content" : japaneseTopic ? "japanese-note-content" : "surface"}>
            {hits.length > 0 && englishTopic ? <EnglishNoteList hits={hits} open={hit => openNote(hit.note, hit)}
              checked={checked} check={compare ? changeCheck : undefined} /> : hits.length > 0 && japaneseTopic ? <JapaneseNoteList hits={hits} open={hit => openNote(hit.note, hit)}
              checked={checked} check={compare ? changeCheck : undefined} /> : hits.length > 0 ? <NoteList hits={hits} topics={topics} open={hit => openNote(hit.note, hit)}
              checked={checked} check={compare ? changeCheck : undefined} /> :
              emptyLanguageTopic && status === "ready" ? <EmptyState title={japaneseTopic ? "还没有日语笔记" : "还没有英语笔记"}
                description={japaneseTopic ? "可以从一条日语原句或常用表达开始。" : "记下一个常用表达、一条例句，或一段值得复习的英文。"}
                action={<button className="button button-primary" onClick={newNote}><Plus size={17} aria-hidden="true" />{japaneseTopic ? "记日语笔记" : "记英语笔记"}</button>} /> :
              !languageTopic && status !== "ready" ? <EmptyState title={status === "loading" ? "正在打开知识库…" : "暂时无法加载笔记"} /> :
              languageTopic && status !== "ready" ? <EmptyState title={status === "loading" ? (japaneseTopic ? "正在打开日语笔记…" : "正在打开英语手账…") : "暂时无法加载笔记"} icon={<BookOpen size={24} aria-hidden="true" />} /> :
              status === "ready" && active && !notes.some(item => item.topicIds.includes(active)) ?
                <EmptyState title={"还没有" + title + "笔记"} description="在这里新建笔记，会自动选中当前专题。"
                  action={<button className="button button-primary" onClick={newNote}><Plus size={17} />随手记</button>} /> :
              status === "ready" && !query.trim() && !topicIds.length && !noteType && noteScope !== "all" ?
                <EmptyState title={noteScope === "favorites" ? "还没有收藏的笔记" : noteScope === "recent" ? "还没有最近打开的笔记" : "没有待整理的笔记"}
                  description={noteScope === "favorites" ? "打开一条笔记，点击「收藏」就能在这里找到它。" : noteScope === "recent" ? "在这台设备上读过的笔记会显示在这里。" : "没有选择专题的笔记会出现在这里。"}
                  action={<button className="button button-secondary" onClick={() => go("notes")}>查看所有笔记</button>} /> :
              notes.length > 0 ? <ResultEmpty reset={languageTopic ? () => { resetFilters(); setTopicIds([languageTopic]); } : resetFilters} /> : <EmptyState title="这里还没有笔记"
                description="可以先记一条自己的内容，也可以导入示例体验搜索和导图。"
                action={<><button className="button button-primary" onClick={newNote}><Plus size={17} />随手记</button>
                  <button className="button button-secondary" disabled={busy || status !== "ready"} onClick={importExamples}>导入示例</button></>} />}
          </div>
        </section>}

        {lake && !resultMode && <>
          <TopicShelf topics={topics} counts={counts} open={id => showScope("all", id)} create={createTopic} />
          <Workbench topics={topics} hits={hits} pinned={pinned} open={hit => openNote(hit.note, hit)}
            all={() => go("notes")} recent={() => showScope("recent")} manage={() => beginModal("scene")} launch={openScene}
            empty={status === "loading" ? <h3>正在打开知识库…</h3> : status === "failed" ? <h3>暂时无法加载笔记</h3> : <>
              <h3>开始使用知识库</h3><p>导入原站的完整 JSON，或在此浏览器新建笔记。</p>
              <div className="empty-actions">
                <button className="button button-primary" onClick={newNote}><Plus size={17}/>随手记</button>
                <button className="button button-secondary" onClick={() => beginModal("backup")} disabled={busy}>导入原有笔记</button>
              </div>
            </>} />
        </>}

        {page === "home" && !lake && !resultMode && <>
          <section className="library-stats" aria-label="知识库概览">
            <button className="stat-card stat-notes" onClick={() => go("notes")}>
              <span className="stat-icon"><LibraryBig size={23} /></span>
              <span className="stat-name">所有笔记</span><strong>{notes.length}</strong>
            </button>
            <button className="stat-card stat-review" onClick={() => go("review")}>
              <span className="stat-icon"><BookOpen size={23} /></span>
              <span className="stat-name">待复习</span><strong>{dueCount}</strong>
            </button>
            <button className="stat-card stat-inbox" onClick={() => showScope("inbox")}>
              <span className="stat-icon"><Inbox size={23} /></span>
              <span className="stat-name">待整理</span><strong>{inboxCount}</strong>
            </button>
          </section>

          <div className="home-workbench">
            <section className="home-notes">
              <div className="section-heading"><h2>最近笔记</h2><div className="heading-actions">
                <button className="text-button" onClick={() => showScope("recent")}><Clock3 size={15} />最近打开</button>
                <button className="text-button" onClick={() => go("notes")}>查看全部</button>
              </div></div>
              <div className="surface">
                {notes.length > 0 ? <NoteList hits={hits.slice(0, 5)} topics={topics} open={hit => openNote(hit.note, hit)} /> :
                  <EmptyState title={status === "loading" ? "正在打开知识库…" : "记下第一条知识"}
                    description="粘贴一段笔记，或用中日英示例体验搜索。"
                    action={<><button className="button button-primary" onClick={newNote}><Plus size={17} />随手记</button>
                      <button className="button button-secondary" onClick={importExamples} disabled={busy || status !== "ready"}>导入示例</button></>} />}
              </div>
            </section>
            <section className="scene-section">
              <div className="section-heading"><h2>常用入口</h2><div className="heading-actions">
                <a className="text-button" href="./?page=learn">学习专区</a>
                <a className="text-button" href="./?page=spaces">学习空间</a>
                <button className="text-button" onClick={() => beginModal("scene")}><Pin size={16} />管理入口</button>
              </div></div>
              <div className="scene-grid">
                {pinned.map((scene, index) => {
                  const Icon = scene.id === "troubleshoot" ? Wrench : scene.id === "reporting" ? ClipboardList : scene.id === "english-review" ? Languages : Pin;
                  const expanded = index === 0 && pinned.length % 2 === 1;
                  const scope = topics.filter(topic => scene.topicIds.includes(topic.id)).slice(0, 3);
                  return <button key={scene.id} className={"scene-card scene-tone-" + (index % 3) + (expanded ? " scene-feature" : "")} onClick={() => openScene(scene)}>
                    <span className="scene-icon"><Icon size={23} /></span>
                    <span className="scene-copy"><strong>{scene.name}</strong>{scene.description && <small>{scene.description}</small>}</span>
                    {expanded && scope.length > 0 && <span className="scene-scope">{scope.map(topic => <span key={topic.id}>{topic.name}</span>)}</span>}
                  </button>;
                })}
                {!pinned.length && <button className="scene-card scene-feature" onClick={() => beginModal("scene")}><span className="scene-icon"><Plus size={23} /></span><strong>固定一个常用入口</strong></button>}
              </div>
            </section>
          </div>
        </>}

        {page === "map" && <MapView notes={notes} topics={topics} topicId={mapTopic} focusId={mapFocus}
          selectTopic={value => { setMapFocus(""); setMapTopic(value); }} open={openNote} />}
        {page === "review" && <ReviewView notes={notes} topics={topics} topicIds={reviewTopics} selectTopics={setReviewTopics} rate={(note, rating: Rating) => {
          void perform(async () => {
            await storeItem({ kind: "note", value: reviewNote(note, rating, new Date()) });
            setNow(new Date());
            setToast("已记录这次复习");
          });
        }} busy={busy} error={actionError} open={openNote} now={now} />}

    {activeNote && opened && <NotePanel key={"view:" + activeNote.id} note={activeNote} topics={topics} notes={notes} line={opened.line} matches={opened.matches}
      onClose={() => { setOpened(null); setActionError(""); }} showRules={() => setRules(true)} open={openNote}
      edit={() => { setActionError(""); setOpened(null); setEditor(activeNote); }}
      favorite={() => void perform(async () => {
        await storeItem({ kind: "note", value: { ...activeNote, favorite: !activeNote.favorite } });
        setToast(activeNote.favorite ? "已取消收藏" : "已收藏");
      })}
      map={() => { go("map"); setMapFocus(activeNote.id); setOpened(null); }}
      remove={() => void perform(async () => {
        const revision = rows.find(row => row.kind === "note" && row.value.id === activeNote.id)?.revision ?? null;
        const data = await library({ type: "delete", kind: "note", id: activeNote.id, revision });
        setRows(data.items);
        setOpened(null);
        setToast("已删除笔记");
      })} busy={busy} error={actionError} />}

    {editor && <EditorPanel key={typeof editor === "string" ? editor : "edit:" + editor.id} note={typeof editor === "string" ? undefined : editor}
      initialTopicId={typeof editor === "string" ? active : undefined} notes={notes} topics={topics}
      close={() => { setEditor(null); setActionError(""); }} showRules={() => setRules(true)} busy={busy} error={actionError}
      onSave={(note, files) => perform(async () => {
        const item = { kind: "note" as const, value: note };
        await storeItem(item, files);
        setEditor(null);
        openNote(note);
        setToast(note.topicIds.length ? "笔记已保存" : "笔记已保存到待整理");
      })} />}

    {modal === "topic" && <TopicPanel topic={editTopic} topics={topics} close={() => setModal(null)} busy={busy} error={actionError}
      save={topic => perform(async () => { await storeItem({ kind: "topic", value: topic }); setModal(null); setToast("专题已保存"); })} />}
    {modal === "scene" && <ScenePanel scenes={scenes} topics={topics} query={query} topicIds={topicIds} close={() => setModal(null)} busy={busy} error={actionError}
      save={scene => perform(async () => { await storeItem({ kind: "scene", value: scene }); setModal(null); setToast("场景入口已保存"); })} />}
    {modal === "backup" && <BackupPanel notes={notes} topics={topics} items={[
      ...notes.map(value => ({ kind: "note" as const, value })),
      ...topics.map(value => ({ kind: "topic" as const, value })),
      ...scenes.map(value => ({ kind: "scene" as const, value })),
    ]}
      close={() => setModal(null)} restore={(items, files) => perform(async () => {
        const count = await importItems(items, files);
        setModal(null);
        setToast("已导入 " + count + " 项，保留原有内容");
      })} busy={busy} error={actionError} />}
    {modal === "compare" && <ComparePanel notes={notes.filter(note => checked.includes(note.id))} topics={topics} close={() => setModal(null)} />}
    {rules && <RulesPanel close={() => setRules(false)} />}
    {toast && <div className="toast" role="status">{toast}</div>}
  </Desk>;
}
