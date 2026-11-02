import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { parts } from "@/lib/textbook";
import { useAppState } from "@/lib/store";

export const Route = createFileRoute("/learn/")({
  head: () => ({
    meta: [
      { title: "教材目录 · 外贸学院" },
      { name: "description", content: "《外贸从0到1》8篇41章完整目录：流程、销售、客户开发、谈判、邮件、跟单单证与90天训练。" },
      { property: "og:title", content: "教材目录 · 外贸学院" },
      { property: "og:description", content: "8篇41章外贸全流程体系化教材。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LearnIndex,
});

function LearnIndex() {
  const { state } = useAppState();
  return (
    <div>
      <PageHeader kicker="TEXTBOOK" title="外贸从0到1：全流程体系化笔记" desc="8 篇 41 章 · 由 110 份原始笔记整合" />
      <div className="grid gap-5 p-6 md:grid-cols-2 md:px-10">
        {parts.map((p) => (
          <section key={p.id} className="rounded-lg border bg-card p-5 shadow-card">
            <div className="font-mono text-xs text-primary">PART {String(p.id).padStart(2, "0")}</div>
            <h2 className="mt-1 text-lg font-bold">{p.title}</h2>
            <ul className="mt-3 divide-y">
              {p.chapters.map((c) => (
                <li key={c.id}>
                  <Link to="/learn/$id" params={{ id: String(c.id) }} className="flex items-center gap-3 py-2 text-sm hover:text-primary">
                    <span className="w-10 font-mono text-xs text-muted-foreground">第{c.id}章</span>
                    <span className="flex-1">{c.title}</span>
                    {state.readChapters.includes(c.id) && <CheckCircle2 className="h-4 w-4 text-success" />}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
