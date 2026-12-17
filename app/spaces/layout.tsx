import type { ReactNode } from "react";
import { ArrowUpRight, Layers } from "lucide-react";
import "./spaces.css";

export default function SpacesLayout({ children }: { children: ReactNode }) {
  return <div className="study-spaces">
    <header className="space-header space-wrap">
      <a className="space-brand" href="./"><span><Layers size={21} aria-hidden="true" /></span>我的知识库</a>
      <nav aria-label="学习空间导航">
        <a href="./?page=spaces">空间导览</a>
        <a href="./?page=membership">会员方案</a>
      </nav>
      <a className="space-button space-button-compact" href="./?page=membership#booking">预约体验 <ArrowUpRight size={17} aria-hidden="true" /></a>
    </header>
    <main className="space-wrap">{children}</main>
    <footer className="space-footer space-wrap">
      <span>我的知识库 · 学习空间</span>
      <a href="./?page=learn">学习专区 <ArrowUpRight size={15} aria-hidden="true" /></a>
    </footer>
  </div>;
}
