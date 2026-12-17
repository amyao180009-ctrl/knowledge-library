import { ArrowDown, ArrowLeft, ArrowRight, BookOpen, Check } from "lucide-react";
import { LearningCatalog } from "./learning-catalog";
import { ServiceNowCourses } from "./servicenow-courses";
import "./learning.css";


const stories = [
  { symbol: "卡", role: "ServiceNow 开发者", topic: "ITSM 入门", quote: "把故障、问题和变更放到同一个案例里练习，我终于能说清楚它们各自负责什么。" },
  { symbol: "語", role: "日语学习者", topic: "日语职场表达", quote: "把技术说明改写成客户能读懂的日语，下次汇报时就有具体的表达可以参考。" },
  { symbol: "A", role: "英语学习者", topic: "英语技术沟通", quote: "每次只练一小节，把报错和处理步骤说清楚，比从头背一整页单词更容易坚持。" },
];

export default function LearningPage() {
  return <div className="learning-page">
    <header className="learn-header learn-wrap">
      <a href="./?page=learn" className="learn-brand">
        <span className="learn-brand-mark"><BookOpen size={22} aria-hidden="true" /></span>
        我的知识库<span className="learn-brand-divider">学习专区</span>
      </a>
      <nav aria-label="学习专区导航">
        <a href="#servicenow-courses">官方课程</a>
        <a href="#courses">练习目录</a>
        <a href="#progress">学习进度</a>
        <a href="#voices">学员视角</a>
      </nav>
      <a className="learn-button learn-button-small learn-button-surface" href="./"><ArrowLeft size={16} aria-hidden="true" /> 返回知识库</a>
    </header>

    <main>
      <section className="learn-hero learn-wrap" aria-labelledby="learn-title">
        <div className="learn-hero-copy">
          <h1 id="learn-title">学习<span>专区</span></h1>
          <p>浏览 ServiceNow 官方课程，查看中文导读和重点词汇，或做一节语言练习。</p>
          <div className="learn-actions">
            <a className="learn-button learn-button-primary" href="#enroll">开始学习 <ArrowRight size={19} aria-hidden="true" /></a>
            <a className="learn-button learn-button-surface" href="#servicenow-courses">浏览官方课程 <ArrowDown size={19} aria-hidden="true" /></a>
          </div>
        </div>
        <figure className="learn-hero-media">
          <img src="./learning-clay.webp" alt="" width={1240} height={930} loading="lazy" />
          <span className="learn-hero-check" aria-hidden="true"><Check size={17} strokeWidth={3} /></span>
        </figure>
      </section>

      <ServiceNowCourses />
      <LearningCatalog stories={stories} />
    </main>

    <footer className="learn-footer learn-wrap">
      <span>我的知识库 · 学习专区</span>
      <a href="./">返回知识库 <ArrowRight size={16} aria-hidden="true" /></a>
    </footer>
  </div>;
}
