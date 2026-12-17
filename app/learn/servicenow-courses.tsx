import { ArrowUpRight, ChevronDown } from "lucide-react";

type Course = {
  title: string;
  english: string;
  format: "英文自学" | "英文讲师授课";
  href: string;
  focus: string;
  terms: Array<[english: string, chinese: string]>;
};

const coursePreview = (id: string) => "https://learning.servicenow.com/lxp?id=learning_course_prev&course_id=" + id;
const universityPaths = "https://www.servicenow.com/content/dam/servicenow-assets/public/en-us/doc-type/infographic/learning-paths.pdf";
const releases = "https://learning.servicenow.com/kb?id=kb_article_view&sysparm_article=KB0010279";

const tracks = [
  {
    id: "hrsd",
    name: "人力资源服务交付",
    tone: "mint",
    pathPage: 23,
    documentation: "https://www.servicenow.com/docs/r/employee-service-management/hr-service-delivery/hr-service-delivery.html",
    bestPractices: "https://mynow.servicenow.com/now/best-practices/collections/hr-service-delivery",
    courses: [
      {
        title: "人力资源服务基础",
        english: "Human Resources (HR) Fundamentals",
        format: "英文讲师授课",
        href: coursePreview("2d97b2c4db1a7340760a7104399619e3"),
        focus: "先分清员工在哪里提交请求、人事团队使用什么记录处理请求，以及 HR Service 怎样定义服务。",
        terms: [["HR Service", "人事服务"], ["HR Case", "人事案例"], ["Employee Center", "员工中心"], ["HR Profile", "人事档案"]],
      },
      {
        title: "HRSD 实施",
        english: "Human Resources Service Delivery (HRSD) Implementation",
        format: "英文自学",
        href: coursePreview("03e7fce053263e50c2245a01a0490ebe"),
        focus: "用一个员工请求梳理 COE、HR Service、Case 和任务的关系，并考虑经办人分派与案例访问权限。",
        terms: [["Center of Excellence (COE)", "人事专业中心"], ["Case Template", "案例模板"], ["Assignment Group", "分派组"], ["Access Control List (ACL)", "访问控制列表"]],
      },
      {
        title: "员工关系",
        english: "HR Service Delivery (HRSD): Employee Relations",
        format: "英文自学",
        href: coursePreview("57bbfc418768be90cfa68519dabb35c5"),
        focus: "学习时关注员工关系案件如何受理、调查和记录，以及哪些参与角色需要访问敏感信息。",
        terms: [["Employee Relations", "员工关系"], ["Allegation", "指控"], ["Investigation", "调查"], ["Confidentiality", "保密性"]],
      },
    ] satisfies Course[],
  },
  {
    id: "itsm",
    name: "IT 服务管理",
    tone: "lilac",
    pathPage: 29,
    documentation: "https://www.servicenow.com/docs/r/it-service-management/r_ITServiceManagement.html",
    bestPractices: "https://mynow.servicenow.com/now/best-practices/collections/it-service-management-best-practices",
    courses: [
      {
        title: "ITSM 基础",
        english: "IT Service Management (ITSM) Fundamentals",
        format: "英文自学",
        href: "https://learning.servicenow.com/lxp/en/it-service-management/it-service-management-itsm-fundamentals-on-demand?course_id=94029ca79335ba54f2d9bc686cba1046&id=learning_course_prev",
        focus: "用一个服务中断场景练习分辨恢复服务、调查根因、执行变更和响应服务请求各自应该走的流程。",
        terms: [["Incident", "事件／故障"], ["Problem", "问题"], ["Change Request", "变更请求"], ["Service Request", "服务请求"]],
      },
      {
        title: "ITSM 实施",
        english: "IT Service Management (ITSM) Implementation",
        format: "英文自学",
        href: "https://learning.servicenow.com/lxp/en/it-service-management/it-service-management-itsm-implementation-on-demand?course_id=06eaa0e487cbb2d05aa9ca2d0ebb350f&id=learning_course_prev",
        focus: "从实施角度检查分派、优先级、SLA 和变更审批如何配合，并明确每一步需要验证什么。",
        terms: [["Impact", "影响度"], ["Urgency", "紧急度"], ["Priority", "优先级"], ["Service Level Agreement (SLA)", "服务级别协议"]],
      },
      {
        title: "重大事件管理基础",
        english: "Major Incident Management Fundamentals",
        format: "英文自学",
        href: coursePreview("9751703247ccd2d8db63fb25126d435d"),
        focus: "沿着候选提议、重大事件确认和协调沟通的顺序看一遍，重点弄清每一步由谁判断、向谁汇报。",
        terms: [["Major Incident Candidate", "重大事件候选"], ["Promote", "提升为重大事件"], ["Communication Plan", "沟通计划"], ["Stakeholder", "利益相关方"]],
      },
    ] satisfies Course[],
  },
] as const;

export function ServiceNowCourses() {
  return <section id="servicenow-courses" className="learn-section learn-wrap" aria-labelledby="servicenow-courses-title">
    <div className="learn-section-head">
      <div>
        <h2 id="servicenow-courses-title">ServiceNow 官方课程</h2>
        <p>HRSD 和 ITSM 各三门。每门附中文学习提示和中英术语对照。</p>
      </div>
      <a className="learn-resource-link" href={releases} target="_blank" rel="noreferrer">ServiceNow University 课程发布目录 <ArrowUpRight size={16} aria-hidden="true" /></a>
    </div>
    <div className="learn-official-tracks">
      {tracks.map(track => <section key={track.id} id={"official-" + track.id}
        className={"learn-official-track learn-tone-" + track.tone} aria-labelledby={"official-" + track.id + "-title"}>
        <header className="learn-track-head">
          <h3 id={"official-" + track.id + "-title"}>{track.id.toUpperCase()} · {track.name}</h3>
          <div className="learn-track-links">
            <a className="learn-resource-link" href={universityPaths + "#page=" + track.pathPage} target="_blank" rel="noreferrer">官方学习路径 <ArrowUpRight size={15} aria-hidden="true" /></a>
            <a className="learn-resource-link" href={track.documentation} target="_blank" rel="noreferrer">Australia 文档 <ArrowUpRight size={15} aria-hidden="true" /></a>
            <a className="learn-resource-link" href={track.bestPractices} target="_blank" rel="noreferrer">Best Practices <ArrowUpRight size={15} aria-hidden="true" /></a>
          </div>
        </header>
        {track.courses.map(course => <article key={course.english} className="learn-official-course">
          <span className="learn-course-format">{course.format}</span>
          <h4>{course.title}</h4>
          <p className="learn-course-english" lang="en">{course.english}</p>
          <p>{course.focus}</p>
          <details className="learn-glossary">
            <summary>重点词汇 <ChevronDown size={16} aria-hidden="true" /></summary>
            <dl>{course.terms.map(([english, chinese]) =>
              <div key={english}><dt lang="en">{english}</dt><dd>{chinese}</dd></div>,
            )}</dl>
          </details>
          <a className="learn-resource-link learn-official-course-link" href={course.href} target="_blank" rel="noreferrer"
            aria-label={"打开官方课程：" + course.title}>打开官方课程 <ArrowUpRight size={17} aria-hidden="true" /></a>
        </article>)}
      </section>)}
    </div>
    <p className="learn-official-note">正式课程在 ServiceNow University 学习。课程版本、报名条件和可用性以官方页面为准。</p>
  </section>;
}
