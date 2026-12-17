"use client";

import {
  BookOpen, Check, CircleCheck, FilePlus2, Link2, Orbit, Pencil, Plus,
  RotateCcw, Rocket, Telescope, X,
} from "lucide-react";
import {
  useId, useLayoutEffect, useMemo, useReducer, useRef, useState,
  type CSSProperties, type Dispatch,
} from "react";
import type { Note } from "@/lib/knowledge";
import {
  initialOrbit, lesson, lessonDraft, linked, navigateOrbit, personalOrbit, position, quiz,
  type OrbitAction, type OrbitState,
} from "@/lib/orbit";

type Star = { key: string; label: string; sprite: number };
type Point = { x: number; y: number };

function planet(index: number) {
  return "./art/orbit/planet-" + index + ".webp";
}

function FlightPath({ target, from, to }: { target: Point; from: string; to: string }) {
  const id = useId();
  const { x, y } = target;
  const midX = (50 + x) / 2 + (y - 45.7) * .18;
  const midY = (45.7 + y) / 2 - (x - 50) * .18;
  return <g>
    <defs>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="50" y1="45.7" x2={x} y2={y}>
        <stop stopColor={from} /><stop offset="1" stopColor={to} />
      </linearGradient>
    </defs>
    <path d={`M50,45.7 Q${midX},${midY} ${x},${y}`} stroke={`url(#${id})`}
      strokeOpacity=".74" vectorEffect="non-scaling-stroke" />
    <circle cx={.1225 * 50 + .455 * midX + .4225 * x}
      cy={.1225 * 45.7 + .455 * midY + .4225 * y} r=".29" fill="#fff"/>
  </g>;
}

