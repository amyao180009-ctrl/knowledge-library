import { ArrowDown, ArrowUpRight, LampDesk, Monitor, Plug, VolumeX } from "lucide-react";
import { SpaceTour } from "./space-tour";


const amenities = [
  { title: "静音桌位", detail: "独立桌面适合阅读、记笔记和练习。", Icon: LampDesk },
  { title: "桌边电源", detail: "笔记本电脑和手机可随时充电。", Icon: Plug },
  { title: "白板与共享屏幕", detail: "小组讨论时可展示笔记、流程图和练习内容。", Icon: Monitor },
  { title: "隔音通话间", detail: "给线上会议、口语练习和远程课程留一个独立空间。", Icon: VolumeX },
];

export default function SpacesPage() {
  return <>
    <section className="space-hero" aria-labelledby="space-title">
      <div>
        <h1 id="space-title">给专注留一个<span>位置。</span></h1>
        <p>找一处适合独学、讨论或连线的地方，把下一段时间留给学习。</p>
        <div className="space-actions">
          <a className="space-button" href="./?page=membership#booking">预约体验 <ArrowUpRight size={18} aria-hidden="true" /></a>
          <a className="space-button space-button-quiet" href="#tour">浏览空间 <ArrowDown size={18} aria-hidden="true" /></a>
        </div>
      </div>
      <figure className="space-hero-media">
        <img src="./study-space.webp" width={1320} height={880} alt="夜色中的学习空间，窗前设有木质长桌和独立桌灯" fetchPriority="high" />
        <figcaption>学习空间概念图</figcaption>
      </figure>
    </section>
    <SpaceTour />
    <section className="space-section" aria-labelledby="amenities-title">
      <div className="space-section-heading"><h2 id="amenities-title">空间设施</h2></div>
      <div className="space-amenities">
        {amenities.map(({ title, detail, Icon }) => <article className="space-glass" key={title}>
          <span className="space-icon"><Icon size={22} aria-hidden="true" /></span>
          <h3>{title}</h3><p>{detail}</p>
        </article>)}
      </div>
    </section>
    <section className="space-glass space-end" aria-labelledby="space-plans-title">
      <div><h2 id="space-plans-title">从一次体验开始</h2><p>对比单次、个人月度与小组月度方案。</p></div>
      <a className="space-button" href="./?page=membership">查看会员方案 <ArrowUpRight size={18} aria-hidden="true" /></a>
    </section>
  </>;
}
