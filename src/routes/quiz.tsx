import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Loader2, Sparkle, ShieldCheck, Award, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/AppShell";
import { QuestionCard } from "@/components/QuestionCard";
import { jsonAi } from "@/lib/ai-client";
import { chapters, getChapter } from "@/lib/textbook";
import { useAppState } from "@/lib/store";
import { getCert, certIdSchema, chapterPractice } from "@/lib/training";
import { quizResultSchema, validQuestions, quizScore, isCorrect, type Question, type QuizAnswer } from "@/lib/assessment";
import { publishQuizSession } from "@/lib/quiz-session";
import { registerAssistantPage, validateSpokenAnswer } from "@/lib/assistant-page";

export const Route = createFileRoute("/quiz")({
  validateSearch: z.object({ ch: z.number().int().min(1).max(41).optional(), go: z.number().optional(), cert: certIdSchema.optional() }),
  head: () => ({ meta: [
    { title: "章节测验与认证考核 · 外贸学院" },
    { name: "description", content: "单选、判断、情景、找茬、排序五类章节题与冷面考官认证考核。" },
    { property: "og:title", content: "章节测验与认证考核 · 外贸学院" },
    { property: "og:description", content: "五类教材测验，练习即时解析、认证统一交卷评分。" },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: QuizPage,
});
function QuizPage() {
  const { ch, go, cert: certId } = Route.useSearch();
  const cert = getCert(certId);
  const { state, update } = useAppState();
  const [sel, setSel] = useState(ch ?? cert?.chapters[0] ?? 1);
  const [qs, setQs] = useState<Question[] | null>(null);
  const [answers, setAnswers] = useState<Record<number, QuizAnswer>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const autoKey = useRef<number | undefined>(undefined);
  const requestLock = useRef(false);
  const scope = useRef(0);
  const queuedStart = useRef<number | undefined>(undefined);
  const selectedScope = useRef(`${ch ?? cert?.chapters[0] ?? 1}:${certId ?? "practice"}`);
  useEffect(() => {
    publishQuizSession({ chapter: sel, title: cert?.name ?? getChapter(sel)?.title ?? "", phase: loading ? "loading" : qs ? "ready" : error ? "error" : "idle", questions: (qs ?? []).map(({ type, question, options }) => ({ type, question, options })), answered: Object.keys(answers).map(Number), error, certification: Boolean(cert), submitted });
  }, [sel, qs, answers, loading, error, certId, submitted]);
  useEffect(() => () => { publishQuizSession(null); }, []);
  useEffect(() => {
    const next = `${ch ?? cert?.chapters[0] ?? 1}:${certId ?? "practice"}`;
    if (selectedScope.current === next) return;
    selectedScope.current = next;
    scope.current += 1; setSel(ch ?? cert?.chapters[0] ?? 1); setQs(null); setAnswers({}); setSubmitted(false);
  }, [ch, certId]);
  const gen = useCallback(async () => {
    if (requestLock.current) return;
    requestLock.current = true;
    const currentScope = scope.current;
    setLoading(true); setError(""); setQs(null); setAnswers({}); setSubmitted(false);
    try {
      const c = getChapter(sel);
      if (!c) throw new Error("章节不存在");
      const context = cert ? cert.chapters.map((id) => getChapter(id)?.body ?? "").join("\n\n") : c.body;
      const result = quizResultSchema.parse(await jsonAi({ mode: "quiz", title: cert ? cert.name : `第${c.id}章 ${c.title}`, context: context.slice(0, 24000), count: 5, examiner: Boolean(cert), cert: cert?.id }));
      if (!validQuestions(result.questions)) throw new Error("题目不完整，请重新出题");
      if (scope.current === currentScope) setQs(result.questions);
    } catch (e) { if (scope.current === currentScope) setError(e instanceof Error ? e.message : "出题失败"); }
    finally { requestLock.current = false; setLoading(false); }
  }, [sel, certId]);
  useEffect(() => {
    if (go && autoKey.current !== go) queuedStart.current = go;
    if (!loading && !requestLock.current && queuedStart.current && sel === (ch ?? cert?.chapters[0] ?? 1)) {
      autoKey.current = queuedStart.current; queuedStart.current = undefined; void gen();
    }
  }, [go, ch, sel, gen, certId, loading]);
  const complete = Boolean(qs && Object.keys(answers).length === qs.length);
  const score = qs ? quizScore(qs, answers) : 0;
  const practice = chapterPractice(sel);
  function storeScore(next: Record<number, QuizAnswer>) {
    if (!qs) return;
    const score = quizScore(qs, next);
    update((s) => cert ? ({ ...s, assessmentScores: { ...s.assessmentScores, [cert.id]: { ...s.assessmentScores[cert.id], knowledge: score } } }) : ({ ...s, quizScores: { ...s.quizScores, [sel]: Math.max(s.quizScores[sel] ?? 0, score) } }));
  }
  function pick(i: number, answer: QuizAnswer) {
    if (answers[i] !== undefined || !qs) return;
    const next = { ...answers, [i]: answer }; setAnswers(next);
    if (!cert && Object.keys(next).length === qs.length) { storeScore(next); setSubmitted(true); }
  }
  useEffect(() => registerAssistantPage((command) => {
    if (command.type !== "answerQuiz" && command.type !== "submitQuiz") return "当前是测验页面，请先打开客户陪练。";
    if (loading || !qs) return "题目尚未准备好，请等待出题完成，不会重复生成。";
    if (submitted) return `本次测验已经完成，成绩为${score}分，不重复提交。`;
    if (command.type === "submitQuiz") {
      if (!complete) return `还有${qs.length - Object.keys(answers).length}题未答，暂不能交卷。`;
      storeScore(answers); setSubmitted(true);
      return `已交卷，成绩为${score}分，已保存。`;
    }
    const i = command.question - 1;
    const q = qs[i];
    if (!q || !validateSpokenAnswer(q, command.answer)) return "题号或选项不明确，请说出题号和选项；排序题请给出全部步骤顺序。";
    if (answers[i] !== undefined) return `第${command.question}题已经作答，不重复提交。`;
    pick(i, command.answer);
    return cert ? `已记录第${command.question}题选择，交卷后公布评分。` : `已提交第${command.question}题，${isCorrect(q, command.answer) ? "回答正确" : "回答不正确"}。${q.explanation}`;
  }));
  return <div>
    <PageHeader kicker={cert ? "CERTIFICATION EXAM" : "CHAPTER QUIZ"} title={cert ? `${cert.name} · 知识考核` : "章节测验"}>
      {cert && <Button variant="outline" size="sm" asChild><Link to="/certs" search={{ cert: cert.id }}><Award />返回认证</Link></Button>}
    </PageHeader>
    <div className="mx-auto max-w-3xl space-y-5 p-4 pb-24 md:p-6 md:pb-24">
      {cert && <div className="flex items-center gap-3 border-b pb-4 text-sm"><ShieldCheck className="h-5 w-5 shrink-0 text-primary" /><div><b>冷面考官 · 知识占30%</b><p className="mt-1 text-xs text-muted-foreground">第{cert.chapters.join("、")}章 · 统一交卷后公布分数与解析</p></div></div>}
      <div className="flex flex-wrap items-center gap-3">
        {!cert && <Select value={String(sel)} disabled={loading} onValueChange={(v) => { scope.current += 1; setSel(Number(v)); setQs(null); setAnswers({}); setSubmitted(false); }}><SelectTrigger className="min-w-0 flex-1" aria-label="测验章节"><SelectValue /></SelectTrigger><SelectContent>{chapters.map((c) => <SelectItem key={c.id} value={String(c.id)}>第{c.id}章 {c.title}</SelectItem>)}</SelectContent></Select>}
        <Button onClick={() => void gen()} disabled={loading}>{loading ? <Loader2 className="animate-spin" /> : <Sparkle />}{loading ? "出题中…" : qs ? "重新出题" : "生成5道题"}</Button>
        {qs && <span className="ml-auto font-mono text-sm text-muted-foreground">{Object.keys(answers).length} / {qs.length}</span>}
      </div>
      {error && <p role="alert" className="rounded border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      {loading && <div className="flex min-h-52 items-center justify-center gap-3 text-muted-foreground"><Loader2 className="animate-spin" />正在生成五类题目…</div>}
      {!qs && !loading && !error && <div className="flex min-h-52 flex-col items-center justify-center gap-3 border border-dashed text-muted-foreground"><BookOpen className="h-10 w-10 opacity-40" /><p className="text-sm">单选 · 判断 · 情景 · 找茬 · 排序</p></div>}
      {qs?.map((q, i) => <QuestionCard key={`${qs[0]?.question}-${i}`} question={q} index={i} answer={answers[i]} reveal={!cert || submitted} onAnswer={(answer) => pick(i, answer)} />)}
      {cert && qs && !submitted && <Button className="w-full" disabled={!complete} onClick={() => { storeScore(answers); setSubmitted(true); }}><ShieldCheck />交卷并评分</Button>}
      {submitted && qs && <section className="border-y bg-secondary/50 px-4 py-6 text-center"><div className="font-display text-4xl font-bold text-primary">{score} 分</div><p className="mt-2 text-sm text-muted-foreground">{cert ? "本次成绩已计入该项认证" : "最佳成绩已保存"}</p><div className="mt-5 flex flex-wrap justify-center gap-2"><Button variant="outline" asChild><Link to="/learn/$id" params={{ id: String(sel) }}>回看教材</Link></Button><Button variant="outline" asChild><Link to="/roleplay" search={{ sc: cert?.scenario ?? practice.scenario, cert: cert?.id }}>继续场景考核</Link></Button><Button asChild><Link to="/certs" search={{ cert: cert?.id ?? practice.cert }}>查看认证 <Award /></Link></Button></div></section>}
    </div>
  </div>;
}
