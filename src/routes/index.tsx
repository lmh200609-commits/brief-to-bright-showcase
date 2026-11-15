import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Mic, BookOpen, GraduationCap, UserRound, Ship } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ProfileDialog } from "@/components/ProfileDialog";
import { useAppState, CERTS } from "@/lib/store";
import { chapters, controlLines, milestones, roadmap15, checklist, getChapter } from "@/lib/textbook";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "外贸学院 · 外贸技能自学系统" },
      { name: "description", content: "AI 导师、英文客户语音陪练、章节测验与能力认证，系统学习外贸从0到1全流程。" },
      { property: "og:title", content: "外贸学院 · 外贸技能自学系统" },
      { property: "og:description", content: "AI 导师 + 客户陪练 + 测验认证，系统学外贸。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { state, ready } = useAppState();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (ready && !state.profile) setOpen(true);
  }, [ready, state.profile]);

  const readPct = Math.round((state.readChapters.length / chapters.length) * 100);
  const totalCheck = checklist.reduce((a, g) => a + g.items.length, 0);
  const checkDone = Object.values(state.checklist).filter(Boolean).length;
  const certs = CERTS.filter((c) => c.check(state)).length;
  const scores = Object.entries(state.quizScores);
  const weak = scores.filter(([, v]) => v < 70).map(([k]) => getChapter(Number(k))).filter(Boolean);
  const nextCh = chapters.find((c) => !state.readChapters.includes(c.id)) ?? chapters[0];
  if (!nextCh) return null;

  return (
    <div>
      <ProfileDialog open={open} onOpenChange={setOpen} />
      <section className="bg-hero px-6 py-10 text-navy-foreground md:px-10">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <div className="text-xs font-semibold tracking-[0.25em] text-primary">FROM 0 TO 1 · EXPORT TRADE</div>
            <h1 className="mt-2 text-3xl font-bold leading-tight md:text-4xl">外贸的本质，是可信的连续推进。</h1>
            <p className="mt-3 text-sm opacity-80">
              读教材 → 被导师追问 → 和“外国客户”开口练 → 测验认证。8 篇 41 章，一单到底。
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/learn/$id" params={{ id: String(nextCh.id) }}>
                  继续学习：第{nextCh.id}章 <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link to="/roleplay">
                  <Mic className="h-4 w-4" /> 开口陪练
                </Link>
              </Button>
            </div>
          </div>
          <button onClick={() => setOpen(true)} className="rounded border border-navy-foreground/20 bg-navy-foreground/5 p-4 text-left text-sm hover:bg-navy-foreground/10">
            <div className="flex items-center gap-2 text-xs opacity-70">
              <UserRound className="h-3.5 w-3.5" /> 学习画像 · 点击修改
            </div>
            {state.profile ? (
              <div className="mt-2 space-y-0.5">
                <div>产品：{state.profile.product}</div>
                <div>市场：{state.profile.market}</div>
                <div>英语：{state.profile.english} · {state.profile.stage}</div>
              </div>
            ) : (
              <div className="mt-2">尚未建立</div>
            )}
          </button>
        </div>
      </section>

      <div className="grid gap-4 p-6 md:grid-cols-4 md:px-10">
        {[
          { k: "教材进度", v: `${readPct}%`, sub: `${state.readChapters.length}/${chapters.length} 章`, icon: BookOpen, pct: readPct },
          { k: "已测章节", v: String(scores.length), sub: scores.length ? `平均 ${Math.round(scores.reduce((a, [, v]) => a + v, 0) / scores.length)} 分` : "还没测验", icon: GraduationCap, pct: (scores.length / 41) * 100 },
          { k: "一单到底", v: `${checkDone}/${totalCheck}`, sub: "总检查表", icon: Ship, pct: (checkDone / Math.max(totalCheck, 1)) * 100 },
          { k: "能力认证", v: `${certs}/6`, sub: "已解锁徽章", icon: GraduationCap, pct: (certs / 6) * 100 },
        ].map((s) => (
          <div key={s.k} className="rounded-lg border bg-card p-4 shadow-card">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              {s.k} <s.icon className="h-4 w-4" />
            </div>
            <div className="mt-1 font-display text-3xl font-bold">{s.v}</div>
            <div className="text-xs text-muted-foreground">{s.sub}</div>
            <Progress value={s.pct} className="mt-3 h-1.5" />
          </div>
        ))}
      </div>

      <section className="mx-6 mb-7 border-y py-5 md:mx-10">
        <h2 className="mb-3 text-lg font-bold">实务工作台</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[{ to: "/quote-check", title: "报价与合同检查" }, { to: "/document-check", title: "单据交叉核对" }, { to: "/english-coach", title: "商务英语教练" }, { to: "/certs", title: "认证产出物" }].map((t) => <Button key={t.to} asChild variant="outline" className="justify-between"><Link to={t.to as "/quote-check" | "/document-check" | "/english-coach" | "/certs"}>{t.title}<ArrowRight /></Link></Button>)}
        </div>
      </section>

      <div className="grid gap-6 px-6 pb-10 md:px-10 lg:grid-cols-3">
        <section className="rounded-lg border bg-card p-5 shadow-card lg:col-span-2">
          <h2 className="text-lg font-bold">一笔外贸业务的 15 步路线图</h2>
          <p className="text-xs text-muted-foreground">来自第1章 · 点击进入</p>
          <ol className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {roadmap15.map((s, i) => (
              <li key={s}>
                <Link to="/learn/$id" params={{ id: "1" }} className="block h-full rounded border bg-background p-2 hover:border-primary">
                  <div className="font-mono text-xs text-primary">{String(i + 1).padStart(2, "0")}</div>
                  <div className="mt-0.5 text-xs font-medium leading-snug">{s}</div>
                </Link>
              </li>
            ))}
          </ol>
          <h3 className="mt-6 text-sm font-bold">四条控制线</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-4">
            {controlLines.map((c, i) => (
              <div key={c.name} className="rounded border-l-4 bg-muted p-3" style={{ borderLeftColor: `var(--chart-${i + 1})` }}>
                <div className="text-sm font-semibold">{c.name}</div>
                <div className="mt-1 text-xs text-muted-foreground">{c.desc}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-6">
          <div className="rounded-lg border bg-card p-5 shadow-card">
            <h2 className="text-lg font-bold">下一步推荐</h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/learn/$id" params={{ id: String(nextCh.id) }} className="flex items-center justify-between rounded bg-accent px-3 py-2 text-accent-foreground">
                  读第{nextCh.id}章 {nextCh.title} <ArrowRight className="h-4 w-4" />
                </Link>
              </li>
              {weak.slice(0, 2).map((c) => (
                <li key={c!.id}>
                  <Link to="/quiz" search={{ ch: c!.id }} className="flex items-center justify-between rounded border px-3 py-2">
                    薄弱：第{c!.id}章 重新测验 <ArrowRight className="h-4 w-4" />
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/roleplay" className="flex items-center justify-between rounded border px-3 py-2">
                  练一次「价格异议」 <ArrowRight className="h-4 w-4" />
                </Link>
              </li>
            </ul>
          </div>
          <div className="rounded-lg border bg-card p-5 shadow-card">
            <h2 className="text-lg font-bold">90 天里程碑</h2>
            <ul className="mt-3 space-y-2">
              {milestones.map((m, i) => {
                const done = m.tasks.filter((_, j) => state.milestonesDone[`${i}-${j}`]).length;
                return (
                  <li key={m.title} className="text-sm">
                    <div className="flex justify-between">
                      <span>{m.title}</span>
                      <span className="font-mono text-xs text-muted-foreground">{done}/{m.tasks.length}</span>
                    </div>
                    <Progress value={(done / Math.max(m.tasks.length, 1)) * 100} className="mt-1 h-1" />
                  </li>
                );
              })}
            </ul>
            <Link to="/toolkit" className="mt-3 inline-block text-xs text-primary">去勾选任务 →</Link>
          </div>
        </section>
      </div>
    </div>
  );
}
