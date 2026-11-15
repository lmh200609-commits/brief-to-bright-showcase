import { createFileRoute } from "@tanstack/react-router";
import { TradeTool } from "@/components/TradeTool";
export const Route = createFileRoute("/english-coach")({
  head: () => ({ meta: [
    { title: "商务英语教练 · 外贸学院" }, { name: "description", content: "润色询盘、谈判、催款与会议商务英文，提供语法语气改进和不同表达。" },
    { property: "og:title", content: "商务英语教练 · 外贸学院" }, { property: "og:description", content: "保留商业条件与承诺边界的专业英文改写。" },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: EnglishCoach,
});
function EnglishCoach() { return <TradeTool kind="english" />; }