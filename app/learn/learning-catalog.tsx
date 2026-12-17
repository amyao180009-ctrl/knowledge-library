"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, Check, ClipboardList, GraduationCap, Languages, LifeBuoy, Timer } from "lucide-react";

const courses = [
  {
    id: "itsm", category: "ServiceNow", title: "ITSM 核心流程", tone: "lilac", Icon: LifeBuoy, minutes: 30,
    description: "用一个服务中断案例，串起 Incident、Major Incident、Problem 和 Change。",
    lessons: [{ title: "区分 Incident 与 Major Incident", prompt: "写下两个需要升级为重大事件的信号。" },
      { title: "区分恢复服务与调查根因", prompt: "用一句话分别说明 Incident 和 Problem 的处理目标。" },
      { title: "选择合适的变更路径", prompt: "为同一个修复方案判断标准、正常或紧急变更。" }],
  },
  {
    id: "hrsd", category: "ServiceNow", title: "HRSD 服务设计", tone: "mint", Icon: ClipboardList, minutes: 25,
    description: "从员工请求出发，理解 HR Service、HR Case 与任务如何组成服务流程。",
    lessons: [{ title: "理解 HR Service 与 HR Case", prompt: "选一个员工请求，分别写出服务名称和案例内容。" },
      { title: "拆分办理任务", prompt: "判断哪些步骤需要独立的负责人或完成条件。" },
      { title: "检查处理流程", prompt: "列出提交、分派、审批和完成环节的验证项。" }],
  },
  {
    id: "japanese", category: "语言学习", title: "日语客户汇报", tone: "peach", Icon: Languages, minutes: 20,
    description: "练习现象说明、原因解释和改修汇报，整理可以复用的日文表达。",
    lessons: [{ title: "说明现象和影响", prompt: "用日语写两句简短说明，分别交代现象和影响对象。" },
      { title: "说明已确认的原因", prompt: "将确定的原因与仍待验证的原因分开表达。" },
      { title: "汇报改修和验证结果", prompt: "用三句日语说明修了什么、如何验证和验证结果。" }],
  },
  {
    id: "english", category: "语言学习", title: "英语技术沟通", tone: "sun", Icon: BookOpen, minutes: 20,
    description: "把报错、调查进展和下一步行动整理成简短、清楚的英文。",
    lessons: [{ title: "描述问题和预期行为", prompt: "分别写一句实际发生的情况和期望结果。" },
      { title: "给出调查进展", prompt: "用两句话写清已验证的内容和当前判断。" },
      { title: "明确行动和时间", prompt: "补上下一步负责人及预计反馈时间。" }],
  },
] as const;

const categories = ["全部", "ServiceNow", "语言学习"] as const;
type Category = typeof categories[number];
type CourseId = typeof courses[number]["id"];
type LessonProgress = Partial<Record<CourseId, number[]>>;
type LearningDemo = { progress: LessonProgress; enrolledCourse?: CourseId };
type Story = { symbol: string; role: string; topic: string; quote: string };
const storageKey = "knowledge-learning-demo-v1";

function loadDemo(): LearningDemo {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (!saved || typeof saved !== "object") return { progress: {} };
    const state = saved as Record<string, unknown>;
    const entries = state.progress && typeof state.progress === "object" ? state.progress as Record<string, unknown> : {};
    const progress: LessonProgress = {};
    for (const course of courses) {
      const items = entries[course.id];
      if (Array.isArray(items)) {
        progress[course.id] = [...new Set(items.filter((item): item is number =>
          typeof item === "number" && Number.isInteger(item) && item >= 0 && item < course.lessons.length,
        ))];
      }
    }
    const enrolledCourse = courses.find(course => course.id === state.enrolledCourse)?.id;
    return { progress, enrolledCourse };
  } catch {
    return { progress: {} };
  }
}

