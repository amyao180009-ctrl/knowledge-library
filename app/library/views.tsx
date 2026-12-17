"use client";

import { BookOpen, Bookmark, ChevronRight, CircleHelp, Clock3, FileText, GitFork, Network, Pencil, Search, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { buildMap, getReviewQueue, normalize, reviewQuestion, type Note, type Rating, type SearchHit, type Topic } from "@/lib/knowledge";
import { Panel, SourceLink, TopicPicker } from "./panels";
import { cover } from "./desk";
import RichContent from "./rich-content";

export const dateLabel = (iso: string) => new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", timeZone: "Asia/Shanghai" }).format(new Date(iso));

export function Highlight({ text, words }: { text: string; words: string[] }) {
  const terms = [...new Set(words)].filter(Boolean).sort((a, b) => b.length - a.length);
  if (!terms.length) return <>{text}</>;
  const pattern = terms.map(value => value.replace(/[.*+?^()|[\]\\\x24{}]/g, "\\$&")).join("|");
  return <>{text.split(new RegExp("(" + pattern + ")", "giu")).map((part, i) =>
    i % 2 ? <mark key={i}>{part}</mark> : part,
  )}</>;
}

export function TopicLabels({ topicIds, topics, limit = 5 }: { topicIds: string[]; topics: Topic[]; limit?: number }) {
  const list = topics.filter(t => topicIds.includes(t.id));
  return <>{list.slice(0, limit).map(topic => <span key={topic.id} data-cover={cover(topic.id)}
    className={"tag " + (topic.group === "ServiceNow" ? "tag-green" : topic.group === "语言学习" ? "tag-violet" : "tag-neutral")}>{topic.name}</span>)}
    {list.length > limit && <span className="tag tag-neutral">+{list.length - limit}</span>}</>;
}

export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: ReactNode; icon?: ReactNode }) {
  return <div className="empty-state">
    <span className="empty-icon">{icon ?? <FileText size={23} />}</span>
    <h3>{title}</h3>{description && <p>{description}</p>}{action && <div className="empty-actions">{action}</div>}
  </div>;
}

export function NoteList({ hits, topics, open, checked, check }: {
  hits: SearchHit[]; topics: Topic[]; open: (hit: SearchHit) => void; checked?: string[]; check?: (id: string) => void;
}) {
  return <div className="note-list">
    {hits.map(hit => <div key={hit.note.id} className="note-list-item">
      {check && <input type="checkbox" className="compare-check" aria-label={"选择 " + hit.note.title} checked={checked?.includes(hit.note.id) ?? false} onChange={() => check(hit.note.id)} />}
      <button className="note-row" onClick={() => open(hit)}>
        <span className="note-icon"><FileText size={19} /></span>
        <span className="note-summary">
          <span className="note-title"><Highlight text={hit.note.title} words={hit.matches} />{hit.note.favorite && <Bookmark size={15} className="bookmarked" aria-label="已收藏" />}</span>
          <span className="note-preview"><Highlight text={hit.snippet.text} words={hit.matches} /></span>
        </span>
        <span className="note-extra">
          <span className="tag-list"><TopicLabels topicIds={hit.note.topicIds} topics={topics} limit={2} /></span>
          <time dateTime={hit.note.updatedAt}>{dateLabel(hit.note.updatedAt)}</time>
        </span>
      </button>
    </div>)}
  </div>;
}

