import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { Award, Lock, BookOpen, Mic, FileCheck2, Loader2, ShieldCheck, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/AppShell";
import { CERTS, useAppState, certScores } from "@/lib/store";
import { getCert, certIdSchema, artifactResultSchema, type CertId } from "@/lib/training";
import { jsonAi } from "@/lib/ai-client";
import { getChapter } from "@/lib/textbook";
import { runPendingTask, usePendingTask } from "@/lib/pending-task";

export const Route = createFileRoute("/certs")({
  validateSearch: z.object({ cert: certIdSchema.optional() }),
  head: () => ({ meta: [
    { title: "六项外贸能力认证 · 外贸学院" },
    { name: "description", content: "产品与客户、背调提问、价值表达、谈判、跟进判断、成交交付六项认证，知识30%、场景40%、产出物30%。" },
    { property: "og:title", content: "六项外贸能力认证 · 外贸学院" },
    { property: "og:description", content: "冷面考官评估知识、场景对话与实务产出物。" },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: CertsPage,
});
function CertsPage() {
  const { cert: selected } = Route.useSearch();
  const { state } = useAppState();
  const active = getCert(selected) ?? CERTS[0];
  if (!active) return null;
  const passed = CERTS.filter((c) => c.check(state)).length;
  return <div>
    <PageHeader kicker="CAPABILITY CERTIFICATION" title="能力认证"><span className="text-sm text-muted-foreground">已通过 {passed} / 6</span></PageHeader>
    <div className="space-y-7 p-4 pb-24 md:p-8 md:pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"><div className="flex flex-wrap gap-5 text-sm"><span>知识 <b className="text-primary">30%</b></span><span>场景 <b className="text-primary">40%</b></span><span>产出物 <b className="text-primary">30%</b></span></div><p className="text-xs text-muted-foreground">演示认证达标线：完成三项且综合 ≥ 80 分</p></div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        {CERTS.map((c, i) => {
          const s = certScores(state, c.id); const ok = c.check(state); const chosen = active.id === c.id;
          return <Button asChild key={c.id} variant="outline" className={`h-auto min-h-32 justify-start whitespace-normal p-3 text-left sm:min-h-36 sm:p-4 ${chosen ? "border-primary bg-accent/40" : "bg-card"}`}><Link to="/certs" search={{ cert: c.id }} hash="cert-assessment"><div className="w-full"><div className="flex items-center justify-between"><span className="font-mono text-xs text-muted-foreground">CERT {String(i + 1).padStart(2, "0")}</span>{ok ? <Award className="text-success" /> : <Lock className="text-muted-foreground" />}</div><h2 className="mt-3 text-sm font-bold sm:text-lg">{c.name}</h2><div className="mt-2 flex justify-between text-xs text-muted-foreground"><span>{ok ? "已认证" : s.complete ? "待提升" : "未完成"}</span><span className="font-mono">{s.total} / 100</span></div><Progress value={s.total} className="mt-3 h-1" /></div></Link></Button>;
        })}
      </div>
      <CertificationDetail key={active.id} id={active.id} />
    </div>
  </div>;
}
function CertificationDetail({ id }: { id: CertId }) {
  const cert = getCert(id);
  const { state, update } = useAppState();
  const busy = usePendingTask(`artifact:${id}`); const [error, setError] = useState("");
  if (!cert) return null;
  const text = state.artifactDrafts[id] ?? state.artifacts[id]?.text ?? "";
  const submission = state.artifacts[id];
  const scores = certScores(state, id);
  const stale = Boolean(submission && text.trim() !== submission.text);
  const toolPath = cert.tool === "quote" ? "/quote-check" : cert.tool === "documents" ? "/document-check" : "/english-coach";
  async function grade() {
    if (busy || !cert) return;
    setError("");
    try {
      await runPendingTask(`artifact:${id}`, async () => {
        const result = artifactResultSchema.parse(await jsonAi({ mode: "artifact", cert: id, submission: text.trim(), context: cert.chapters.map((ch) => getChapter(ch)?.body ?? "").join("\n\n").slice(0, 24000), examiner: true, profile: state.profile ?? undefined }));
        update((s) => ({ ...s, artifacts: { ...s.artifacts, [id]: { text: text.trim(), result, submittedAt: new Date().toISOString() } }, artifactDrafts: { ...s.artifactDrafts, [id]: s.artifactDrafts[id] ?? text.trim() } }));
      });
    } catch (e) { setError(e instanceof Error ? e.message : "评分失败，请重试"); }
  }
  return <section id="cert-assessment" className="scroll-mt-4 border-t pt-6">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-xl font-bold">{cert.name}</h2><p className="mt-1 text-xs text-muted-foreground">冷面考官 · 最新一次认证考核成绩</p></div><div className="text-right"><span className="font-display text-3xl font-bold text-primary">{scores.total}</span><span className="ml-1 text-xs text-muted-foreground">综合分</span></div></div>
    <div className="grid gap-3 md:grid-cols-3">
      <div className="border-l-2 border-primary pl-4"><div className="flex items-center gap-2 text-sm font-semibold"><BookOpen className="h-4 w-4" />知识考核 · 30%</div><p className="mt-2 font-mono text-lg">{state.assessmentScores[id]?.knowledge ?? "—"}<span className="ml-1 text-xs text-muted-foreground">/ 100</span></p><Button variant="link" className="px-0" asChild><Link to="/quiz" search={{ cert: id }}>进入知识考核 <ArrowRight /></Link></Button></div>
      <div className="border-l-2 border-success pl-4"><div className="flex items-center gap-2 text-sm font-semibold"><Mic className="h-4 w-4" />场景考核 · 40%</div><p className="mt-2 font-mono text-lg">{state.assessmentScores[id]?.roleplay ?? "—"}<span className="ml-1 text-xs text-muted-foreground">/ 100</span></p><Button variant="link" className="px-0" asChild><Link to="/roleplay" search={{ cert: id, sc: cert.scenario, pe: "careful" }}>进入场景考核 <ArrowRight /></Link></Button></div>
      <div className="border-l-2 border-navy pl-4"><div className="flex items-center gap-2 text-sm font-semibold"><FileCheck2 className="h-4 w-4" />产出物 · 30%</div><p className="mt-2 font-mono text-lg">{submission?.result.score ?? "—"}<span className="ml-1 text-xs text-muted-foreground">/ 100</span></p><Button variant="link" className="px-0" asChild><Link to={toolPath}>实务工具 <ArrowRight /></Link></Button></div>
    </div>
    <div className="mt-7 grid gap-7 xl:grid-cols-2">
      <div className="min-w-0 space-y-3"><h3 className="text-lg font-bold">提交产出物</h3><p className="text-sm leading-relaxed text-muted-foreground">{cert.task}</p><Textarea aria-label="认证产出物" value={text} onChange={(e) => update((s) => ({ ...s, artifactDrafts: { ...s.artifactDrafts, [id]: e.target.value } }))} disabled={busy} maxLength={24000} className="min-h-72 text-sm" placeholder="产出物正文" /><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-xs text-muted-foreground">{text.length} / 24000</span><Button onClick={grade} disabled={busy || !text.trim()}>{busy ? <Loader2 className="animate-spin" /> : <ShieldCheck />}{busy ? "考官评分中…" : "提交并评分"}</Button></div>{error && <p role="alert" className="rounded border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}<p className="text-xs text-muted-foreground">准确性40% · 完整性30% · 商务得体性20% · 语言10%</p></div>
      <div className="min-w-0 space-y-4" aria-live="polite"><h3 className="text-lg font-bold">考官评语</h3>{!submission ? <div className="flex min-h-48 items-center justify-center border border-dashed text-sm text-muted-foreground">暂无产出物评分</div> : <>{stale && <p className="rounded border border-warning bg-warning/10 p-3 text-xs">草稿已修改；当前认证仍采用上次已提交版本。</p>}<div className="flex items-center gap-4 border-b pb-4"><div className="font-display text-3xl font-bold text-primary">{submission.result.score}</div><p className="text-sm leading-relaxed">{submission.result.verdict}</p></div><div className="space-y-3">{submission.result.criteria.map((c, i) => <div key={i} className="border-b pb-3 text-sm"><div className="flex justify-between font-semibold"><span>{c.name}</span><span className="font-mono">{c.score}</span></div><p className="mt-1 break-words text-xs text-muted-foreground">{c.evidence}</p></div>)}</div><div className="grid gap-3 sm:grid-cols-2"><div><h4 className="text-sm font-semibold text-success">优势</h4><ul className="mt-2 list-disc space-y-1 pl-4 text-xs">{submission.result.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul></div><div><h4 className="text-sm font-semibold text-primary">需改进</h4><ul className="mt-2 list-disc space-y-1 pl-4 text-xs">{submission.result.improvements.map((s, i) => <li key={i}>{s}</li>)}</ul></div></div><div className="border-t pt-3"><h4 className="text-sm font-semibold">关键复核问题</h4><ol className="mt-2 list-decimal space-y-1 pl-4 text-sm">{submission.result.questions.map((q, i) => <li key={i}>{q}</li>)}</ol></div><p className="text-xs text-muted-foreground">提交于 {new Date(submission.submittedAt).toLocaleString("zh-CN")}</p></>}</div>
    </div>
    <div className="mt-6 flex flex-wrap gap-2 border-t pt-4">{cert.chapters.map((ch) => <Button variant="outline" size="sm" key={ch} asChild><Link to="/learn/$id" params={{ id: String(ch) }}>第{ch}章</Link></Button>)}<Button variant="outline" size="sm" asChild><Link to="/toolkit">模板与检查表</Link></Button></div>
    <p className="mt-4 text-xs text-muted-foreground">学习认证仅用于本演示平台，不属于职业资质；合规操作须经专业人员复核。进度保存在当前浏览器。</p>
  </section>;
}