export function LearningCatalog({ stories }: { stories: Story[] }) {
  const [category, setCategory] = useState<Category>("全部");
  const [activeId, setActiveId] = useState<CourseId>("itsm");
  const [enrollId, setEnrollId] = useState<CourseId>("itsm");
  const [enrolledCourse, setEnrolledCourse] = useState<CourseId>();
  const [progress, setProgress] = useState<LessonProgress>({});
  const [ready, setReady] = useState(false);
  const progressHeading = useRef<HTMLHeadingElement>(null);
  const progressSection = useRef<HTMLElement>(null);
  const active = courses.find(course => course.id === activeId) ?? courses[0];
  const completed = progress[active.id] ?? [];
  const percent = Math.round(completed.length / active.lessons.length * 100);
  const visibleCourses = category === "全部" ? courses : courses.filter(course => course.category === category);

  useEffect(() => {
    const saved = loadDemo();
    setProgress(saved.progress);
    setEnrolledCourse(saved.enrolledCourse);
    if (saved.enrolledCourse) {
      setActiveId(saved.enrolledCourse);
      setEnrollId(saved.enrolledCourse);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(storageKey, JSON.stringify({ progress, enrolledCourse })); } catch { /* Optional browser storage. */ }
  }, [progress, enrolledCourse, ready]);

  function start(courseId: CourseId) {
    setActiveId(courseId);
    setEnrollId(courseId);
    window.requestAnimationFrame(() => {
      progressHeading.current?.focus({ preventScroll: true });
      progressSection.current?.scrollIntoView({ block: "start" });
    });
  }

  function toggleLesson(index: number) {
    setProgress(previous => {
      const current = previous[active.id] ?? [];
      return {
        ...previous,
        [active.id]: current.includes(index) ? current.filter(item => item !== index) : [...current, index],
      };
    });
  }

  return <>
    <section id="courses" className="learn-section learn-wrap" aria-labelledby="courses-title">
      <div className="learn-section-head">
        <div><h2 id="courses-title">练习目录</h2><p>按方向挑选一条示例学习路径。</p></div>
        <div className="learn-filters" aria-label="筛选课程">
          {categories.map(item => <button type="button" key={item} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}
        </div>
      </div>
      <div className="learn-course-grid">
        {visibleCourses.map(({ id, category: subject, title, description, tone, minutes, lessons, Icon }) =>
          <article key={id} className={"learn-course learn-tone-" + tone}>
            <div className="learn-course-top">
              <span className="learn-course-icon"><Icon size={26} strokeWidth={2.1} aria-hidden="true" /></span>
              <span className="learn-course-category">{subject}</span>
            </div>
            <h3>{title}</h3>
            <p>{description}</p>
            <div className="learn-course-meta"><span><BookOpen size={15} aria-hidden="true" /> {lessons.length} 节</span>
              <span><Timer size={15} aria-hidden="true" /> 约 {minutes} 分钟</span></div>
            <button type="button" className="learn-course-start" onClick={() => start(id)} aria-label={"体验 " + title}>
              体验课程 <ArrowRight size={17} aria-hidden="true" />
            </button>
          </article>,
        )}
      </div>
    </section>

    <section ref={progressSection} id="progress" className="learn-section learn-wrap" aria-labelledby="progress-title">
      <div className="learn-progress-panel">
        <div className="learn-progress-summary">
          <div className="learn-label"><GraduationCap size={16} aria-hidden="true" /> 进度演示</div>
          <h2 id="progress-title" ref={progressHeading} tabIndex={-1}>我的学习进度</h2>
          <p>勾选已做完的练习，体验进度如何更新。演示进度保存在当前浏览器。</p>
          <label className="learn-select-label">当前课程
            <select value={activeId} onChange={event => {
              const id = event.target.value as CourseId;
              setActiveId(id);
              setEnrollId(id);
            }}>
              {courses.map(course => <option key={course.id} value={course.id}>{course.title}</option>)}
            </select>
          </label>
          <div className="learn-progress-caption"><span aria-live="polite">{completed.length} / {active.lessons.length} 节已完成</span><strong>{percent}%</strong></div>
          <progress value={completed.length} max={active.lessons.length} aria-label={active.title + "完成进度"} />
        </div>
        <div className="learn-lesson-list">
          <div className="learn-lesson-heading"><h3>{active.title}</h3>
            {enrolledCourse === activeId && <span className="learn-enrolled" role="status"><Check size={14} aria-hidden="true" /> 已加入学习计划</span>}
          </div>
          {active.lessons.map((lesson, index) => <label key={lesson.title} className="learn-lesson">
            <input type="checkbox" checked={completed.includes(index)} onChange={() => toggleLesson(index)} />
            <span><strong>{lesson.title}</strong><small>{lesson.prompt}</small></span>
          </label>)}
        </div>
      </div>
    </section>

    <section id="voices" className="learn-section learn-wrap" aria-labelledby="voices-title">
      <div className="learn-section-head">
        <div><h2 id="voices-title">学员视角</h2><p>以下为学习情景示例。</p></div>
      </div>
      <div className="learn-story-grid">
        {stories.map(({ role, symbol, quote, topic }, index) => <figure key={role} className={"learn-story learn-story-" + index}>
          <blockquote>「{quote}」</blockquote>
          <figcaption><span className="learn-avatar" aria-hidden="true">{symbol}</span><span><strong>{role}</strong><small>{topic}</small></span></figcaption>
        </figure>)}
      </div>
    </section>

    <section id="enroll" className="learn-section learn-wrap" aria-labelledby="enroll-title">
      <div className="learn-enroll">
        <div><h2 id="enroll-title">从第一节开始</h2><p>选择一条学习路径，加入本机的演示学习计划。</p></div>
        <form onSubmit={event => {
          event.preventDefault();
          setEnrolledCourse(enrollId);
          start(enrollId);
        }}>
          <label className="learn-select-label">选择课程
            <select value={enrollId} onChange={event => setEnrollId(event.target.value as CourseId)}>
              {courses.map(course => <option key={course.id} value={course.id}>{course.title}</option>)}
            </select>
          </label>
          <button type="submit" className="learn-button learn-button-primary">加入学习计划 <ArrowRight size={18} aria-hidden="true" /></button>
        </form>
      </div>
    </section>
  </>;
}
