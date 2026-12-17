"use client";

import {
  Bookmark, BookOpenCheck, CalendarDays, ChevronDown, CircleHelp, CloudCog,
  Coffee, FolderClosed, GraduationCap, House, Layers, LibraryBig, Moon, Network, Orbit, PanelLeft, Plus, Sun,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import type { Topic } from "@/lib/knowledge";

const navigation = [
  { id: "home", text: "首页", Icon: House },
  { id: "notes", text: "所有笔记", Icon: LibraryBig },
  { id: "favorites", text: "我的收藏", Icon: Bookmark },
  { id: "map", text: "知识导图", Icon: Network },
  { id: "review", text: "今日复习", Icon: BookOpenCheck },
] as const;
type Destination = (typeof navigation)[number]["id"];
export type Page = Exclude<Destination, "favorites">;

export function cover(id: string) {
  return ["english", "japanese", "hrsd", "itsm", "itom", "orbit"].includes(id) ? id : "coast";
}

export function usePreference(key: string) {
  const [enabled, set] = useState(false);
  useEffect(() => {
    try { set(localStorage.getItem(key) === "1"); } catch { /* Preferences are optional. */ }
  }, [key]);
  return [enabled, () => {
    set(!enabled);
    try { localStorage.setItem(key, enabled ? "0" : "1"); } catch { /* Keep the session setting. */ }
  }] as const;
}

export function StudyLinks() {
  return <div className="study-links">
    <a href="./?page=learn" className="nav-item"><GraduationCap size={20} />学习专区</a>
    <a href="https://arch-studio-itsm-itam.amyao180009.chatgpt.site/" className="nav-item studio-link" target="_blank" rel="noopener noreferrer" title="架构研习社（新标签页打开）"><Layers size={20} />架构研习社</a>
    <a href="./?page=spaces" className="nav-item"><Coffee size={20} />学习空间</a>
  </div>;
}

const today = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", year: "numeric", month: "long", day: "numeric" });
const weekday = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", weekday: "long" });

export function Desk({ children, theme, page, favorites, active, topics, counts, due, now, go, select,
  newTopic, backup, rules, newNote, night, toggleNight, language }: {
  children: ReactNode; theme: string; page: Page; favorites: boolean; active?: string;
  topics: Topic[]; counts: Map<string, number>; due: number; now: Date;
  go: (id: Destination) => void; select: (id: string) => void; newTopic: () => void;
  backup: () => void; rules: () => void; newNote: () => void; night: boolean; toggleNight: () => void; language: boolean;
}) {
  const [collapsed, toggle] = usePreference("library-rail-compact");
  const groups = Array.from(new Set(topics.map(item => item.group)));
  const nav = (mobile = false) => <nav className={"nav-list" + (mobile ? " mobile-nav" : "")} aria-label="主导航">
    {navigation.map(({id, text, Icon}) => {
      const current = (favorites ? "favorites" : page) === id && (!active || mobile || favorites);
      return <button key={id} className={"nav-item" + (current ? " is-current" : "")}
        title={text} aria-label={text} aria-current={current ? "page" : undefined} onClick={() => go(id)}>
        <Icon size={20} aria-hidden="true" /><span>{text}</span>
        {id === "review" && due > 0 && <span className="nav-count">{due}</span>}
      </button>;
    })}
  </nav>;
  const brand = <><img src="./favicon.svg" width="38" height="38" alt="" /><span>我的知识库</span></>;
  const nightLabel = night ? "切换到日间模式" : "切换到夜间模式";
  return <div className={"workspace desk " + theme + (night ? " night" : "") + (collapsed ? " compact" : "")}>
    <aside className="sidebar">
      <button className="brand" onClick={() => go("home")}>{brand}</button>
      {nav()}
      <div className="sidebar-topics">
        <div className="sidebar-heading"><span>我的专题</span>
          <button className="icon-button" aria-label="新建专题" title="新建专题" onClick={newTopic}><Plus size={18} /></button>
        </div>
        {groups.map(group => <details open className="topic-group" key={group}>
          <summary><ChevronDown size={14}/>{group}</summary>
          {topics.filter(t => t.group === group).map(topic => <button key={topic.id}
            className={"topic-link" + (active === topic.id ? " topic-current" : "")}
            aria-current={active === topic.id ? "page" : undefined} data-cover={cover(topic.id)} onClick={() => select(topic.id)}>
            {topic.id === "orbit" ? <Orbit size={18} /> : <FolderClosed size={18} />}<span>{topic.name}</span>
            {(topic.id !== "orbit" || !!counts.get(topic.id)) && <small>{counts.get(topic.id)}</small>}
          </button>)}
        </details>)}
      </div>
      <StudyLinks />
      <button className="nav-item data-nav" onClick={backup}><CloudCog size={20} /><span>数据与备份</span></button>
    </aside>
    <div className="main-shell">
      <header className="topbar">
        <div className="desk-date">
          <button type="button" className="icon-button" onClick={toggle} aria-label={collapsed ? "展开侧栏" : "收起侧栏"} aria-expanded={!collapsed}><PanelLeft size={20}/></button>
          <i/><CalendarDays size={17} /><span suppressHydrationWarning>{today.format(now)}</span><span suppressHydrationWarning>{weekday.format(now)}</span>
        </div>
        <button className="mobile-brand" onClick={() => go("home")}>{brand}</button>
        <div className="top-actions">
          <button className="icon-button mobile-data" aria-label="数据与备份" onClick={backup}><CloudCog size={20}/></button>
          <button className="icon-button" onClick={toggleNight} title={nightLabel} aria-label={nightLabel}>
            {night ? <Sun size={20} /> : <Moon size={20} />}</button>
          <button className="icon-button rules-button" aria-label="使用规则" title="使用规则" onClick={rules}><CircleHelp size={20} /><span>使用规则</span></button>
          <i/>
          <button className="button button-primary" onClick={newNote}><Plus size={19} />{language ? "记笔记" : "随手记"}</button>
        </div>
      </header>
      <main className="main-content">{children}</main>
    </div>
    {nav(true)}
  </div>;
}
