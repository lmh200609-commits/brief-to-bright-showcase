import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { AlertTriangle, ChevronLeft, ChevronRight, GraduationCap, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/Markdown";
import { TutorChat } from "@/components/TutorChat";
import { errata, getChapter, parts } from "@/lib/textbook";
import { useAppState } from "@/lib/store";
import { chapterPractice } from "@/lib/training";

export const Route = createFileRoute("/learn/$id")({
  loader: ({ params }) => {
    const c = getChapter(Number(params.id));
    if (!c) throw notFound();
    return { id: c.id, title: c.title };
  },
  head: ({ loaderData }) => {
    const t = loaderData ? `第${loaderData.id}章 ${loaderData.title} · 外贸学院` : "章节 · 外贸学院";
    return {
      meta: [
        { title: t },
        { name: "description", content: `${loaderData?.title ?? "外贸教材章节"}：阅读教材并向 AI 导师提问。` },
        { property: "og:title", content: t },
        { property: "og:description", content: "外贸从0到1 教材章节阅读与 AI 导师。" },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: ChapterPage,
});

function ChapterPage() {
  const { id } = Route.useLoaderData();
  const c = getChapter(id);
  const { state, update } = useAppState();
  if (!c) return null;
  const practice = chapterPractice(id);
  const toolPath = practice.tool === "documents" ? "/document-check" : practice.tool === "english" ? "/english-coach" : "/quote-check";
  const read = state.readChapters.includes(id);
  const part = parts[c.part - 1];
  const errs = errata.filter((e) => e.chapter === id);

  return (
    <div className="grid lg:grid-cols-[1fr_400px]">
      <article className="min-w-0 px-6 py-8 md:px-12">
        <div className="text-xs text-muted-foreground">
          <Link to="/learn" className="hover:text-primary">教材</Link> / 第{c.part}篇 {part?.title}
        </div>
        <h1 className="mt-2 text-3xl font-bold">
          <span className="mr-2 font-mono text-primary">{id}</span>
          {c.title}
        </h1>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" variant={read ? "secondary" : "default"} onClick={() => update((s) => ({ ...s, readChapters: read ? s.readChapters.filter((x) => x !== id) : [...s.readChapters, id] }))}>
            <CheckCircle2 className="h-4 w-4" /> {read ? "已读完" : "标记读完"}
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link to="/quiz" search={{ ch: id }}>
              <GraduationCap className="h-4 w-4" /> 本章测验
            </Link>
          </Button>
          <Button size="sm" variant="outline" asChild><Link to="/roleplay" search={{ sc: practice.scenario }}>场景陪练</Link></Button>
          <Button size="sm" variant="outline" asChild><Link to={toolPath}>实务练习</Link></Button>
          <Button size="sm" variant="outline" asChild><Link to="/certs" search={{ cert: practice.cert }}>能力认证</Link></Button>
        </div>
        {errs.length > 0 && (
          <div className="mt-6 rounded border border-warning bg-warning/15 p-4 text-sm">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4" /> 纠错标注：原始资料中存在错误，勿照抄
            </div>
            <ul className="mt-2 space-y-1">
              {errs.map((e) => (
                <li key={e.wrong}>
                  <s className="text-destructive">{e.wrong}</s> → <b>{e.right}</b>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-6 max-w-3xl">
          <Markdown>{c.body}</Markdown>
        </div>
        <div className="mt-10 flex max-w-3xl justify-between border-t pt-4 text-sm">
          {getChapter(id - 1) ? (
            <Link to="/learn/$id" params={{ id: String(id - 1) }} className="flex items-center gap-1 hover:text-primary">
              <ChevronLeft className="h-4 w-4" /> 第{id - 1}章
            </Link>
          ) : <span />}
          {getChapter(id + 1) && (
            <Link to="/learn/$id" params={{ id: String(id + 1) }} className="flex items-center gap-1 hover:text-primary">
              第{id + 1}章 <ChevronRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </article>
      <aside className="sticky top-0 h-[70vh] border-t bg-muted/40 lg:h-screen lg:border-l lg:border-t-0">
        <div className="border-b bg-card px-4 py-3">
          <div className="text-sm font-bold">问导师 · 本章</div>
          <div className="text-xs text-muted-foreground">导师只依据本章内容引导你思考</div>
        </div>
        <div className="h-[calc(100%-57px)]">
          <TutorChat
            title={`第${id}章 ${c.title}`}
            context={c.body}
            starters={[`用我的产品举例，讲讲「${c.title}」的核心`, "这一章最容易犯的错误是什么？", "考考我这一章"]}
          />
        </div>
      </aside>
    </div>
  );
}