function englishNotePreview(note: Note) {
  const lines = note.body.split("\n").map(line => line.trim().replace(/^\s*(?:#{1,6}|[-*])\s+/, "")).filter(Boolean);
  const meaning = lines.find(line => /^(?:中文(?:释义|翻译|意思)?|释义|翻译|意思|含义|meaning|translation)\s*[:：]/iu.test(line));
  const example = lines.find(line => /^(?:例句|示例|example(?: sentence)?)\s*[:：]/iu.test(line));
  const unlabelled = lines.filter(line => line !== meaning && line !== example && normalize(line) !== normalize(note.title)).slice(0, 2);
  return { meaning, example, unlabelled };
}

export function EnglishNoteList({ hits, open, checked, check }: {
  hits: SearchHit[]; open: (hit: SearchHit) => void; checked?: string[]; check?: (id: string) => void;
}) {
  return <ul className="english-entries">
    {hits.map(hit => {
      const { note, matches, snippet } = hit;
      const preview = englishNotePreview(note);
      return <li key={note.id}>
        {check && <input type="checkbox" className="english-check" aria-label={"选择 " + note.title}
          checked={checked?.includes(note.id) ?? false} onChange={() => check(note.id)} />}
        <button type="button" className="english-entry" onClick={() => open(hit)}>
          <span className="english-entry-meta">
            <span className="english-entry-type">{note.type}</span>
            <time dateTime={note.updatedAt}>{dateLabel(note.updatedAt)}</time>
            {note.favorite && <Bookmark size={16} fill="currentColor" aria-label="已收藏" />}
          </span>
          <span className="english-entry-title"><Highlight text={note.title} words={matches} /><ChevronRight size={18} aria-hidden="true" /></span>
          {matches.length > 0 ? <span className="english-entry-excerpt"><Highlight text={snippet.text} words={matches} /></span> :
            <>
              {preview.meaning && <span className="english-entry-excerpt">{preview.meaning}</span>}
              {preview.example && <span className="english-entry-example">{preview.example}</span>}
              {!preview.meaning && !preview.example && preview.unlabelled.length > 0 && <span className="english-entry-excerpt">{preview.unlabelled.join("\n")}</span>}
            </>}
        </button>
      </li>;
    })}
  </ul>;
}

const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;

export function JapaneseNoteList({ hits, open, checked, check }: {
  hits: SearchHit[]; open: (hit: SearchHit) => void; checked?: string[]; check?: (id: string) => void;
}) {
  return <ul className="japanese-entries">
    {hits.map((hit, index) => {
      const { note, matches, snippet } = hit;
      const lines = note.body.split("\n").map(line => line.trim()).filter(Boolean);
      const original = lines.find(line => kana.test(line) && normalize(line) !== normalize(note.title));
      const meaning = lines.find(line => /^(?:中文(?:释义|翻译)?|释义|翻译|意思)\s*[:：]/u.test(line));
      const lead = index === 0 && !matches.length && !check && Boolean(original);
      return <li key={note.id} className={lead ? "japanese-lead" : undefined}>
        {check && <input type="checkbox" className="japanese-check" aria-label={"选择 " + note.title}
          checked={checked?.includes(note.id) ?? false} onChange={() => check(note.id)} />}
        <button className="japanese-entry" type="button" onClick={() => open(hit)}>
          <span className="japanese-entry-meta">
            <span className="japanese-entry-type">{note.type}</span>
            <time dateTime={note.updatedAt}>{dateLabel(note.updatedAt)}</time>
            {note.favorite && <Bookmark size={15} fill="currentColor" aria-label="已收藏" />}
          </span>
          <span className="japanese-entry-title" lang={kana.test(note.title) ? "ja" : undefined}>
            <Highlight text={note.title} words={matches} />
          </span>
          {matches.length > 0 ? <span className="japanese-excerpt"><Highlight text={snippet.text} words={matches} /></span> :
            <>
              {original ? <span lang="ja" className="japanese-original">{original}</span> :
                <span className="japanese-excerpt">{snippet.text}</span>}
              {original && meaning && <span className="japanese-excerpt">{meaning}</span>}
            </>}
        </button>
      </li>;
    })}
  </ul>;
}

export function NotePanel({ note, topics, notes, line, matches, onClose, showRules, open, edit, favorite, map, remove, busy, error }: {
  note: Note; topics: Topic[]; notes: Note[]; line?: number; matches: string[]; onClose: () => void;
  showRules: () => void; open: (note: Note) => void; edit: () => void; favorite: () => void;
  map: () => void; remove: () => void; busy: boolean; error: string;
}) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [confirm, setConfirm] = useState(false);
  const related = notes.filter(item => item.id !== note.id && (note.relatedIds.includes(item.id) || item.relatedIds.includes(note.id)));
  useEffect(() => {
    if (line !== undefined && line > 0) bodyRef.current?.querySelector('[data-found-line="true"]')?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [line, note.id]);
  return <Panel title={note.title} close={onClose} wide={Boolean(note.richBody)}
    actions={<button type="button" className="icon-button" onClick={showRules} aria-label="使用规则"><CircleHelp size={19} /></button>}>
    <div className="panel-content note-content">
      <div className="detail-meta">
        <span className="tag tag-neutral">{note.type}</span><TopicLabels topicIds={note.topicIds} topics={topics} />
        <span className="detail-date"><Clock3 size={15} />{dateLabel(note.updatedAt)}</span>
      </div>
      {note.aliases.length > 0 && <p className="quiet aliases">{note.aliases.join(" · ")}</p>}
      <div className="note-body" ref={bodyRef}>{note.richBody ?
        <RichContent document={note.richBody} line={matches.length ? line : undefined}
          renderText={text => <Highlight text={text} words={matches} />} /> : note.body.split("\n").map((text, i) =>
        <p key={i} data-found-line={i === line && matches.length ? "true" : undefined} className={i === line && matches.length ? "matched-line" : undefined}>
          <Highlight text={text || "\u00a0"} words={matches} />
        </p>,
      )}</div>
      <SourceLink url={note.source} />
      {related.length > 0 && <section className="detail-related">
        <h3><GitFork size={18} />相关笔记</h3>
        {related.map(item => <button className="manage-row" key={item.id} onClick={() => open(item)}><FileText size={16} />{item.title}</button>)}
      </section>}
      {error && <p className="inline-error" role="alert">{error}</p>}
      {confirm && <section className="delete-confirm">
        <p>删除这条笔记及其复习进度？</p>
        <button className="button button-secondary" onClick={() => setConfirm(false)} disabled={busy}>保留笔记</button>
        <button className="button button-danger" onClick={remove} disabled={busy}>确认删除</button>
      </section>}
    </div>
    <footer className="panel-footer detail-footer">
      <button className="icon-button danger-icon" aria-label="删除笔记" onClick={() => setConfirm(true)} disabled={busy}><Trash2 size={18} /></button>
      <button className="button button-secondary" onClick={favorite} disabled={busy}>
        <Bookmark size={17} fill={note.favorite ? "currentColor" : "none"} />{note.favorite ? "已收藏" : "收藏"}
      </button>
      <button className="button button-secondary" onClick={map}><Network size={17} />关联导图</button>
      <button className="button button-primary" onClick={edit} disabled={busy}><Pencil size={17} />编辑</button>
    </footer>
  </Panel>;
}

export function MapView({ notes, topics, topicId, focusId, selectTopic, open }: {
  notes: Note[]; topics: Topic[]; topicId: string; focusId: string; selectTopic: (id: string) => void; open: (note: Note) => void;
}) {
  const focused = notes.find(note => note.id === focusId);
  const title = focused?.title ?? (topicId === "inbox" ? "待整理" : topics.find(topic => topic.id === topicId)?.name ?? "我的知识库");
  const branches = buildMap(notes, topics, topicId, focusId).filter(branch => branch.notes.length);
  return <>
    <div className="page-intro">
      <div><h1>知识导图</h1><p>从专题或关联笔记出发，沿着节点回到原文。</p></div>
      <label className="select-field"><span>导图范围</span><select value={focused ? "focus" : topicId} onChange={event => selectTopic(event.target.value)}>
        {focused && <option value="focus">当前笔记的关联</option>}
        <option value="">所有专题</option>
        {topics.map(topic => <option key={topic.id} value={topic.id}>{topic.group + " / " + topic.name}</option>)}
        <option value="inbox">待整理</option>
      </select></label>
    </div>
    <div className="map-canvas">
      <div className="map-root"><Network size={22} />{focused ? <button onClick={() => open(focused)}>{title}</button> : <span>{title}</span>}</div>
      {branches.length ? <div className="map-branches">
        {branches.map((branch, index) => <section data-cover={!topicId && !focusId ? cover(branch.id) : undefined} className={"map-branch branch-" + index % 4} key={branch.id}>
          <h2>{branch.name}<span>{branch.notes.length}</span></h2>
          <div className="map-leaves">{branch.notes.map(note =>
            <button key={note.id} onClick={() => open(note)}><FileText size={15} />{note.title}</button>,
          )}</div>
        </section>)}
      </div> : <EmptyState title={focused ? "还没有关联笔记" : "这个范围还没有笔记"}
        description={focused ? "在编辑笔记时添加相关笔记，关联会出现在这里。" : "保存笔记并选择专题后，节点就会出现在这里。"} icon={<GitFork size={24} />} />}
    </div>
  </>;
}

function ReviewCard({ note, topics, rate, busy, error, open }: {
  note: Note; topics: Topic[]; rate: (rating: Rating) => void; busy: boolean; error: string; open: (note: Note) => void;
}) {
  const [revealed, setRevealed] = useState(false);
  return <section className="review-card">
    <div className="tag-list"><span className="tag tag-neutral">{note.type}</span><TopicLabels topicIds={note.topicIds} topics={topics} /></div>
    <h2>{reviewQuestion(note)}</h2>
    {!revealed ? <div className="review-reveal">
      <p>先试着回忆，再对照原笔记。</p>
      <button className="button button-primary" onClick={() => setRevealed(true)}><BookOpen size={17} />查看答案</button>
    </div> : <>
      <div className="review-answer"><h3>笔记原文</h3>{note.richBody ? <RichContent document={note.richBody} /> : <div>{note.body}</div>}
        {note.source && <SourceLink url={note.source} />}
        <button className="text-button" onClick={() => open(note)}>打开笔记</button>
      </div>
      <div className="review-ratings" aria-label="标记掌握程度">
        <button className="rating rating-forgot" disabled={busy} onClick={() => rate("forgot")}><strong>忘记</strong><span>1 天后</span></button>
        <button className="rating rating-uncertain" disabled={busy} onClick={() => rate("uncertain")}><strong>模糊</strong><span>3 天后</span></button>
        <button className="rating rating-learned" disabled={busy} onClick={() => rate("learned")}><strong>掌握</strong><span>{[7, 14, 30, 60][Math.min(note.review?.streak ?? 0, 3)]} 天后</span></button>
      </div>
    </>}
    {error && <p className="inline-error" role="alert">{error}</p>}
  </section>;
}

export function ReviewView({ notes, topics, topicIds, selectTopics, rate, busy, error, open, now }: {
  notes: Note[]; topics: Topic[]; topicIds: string[]; selectTopics: (ids: string[]) => void; rate: (note: Note, rating: Rating) => void;
  busy: boolean; error: string; open: (note: Note) => void; now: Date;
}) {
  const queue = getReviewQueue(notes, topicIds, now);
  const covered = notes.filter(note => !topicIds.length || note.topicIds.some(id => topicIds.includes(id)));
  const next = covered.map(note => note.review?.dueAt).filter((date): date is string => Boolean(date)).sort()[0];
  return <>
    <div className="page-intro"><div><h1>今日复习</h1><p>{queue.length ? "还有 " + queue.length + " 张待复习卡片" : "复习进度会自动保存"}</p></div></div>
    <div className="review-filters"><span>复习专题</span>
      <button className={"chip" + (!topicIds.length ? " chip-selected" : "")} aria-pressed={!topicIds.length} onClick={() => selectTopics([])}>全部</button>
      <TopicPicker topics={topics} selected={topicIds} onChange={selectTopics} />
    </div>
    {queue[0] ? <ReviewCard key={queue[0].id} note={queue[0]} topics={topics} rate={rating => rate(queue[0], rating)} busy={busy} error={error} open={open} /> :
      <div className="surface"><EmptyState title={covered.length ? "这一轮复习完成" : "这个范围还没有复习卡片"}
        description={next ? "下次复习 " + dateLabel(next) : "保存笔记后，这里会出现可以回顾的内容。"} icon={<BookOpen size={24} />} /></div>}
  </>;
}

export function ComparePanel({ notes, topics, close }: { notes: Note[]; topics: Topic[]; close: () => void }) {
  return <Panel title="笔记对比" close={close} variant="modal">
    <div className="panel-content compare-grid">
      {notes.map(note => <article key={note.id}>
        <h3>{note.title}</h3><div className="tag-list"><span className="tag tag-neutral">{note.type}</span>
          <TopicLabels topicIds={note.topicIds} topics={topics} /></div>
        {note.richBody ? <RichContent document={note.richBody} /> : <p>{note.body}</p>}
      </article>)}
    </div>
  </Panel>;
}

export function ResultEmpty({ reset }: { reset: () => void }) {
  return <EmptyState title="没有匹配的笔记" description="试试更短的关键词、其他语言的术语，或扩大搜索范围。"
    icon={<Search size={24} />} action={<button className="button button-secondary" onClick={reset}>清除搜索条件</button>} />;
}
