import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { CheckCircle2, XCircle, Loader2, Sparkle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/AppShell";
import { jsonAi } from "@/lib/ai-client";
import { chapters, getChapter } from "@/lib/textbook";
import { useAppState } from "@/lib/store";

export const Route = createFileRoute("/quiz")({
  validateSearch: z.object({ ch: z.number().optional(), go: z.number().optional() }),
  head: () => ({
    meta: [
      { title: "章节测验 · 外贸学院" },
      { name: "description", content: "按章节 AI 出题：单选、判断、情景题，即时批改并引用教材解析。" },
      { property: "og:title", content: "章节测验 · 外贸学院" },
      { property: "og:description", content: "AI 按章节出题，即时批改。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: QuizPage,
});

type Q = { type: string; question: string; options: string[]; answer: number; explanation: string };
const TYPE: Record<string, string> = { single: "单选", judge: "判断", scenario: "情景" };

function QuizPage() {
  const { ch, go } = Route.useSearch();
  const { state, update } = useAppState();
  const [sel, setSel] = useState<number>(ch ?? 1);
  const [qs, setQs] = useState<Q[] | null>(null);
  const [ans, setAns] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const c = getChapter(sel)!;
  useEffect(() => {
    if (ch) setSel(ch);
  }, [ch]);
  const [autoKey, setAutoKey] = useState<number | undefined>();
  useEffect(() => {
    if (go && go !== autoKey && (!ch || sel === ch)) {
      setAutoKey(go);
      void gen();
    }
  });

  async function gen() {
    setLoading(true);
    setErr("");
    setQs(null);
    setAns({});
    try {
      const r = await jsonAi<{ questions: Q[] }>({ mode: "quiz", title: `第${c.id}章 ${c.title}`, context: c.body, count: 5 });
      setQs(r.questions);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const answered = qs ? Object.keys(ans).length : 0;
  const correct = qs ? qs.filter((q, i) => ans[i] === q.answer).length : 0;
  const allDone = qs && answered === qs.length;

  function pick(i: number, o: number) {
    if (ans[i] != null || !qs) return;
    const next = { ...ans, [i]: o };
    setAns(next);
    if (Object.keys(next).length === qs.length) {
      const pct = Math.round((qs.filter((q, j) => next[j] === q.answer).length / qs.length) * 100);
      update((s) => ({ ...s, quizScores: { ...s.quizScores, [sel]: Math.max(s.quizScores[sel] ?? 0, pct) } }));
    }
  }

  return (
    <div>
      <PageHeader kicker="QUIZ" title="章节测验" desc="AI 依据章节内容即时出题；不会把教材中已标注的错误写法当答案。" />
      <div className="mx-auto max-w-3xl space-y-6 p-6">
        <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-4 shadow-card">
          <select value={sel} onChange={(e) => { setSel(Number(e.target.value)); setQs(null); }} className="h-10 flex-1 rounded border bg-background px-3 text-sm">
            {chapters.map((x) => (
              <option key={x.id} value={x.id}>
                第{x.id}章 {x.title}{state.quizScores[x.id] != null ? `（最佳 ${state.quizScores[x.id]}）` : ""}
              </option>
            ))}
          </select>
          <Button onClick={gen} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkle className="h-4 w-4" />}
            {loading ? "出题中…" : qs ? "换一组" : "生成 5 道题"}
          </Button>
        </div>
        {err && <div className="rounded border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{err}</div>}
        {loading && <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-32 animate-pulse rounded-lg bg-muted" />)}</div>}
        {qs?.map((q, i) => (
          <div key={i} className="rounded-lg border bg-card p-5 shadow-card">
            <div className="flex items-center gap-2 text-xs">
              <span className="rounded bg-secondary px-2 py-0.5 font-semibold">{TYPE[q.type] ?? "单选"}</span>
              <span className="font-mono text-muted-foreground">Q{i + 1}</span>
            </div>
            <div className="mt-2 font-medium">{q.question}</div>
            <div className="mt-3 space-y-2">
              {q.options.map((o, j) => {
                const chosen = ans[i] === j;
                const show = ans[i] != null;
                const right = j === q.answer;
                return (
                  <button
                    key={j}
                    onClick={() => pick(i, j)}
                    className={`flex w-full items-center gap-2 rounded border px-3 py-2 text-left text-sm ${
                      show && right ? "border-success bg-success/10" : show && chosen ? "border-destructive bg-destructive/10" : "hover:border-primary"
                    }`}
                  >
                    {show && right ? <CheckCircle2 className="h-4 w-4 text-success" /> : show && chosen ? <XCircle className="h-4 w-4 text-destructive" /> : <span className="w-4" />}
                    {o}
                  </button>
                );
              })}
            </div>
            {ans[i] != null && <div className="mt-3 rounded bg-muted p-3 text-sm"><b>解析：</b>{q.explanation}</div>}
          </div>
        ))}
        {allDone && (
          <div className="rounded-lg bg-hero p-6 text-center text-navy-foreground">
            <div className="font-display text-4xl font-bold">{Math.round((correct / qs!.length) * 100)} 分</div>
            <div className="mt-1 text-sm opacity-80">答对 {correct}/{qs!.length}</div>
            <div className="mt-4 flex justify-center gap-2">
              <Button variant="secondary" asChild><Link to="/learn/$id" params={{ id: String(sel) }}>回看本章</Link></Button>
              <Button onClick={gen}>再来一组</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
