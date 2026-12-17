"use client";

import {
  Bookmark, BookOpenCheck, ChevronRight, Clock3, FileText, Inbox, Languages, LayoutGrid, LibraryBig,
  List, MessageSquareText, Pin, Plus, Settings2, Wrench, Zap,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import type { Scene, SearchHit, Topic } from "@/lib/knowledge";
import { cover, StudyLinks, usePreference } from "./desk";
import { dateLabel } from "./views";

const hour = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Shanghai", hour: "2-digit", hourCycle: "h23" });
function greet(now: Date, name?: string) {
  if (!name) return "欢迎回来";
  const h = Number(hour.format(now));
  return (h < 5 ? "夜深了" : h < 11 ? "早上好" : h < 14 ? "中午好" : h < 18 ? "下午好" : "晚上好") + "，" + name;
}

function PaperPlane() {
  return <svg className="flight" aria-hidden="true" viewBox="0 0 142 62" fill="none">
    <path d="M1 44C35 64 64 40 54 29C42 18 29 44 52 49C69 53 86 42 100 23" stroke="currentColor" strokeWidth="1.6" strokeDasharray="4 5" strokeLinecap="round"/>
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="m93 12 45-9-23 33-6-15Z" fill="#fff" stroke="#528fea" strokeWidth="1.5"/>
      <path d="m109 21 29-18-34 14Z" fill="#76b5ff"/>
      <path d="m109 21 2 5-8 3 1-12Z" fill="#3d7ad3"/>
      <path d="m104 17-1 12 6-8 29-18Z" fill="#a7d8ff" stroke="#528fea"/>
    </g>
  </svg>;
}

export function IllustratedSearch({ children, now, name, total, due, inbox, notes, review, organize, night }: {
  children: ReactNode; now: Date; name?: string; total?: number; due?: number; inbox?: number;
  notes: () => void; review: () => void; organize: () => void; night: boolean;
}) {
  const [hearts, pet] = useState(0);
  return <section className="lake" aria-labelledby="home-title">
    <img alt="" fetchPriority="high" className="lake-painting" src={night ? "./art/night.webp" : "./art/day.webp"}/>
    <div className="lake-content">
      <h1 id="home-title"><span suppressHydrationWarning title={name}>{greet(now, name)}</span><PaperPlane/></h1>
      <div className="metrics">
        <button onClick={notes}><LibraryBig size={17}/>笔记 <b>{total ?? ""}</b></button>
        <button onClick={review}><BookOpenCheck size={18}/>待复习 <b>{due ?? ""}</b></button>
        <button onClick={organize}><Inbox size={17}/>待整理 <b>{inbox ?? ""}</b></button>
      </div>
      {children}
    </div>
    <button type="button" className="tabby" aria-label="摸摸小猫" onClick={() => pet(previous => previous + 1)}>
      {hearts > 0 && <span key={hearts} aria-hidden="true"><i>♥</i><i>♥</i><i>♥</i></span>}
    </button>
  </section>;
}

export function TopicShelf({ topics, counts, open, create }: {
  topics: Topic[]; counts: Map<string, number>; open: (id: string) => void; create: () => void;
}) {
  const [list, toggle] = usePreference("library-list-topics");
  const [expanded, expand] = useState(false);
  return <section className="shelf" aria-labelledby="shelf-title">
    <div className="desk-heading"><h2 id="shelf-title">我的专题</h2>
      <div className="shelf-actions">
        <button className="desk-link" onClick={create}><Plus size={17}/>新建专题</button>
        <i/>
        <div className="shelf-display" role="group" aria-label="专题视图">
          <button onClick={() => list && toggle()} aria-pressed={!list} title="封面视图" aria-label="封面视图"><LayoutGrid size={17}/></button>
          <button onClick={() => !list && toggle()} aria-pressed={list} title="列表视图" aria-label="列表视图"><List size={19}/></button>
        </div>
      </div>
    </div>
    <div className={list ? "cover-list" : "cover-grid"}>
      {topics.slice(0, expanded || list ? topics.length : 6).map(({id, name, group}) =>
        <button key={id} className="cover" data-cover={cover(id)} onClick={() => open(id)} title={group + " / " + name}>
          <img alt="" loading="lazy" src={"./art/" + cover(id) + ".webp"} />
          <strong>{name}</strong>
          {list && <span>{group}</span>}
          <small>{id === "orbit" && !counts.get(id) ? "7 颗星球" : counts.has(id) ? counts.get(id) + " 条笔记" :
            list ? "" : id === "english" ? "English" : id === "japanese" ? "日本語" : group}</small>
          {list && <ChevronRight size={17}/>}
        </button>)}
    </div>
    {!list && topics.length > 6 && <button className="desk-link more-topics" aria-expanded={expanded}
      onClick={() => expand(!expanded)}>{expanded ? "收起专题" : "查看全部 " + topics.length + " 个专题"}</button>}
  </section>;
}

export function Workbench({ topics, hits, pinned, open, all, recent, manage, launch, empty }: {
  topics: Topic[]; hits: SearchHit[]; pinned: Scene[]; open: (hit: SearchHit) => void; all: () => void;
  recent: () => void; manage: () => void; launch: (scene: Scene) => void; empty: ReactNode;
}) {
  return <>
    <div className="workbench">
      <section className="desk-block">
        <div className="desk-heading">
          <h2><Clock3 size={21}/>最近笔记</h2>
          <div className="desk-links">
            <button className="desk-link" onClick={recent}>最近打开</button>
            <i/><button className="desk-link" onClick={all}>查看全部<ChevronRight size={15}/></button>
          </div>
        </div>
        {hits.length ? <div className="latest">
          {hits.slice(0, 5).map(hit => {
            const {note} = hit;
            const topic = topics.find(item => note.topicIds.includes(item.id));
            return <button className="latest-row" key={note.id} onClick={() => open(hit)} data-cover={cover(topic?.id ?? "")}>
              <FileText size={19} />
              <strong title={note.title + "\n" + hit.snippet.text}>
                {note.favorite && <Bookmark size={14} fill="currentColor" aria-label="已收藏"/>}{note.title}
              </strong>
              <span>{topic?.name ?? "待整理"}</span>
              <time dateTime={note.updatedAt}>{dateLabel(note.updatedAt)}</time>
            </button>;
          })}
        </div> : <div className="first-note">
          <img src="./art/journal.webp" width="148" height="99" alt=""/>
          <div>{empty}</div>
        </div>}
      </section>
      <section className="desk-block shortcuts">
        <div className="desk-heading">
          <h2><Zap size={21}/>常用入口</h2>
          <button className="desk-link" onClick={manage} aria-label="管理入口"><Settings2 size={16}/>管理</button>
        </div>
        {pinned.map(scene => {
          const Icon = scene.id === "troubleshoot" ? Wrench : scene.id === "reporting" ? MessageSquareText : scene.id === "english-review" ? Languages : Pin;
          return <button key={scene.id} className="shortcut" onClick={() => launch(scene)}>
            <span><Icon size={21}/></span>
            <span><strong>{scene.name}</strong>{scene.description && <small>{scene.description}</small>}</span>
            <ChevronRight size={17}/>
          </button>;
        })}
        {!pinned.length && <button className="shortcut" onClick={manage}><span><Plus size={20}/></span>固定常用入口</button>}
      </section>
    </div>
    <StudyLinks/>
  </>;
}
