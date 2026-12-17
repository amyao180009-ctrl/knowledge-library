import { createRoot } from "react-dom/client";
import "./app/globals.css";
import "./app/knowledge-home.css";
import "./app/education-home.css";
import "./app/library-themes.css";
import "./app/english-topic.css";
import "./app/japanese-topic.css";
import "./app/desk.css";
import "./app/overview.css";
import "./app/orbit.css";
import Workspace from "./app/library/workspace";
import LearningPage from "./app/learn/page";
import SpacesLayout from "./app/spaces/layout";
import SpacesPage from "./app/spaces/page";
import MembershipPage from "./app/spaces/membership/page";

const query = new URLSearchParams(window.location.search);
const page = query.get("page");
const topic = query.get("topic");
const title = page === "learn" ? "学习专区" : page === "spaces" ? "学习空间" : page === "membership" ? "会员与预约" : "";
if (title) document.title = title + " | 我的知识库";
createRoot(document.getElementById("root")!).render(
  page === "learn" ? <LearningPage /> :
  page === "spaces" ? <SpacesLayout><SpacesPage /></SpacesLayout> :
  page === "membership" ? <SpacesLayout><MembershipPage /></SpacesLayout> :
  <Workspace educationStyle={query.get("style") === "education"} initialTopic={topic === "english" || topic === "japanese" || topic === "orbit" ? topic : undefined} />
);
if (window.location.hash) requestAnimationFrame(() => {
  document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
});
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => { navigator.serviceWorker.register("./sw.js").catch(() => {}); });
}