function StarButton({ star, slot, count, seen, visit }: {
  star: Star; slot: number; count: number; seen: boolean; visit: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const point = position(slot, count);
  const last = useRef(point);
  // Opposite curved paths prevent the old and new planets passing through each other.
  useLayoutEffect(() => {
    const node = button.current;
    const { x, y } = last.current;
    const dx = point.x - x, dy = point.y - y;
    last.current = { x: point.x, y: point.y };
    if (!node?.animate || (!dx && !dy) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const motion = node.animate([
      { left: x + "%", top: y + "%" },
      { left: x + dx / 2 - dy * .23 + "%", top: y + dy / 2 + dx * .23 + "%" },
      { left: point.x + "%", top: point.y + "%" },
    ], { duration: 580, easing: "cubic-bezier(.3,0,.2,1)" });
    return () => motion.cancel();
  }, [point.x, point.y]);
  const style = {
    left: point.x + "%", top: point.y + "%", "--light": lesson[star.sprite].color,
    "--diameter": (slot ? [11.8, 12.5, 13, 11.3, 12, 13.3, 11.4][star.sprite] : 26.8) + "cqmin",
  } as CSSProperties;
  return <button ref={button} type="button" className="orbit-planet" aria-pressed={slot === 0}
    aria-label={star.label} title={star.label} data-seen={seen} onClick={visit} style={style}>
    <img alt="" draggable={false} src={planet(star.sprite)} />
    <span>{star.label}</span>
  </button>;
}

function Sky({ stars, connections, seen, visit, personal = false }: {
  stars: Star[]; connections: string[]; seen?: number[]; visit: (key: string) => void; personal?: boolean;
}) {
  return <section className="orbit-field" aria-label={personal ? "我的笔记星球" : "VPN 故障复盘知识点"}>
    <div className="orbit-sky">
      <svg className="orbit-paths" aria-hidden="true" viewBox="0 0 100 100" fill="none" preserveAspectRatio="none">
        <g stroke="#b0c6ff" strokeOpacity=".25">
          <ellipse cx="50" cy="45.7" rx="36" ry="34.6" vectorEffect="non-scaling-stroke" />
          <ellipse cx="50" cy="45.7" rx="34" ry="22" transform="rotate(-23 50 45.7)" strokeOpacity=".18" vectorEffect="non-scaling-stroke" />
          <ellipse cx="50" cy="45.7" rx="30" ry="18" transform="rotate(26 50 45.7)" strokeOpacity=".16" vectorEffect="non-scaling-stroke" />
        </g>
        <g className="orbit-rays" key={stars[0]?.key}>
          {stars.map((star, index) => index > 0 && connections.includes(star.key) &&
            <FlightPath key={star.key} target={position(index, stars.length)}
              from={lesson[stars[0].sprite].color} to={lesson[star.sprite].color}/>)}
        </g>
      </svg>
      {stars.map((star, slot) => <StarButton key={star.key} star={star} slot={slot} count={stars.length}
        seen={!!seen?.includes(star.sprite)} visit={() => visit(star.key)}/>)}
      {!stars.length && <img className="orbit-empty-world" src={planet(2)} alt=""/>}
      {seen && <div className="orbit-progress"><span>已探索 {seen.length} / {lesson.length}</span>
        <span aria-hidden="true">{lesson.map((n, i) => <i key={n.label} data-active={i < seen.length}/>)}</span>
      </div>}
      {personal && !!stars.length && <div className="orbit-progress"><Link2 size={16}/>连线表示已关联</div>}
    </div>
  </section>;
}

function Nearby({ label, sprite, open, result }: {
  label: string; sprite: number; open: () => void; result?: boolean;
}) {
  return <button type="button" className="orbit-near" onClick={open}>
    <img src={planet(sprite)} alt="" width={50} height={50} />
    <span>{label}</span>
    {result !== undefined && <small className={result ? "is-right" : ""}>
      {result ? <><Check size={16}/>答对</> : "再复习"}</small>}
  </button>;
}

function LessonReader({ state, send, draft }: {
  state: OrbitState; send: Dispatch<OrbitAction>; draft: (note: Note) => void;
}) {
  const { order, step, answers } = state;
  const index = order[0], entry = lesson[index];
  const start = () => send({ type: "start" });
  const exit = () => send({ type: "exit" });
  const visit = (id: number) => send({ type: "visit", id });
  const questionTitle = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLButtonElement>(null);
  const initial = useRef(true);
  useLayoutEffect(() => {
    if (initial.current) { initial.current = false; return; }
    if (step !== null && answers.length > step) feedback.current?.focus({ preventScroll: true });
    else if (step !== null) questionTitle.current?.focus({ preventScroll: true });
  }, [step, answers.length]);
  if (step === null) return <>
    <div className="orbit-row">
      <div className="orbit-meta"><i style={{ background: entry.color }}/>{entry.type}</div>
      <button type="button" className="orbit-faint" onClick={() => draft(lessonDraft(index))}>
        <FilePlus2 size={16}/>存为笔记
      </button>
    </div>
    <h2>{entry.title}</h2>
    <p>{entry.body}</p>
    {entry.quote && <blockquote lang={entry.lang}>{entry.quote}</blockquote>}
    <section className="orbit-related">
      <h3>关联笔记</h3>
      {entry.links.map(([id, label]) => <Nearby key={id} label={label} sprite={id} open={() => visit(id)} />)}
    </section>
    <button type="button" className="orbit-primary" onClick={start}>
      <Rocket size={19}/>开始情境挑战 · {quiz.length} 题
    </button>
  </>;
  if (step === quiz.length) {
    const score = quiz.filter((q, i) => answers[i] === q.correct).length;
    return <>
      <div className="orbit-meta"><CircleCheck size={18}/>挑战完成</div>
      <h2 className="orbit-score" ref={questionTitle} tabIndex={-1}>{score} / {quiz.length} 答对</h2>
      <section className="orbit-related orbit-score-list"><h3>按知识点复盘</h3>
        {quiz.map(({ id, correct }, i) => <Nearby key={id} label={lesson[id].label} sprite={id}
          open={() => visit(id)} result={answers[i] === correct} />)}
      </section>
      <button type="button" className="orbit-primary" onClick={exit}><Telescope size={19}/>返回自由探索</button>
      <button type="button" className="orbit-faint orbit-retry" onClick={start}><RotateCcw size={16}/>再挑战一次</button>
    </>;
  }
  const q = quiz[step], answer = answers[step], answered = answer !== undefined;
  return <>
    <div className="orbit-row">
      <div className="orbit-meta">情境挑战 · {step + 1} / {quiz.length}</div>
      <button type="button" className="orbit-faint" onClick={exit}><X size={16}/>退出挑战</button>
    </div>
    <h2 ref={questionTitle} tabIndex={-1}>{q.q}</h2>
    <div className="orbit-choices" key={step}>
      {q.answers.map((choice, i) => <button type="button" key={i} disabled={answered}
        className={answered ? i === q.correct ? "is-correct" : i === answer ? "is-incorrect" : "" : ""}
        onClick={() => send({ type: "answer", index: i })}>
        <b>{String.fromCharCode(65 + i)}</b><span lang={lesson[q.id].lang}>{choice}</span>
        {answered && (i === q.correct ? <Check size={18} aria-label="正确"/> : i === answer ? <X size={18} aria-label="错误"/> : null)}
      </button>)}
    </div>
    {answered && <>
      <div className="orbit-reason">
        <strong>{answer === q.correct ? "答对了" : "正确答案是 " + String.fromCharCode(65 + q.correct)} · {lesson[q.id].label}</strong>
        <p>{q.why}</p>
      </div>
      <button ref={feedback} type="button" className="orbit-primary" onClick={() => send({ type: "next" })}>
        {step === quiz.length - 1 ? "查看复盘" : "下一题"}
      </button>
    </>}
  </>;
}

function PersonalSky({ notes, open, create, status, title }: {
  notes: Note[]; open: (note: Note) => void; create: () => void; title: string; status: string;
}) {
  const [focus, setFocus] = useState("");
  const pool = useMemo(() => notes.filter(note => note.topicIds.includes("orbit"))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [notes]);
  const worlds = useMemo(() => personalOrbit(pool, focus), [pool, focus]);
  const current = worlds[0];
  const constellation = useMemo(() => new Map(pool.map((n, i) => [n.id, i % lesson.length])), [pool]);
  const stars = worlds.map(note => ({ key: note.id, label: note.title, sprite: constellation.get(note.id)! }));
  const related = worlds.filter(n => linked(current, n));
  const other = related.length ? related : worlds.slice(1);
  return <>
    <Sky stars={stars} connections={related.map(n => n.id)} visit={setFocus} personal />
    <section className="orbit-reader" aria-live="polite">
      {current ? <>
        <div className="orbit-row"><div className="orbit-meta"><i style={{ background: lesson[stars[0].sprite].color }}/>{current.type}</div>
          <button type="button" className="orbit-faint" onClick={create}><Plus size={16}/>新笔记</button>
        </div>
        {pool.length > lesson.length && <select className="orbit-picker" aria-label="选择中心笔记"
          value={current.id} onChange={event => setFocus(event.target.value)}>
          {pool.map(note => <option key={note.id} value={note.id}>{note.title}</option>)}
        </select>}
        <h2 className="orbit-excerpt-title">{current.title}</h2>
        <p className="orbit-excerpt">{current.body}</p>
        {!!other.length && <section className="orbit-related">
          <h3>{related.length ? "关联笔记" : "同专题笔记"}</h3>
          {other.slice(0, 3).map(note => <Nearby key={note.id} sprite={constellation.get(note.id)!}
            label={note.title} open={() => setFocus(note.id)} />)}
        </section>}
        <button type="button" className="orbit-primary" onClick={() => open(current)}><BookOpen size={18}/>打开完整笔记</button>
      </> : status !== "ready" ? <h2>{status === "loading" ? "正在读取笔记…" : "暂时无法读取笔记"}</h2> : <>
        <div className="orbit-meta"><Telescope size={19}/>我的星图</div>
        <h2>点亮第一颗星球</h2>
        <p>新建一条笔记，或在已有笔记里勾选「{title}」专题。保存后，每条笔记都会成为一颗星球。</p>
        <p>在编辑器里选好「相关笔记」，星球之间就会出现连线。</p>
        <button type="button" className="orbit-primary" onClick={create}><Plus size={18}/>新建专题笔记</button>
      </>}
    </section>
  </>;
}

export function OrbitTopic({ title, notes, edit, create, open, draft, status }: {
  title: string; notes: Note[]; edit: () => void; create: () => void;
  open: (note: Note) => void; draft: (note: Note) => void; status: string;
}) {
  const [personal, setPersonal] = useState(false);
  const [state, send] = useReducer(navigateOrbit, initialOrbit);
  const stars = state.order.map(id => ({ key: String(id), label: lesson[id].label, sprite: id }));
  return <section className="orbit-topic" aria-labelledby="orbit-heading">
    <header className="orbit-head">
      <div className="orbit-name">
        <Orbit size={27} aria-hidden="true"/><h1 id="orbit-heading">{title}</h1>
        <button type="button" className="orbit-edit" onClick={edit} aria-label="编辑专题" title="编辑专题"><Pencil size={16}/></button>
      </div>
      <div className="orbit-mode" role="group" aria-label="星图内容">
        <button type="button" aria-pressed={!personal} onClick={() => setPersonal(false)}>VPN 故障复盘</button>
        <button type="button" aria-pressed={personal} onClick={() => setPersonal(true)}>我的星图</button>
      </div>
    </header>
    <div className="orbit-body">
      {personal ? <PersonalSky notes={notes} create={create} open={open} title={title} status={status} /> : <>
        <Sky stars={stars} connections={lesson[state.order[0]].links.map(([id]) => String(id))} seen={state.seen}
          visit={key => send({ type: "visit", id: Number(key) })} />
        <section className="orbit-reader" aria-live="polite" aria-label="知识点与情境挑战">
          <LessonReader state={state} send={send} draft={draft}/>
        </section>
      </>}
    </div>
  </section>;
}
