import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { TutorChat } from "@/components/TutorChat";
import { chapters, introText } from "@/lib/textbook";

export const Route = createFileRoute("/tutor")({
  head: () => ({
    meta: [
      { title: "苏格拉底导师 · 外贸学院" },
      { name: "description", content: "以提问引导的 AI 外贸导师，基于教材回答报价、谈判、单证与跟单问题。" },
      { property: "og:title", content: "苏格拉底导师 · 外贸学院" },
      { property: "og:description", content: "提问式 AI 外贸导师。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TutorPage,
});

const overview = introText.slice(0, 3000) + "\n\n目录：\n" + chapters.map((c) => `第${c.id}章 ${c.title}`).join("\n");

function TutorPage() {
  return (
    <div className="flex h-screen flex-col">
      <PageHeader kicker="SOCRATIC TUTOR" title="苏格拉底外贸导师" desc="不直接灌答案，而是追问、引导、让你自己想明白。合规问题会提示专业复核。" />
      <div className="mx-auto w-full max-w-3xl flex-1 overflow-hidden border-x bg-muted/30">
        <TutorChat
          title="全书总览"
          context={overview}
          starters={["报关前我要核对哪些东西？", "客户说 your price is too high，我该怎么回应？", "我是零基础，90天应该怎么学？", "T/T 30/70 和 L/C 怎么选？"]}
        />
      </div>
    </div>
  );
}
