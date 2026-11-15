import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ClipboardCheck, Copy, ArrowRight, FlaskConical, Loader2, FileCheck2, BookOpen } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/AppShell";
import { jsonAi } from "@/lib/ai-client";
import { useAppState } from "@/lib/store";
import { getChapter } from "@/lib/textbook";
import { TOOL_CONFIG, TOOL_SAMPLES, toolSource, reviewResultSchema, englishResultSchema, type ToolKind, type ToolDraft, type ReviewResult, type EnglishResult } from "@/lib/trade-tools";
import { runPendingTask, usePendingTask } from "@/lib/pending-task";

const STATUS = { pass: "一致", missing: "缺失", mismatch: "不一致", review: "待复核" };
const SEVERITY = { high: "高风险", medium: "待补充", low: "建议" };

export function TradeTool({ kind }: { kind: ToolKind }) {
  const { state, update } = useAppState();
  const config = TOOL_CONFIG[kind];
  const draft: ToolDraft = state.toolDrafts[kind] ?? { fields: config.fields.map(() => ""), scenario: "邮件" };
  const busy = usePendingTask(`trade:${kind}`);
  const [error, setError] = useState("");
  const source = toolSource(draft.fields, kind);
  const stale = Boolean(draft.result && source !== draft.reviewedSource);
  const review = draft.result && "issues" in draft.result ? draft.result : undefined;
  const english = draft.result && "polished" in draft.result ? draft.result : undefined;
  function save(next: ToolDraft) { update((s) => ({ ...s, toolDrafts: { ...s.toolDrafts, [kind]: next } })); }
  async function run() {
    if (busy) return;
    setError("");
    try {
      await runPendingTask(`trade:${kind}`, async () => {
        const result = await jsonAi<unknown>({ mode: config.mode, submission: source, scenario: draft.scenario, profile: state.profile ?? undefined, context: config.chapters.map((id) => getChapter(id)?.body ?? "").join("\n\n").slice(0, 24000) });
        const parsed = kind === "english" ? englishResultSchema.parse(result) : reviewResultSchema.parse(result);
        update((s) => ({ ...s, toolDrafts: { ...s.toolDrafts, [kind]: { ...(s.toolDrafts[kind] ?? draft), result: parsed, reviewedSource: source } } }));
      });
    } catch (e) { setError(e instanceof Error ? e.message : "暂时无法完成，请重试"); }
  }
  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); toast.success("已复制"); } catch { toast.error("无法复制，请选中文字复制"); }
  }
  function toArtifact() {
    const text = english?.polished ?? (review ? `${draft.reviewedSource}\n\n核对报告：${review.summary}\n${review.issues.map((i) => `${i.field}：${i.evidence} → ${i.suggestion}`).join("\n")}\n${review.revised}` : source);
    update((s) => ({ ...s, artifactDrafts: { ...s.artifactDrafts, [config.cert]: text } }));
  }
  return (
    <div>
      <PageHeader kicker={config.kicker} title={config.title} />
      <div className="mx-auto max-w-6xl space-y-6 p-4 pb-24 md:p-8 md:pb-24">
        <div className="flex flex-wrap items-center gap-2 border-b pb-4">
          <BookOpen className="h-4 w-4 text-muted-foreground" />
          {config.chapters.map((id) => <Button key={id} variant="ghost" size="sm" asChild><Link to="/learn/$id" params={{ id: String(id) }}>第{id}章</Link></Button>)}
          <Button variant="ghost" size="sm" asChild><Link to="/toolkit">模板与检查表 <ArrowRight className="h-3 w-3" /></Link></Button>
        </div>
        <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold">{kind === "documents" ? "同一票货的单据" : kind === "english" ? "商务表达" : "待检查内容"}</h2>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => { save({ fields: [...TOOL_SAMPLES[kind]], scenario: draft.scenario }); setError(""); }}><FlaskConical />载入教学示例</Button>
            </div>
            {kind === "english" && <Select value={draft.scenario} onValueChange={(scenario) => save({ ...draft, scenario, result: undefined })} disabled={busy}><SelectTrigger aria-label="商务场景"><SelectValue /></SelectTrigger><SelectContent>{["邮件", "询盘回复", "价格谈判", "付款提醒", "展会接待", "会议沟通"].map((s) => <SelectItem value={s} key={s}>{s}</SelectItem>)}</SelectContent></Select>}
            {config.fields.map((label, i) => (
              <div key={label} className="space-y-2">
                <label htmlFor={`${kind}-${i}`} className="text-sm font-semibold">{label}</label>
                <Textarea id={`${kind}-${i}`} value={draft.fields[i] ?? ""} onChange={(e) => { const fields = [...draft.fields]; fields[i] = e.target.value; save({ ...draft, fields }); }} disabled={busy} maxLength={kind === "documents" ? 5500 : 16000} className={kind === "documents" ? "min-h-36 font-mono text-sm" : "min-h-80 text-sm"} placeholder={label} />
              </div>
            ))}
            {error && <p role="alert" className="rounded border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
            <Button onClick={run} disabled={busy || !draft.fields.slice(0, kind === "documents" ? 3 : 1).every((s) => s.trim())} className="w-full sm:w-auto"><>{busy ? <Loader2 className="animate-spin" /> : <ClipboardCheck />}{busy ? "分析中…" : config.action}</></Button>
            {kind !== "english" && <p className="text-xs leading-relaxed text-muted-foreground">教学辅助结论。合同、税务、报关、HS归类和放货等事项，实际操作须由专业人员复核。</p>}
          </section>
          <section aria-live="polite" className="min-w-0 space-y-5">
            <div className="flex items-center justify-between border-b pb-3"><h2 className="text-lg font-bold">{kind === "english" ? "教练反馈" : "检查结果"}</h2>{review && <span className="font-mono text-xl font-semibold text-primary">{review.score} / 100</span>}</div>
            {busy ? <div className="flex min-h-52 items-center justify-center gap-3 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />正在核对内容与教材依据…</div> : !draft.result ? <div className="flex min-h-52 flex-col items-center justify-center gap-3 border border-dashed text-muted-foreground"><FileCheck2 className="h-10 w-10 opacity-40" /><p className="text-sm">暂无{kind === "english" ? "润色记录" : "检查记录"}</p></div> : <>
              {stale && <p className="rounded border border-warning bg-warning/10 p-3 text-sm">内容已修改，以下是上一次结果；请重新检查。</p>}
              {review && <ReviewOutput result={review} onCopy={copy} />}
              {english && <EnglishOutput result={english} onCopy={copy} />}
              <div className="flex flex-wrap gap-2 border-t pt-4">
                {stale ? <Button disabled><FileCheck2 />作为认证草稿</Button> : <Button asChild><Link to="/certs" search={{ cert: config.cert }} onClick={toArtifact}><FileCheck2 />作为认证草稿</Link></Button>}
                <Button variant="outline" asChild><Link to="/roleplay" search={{ sc: kind === "quote" ? "price" : kind === "documents" ? "payment" : "inquiry" }}>继续客户陪练 <ArrowRight /></Link></Button>
              </div>
            </>}
          </section>
        </div>
      </div>
    </div>
  );
}

function ReviewOutput({ result: r, onCopy }: { result: ReviewResult; onCopy: (text: string) => void }) {
  return <>
    <p className="text-sm leading-relaxed">{r.summary}</p>
    <div className="space-y-3">{r.issues.length === 0 ? <p className="text-sm text-success">未发现明确冲突；待复核项仍需确认。</p> : r.issues.map((i, n) => <div key={n} className="rounded border bg-card p-4"><div className="flex flex-wrap items-center gap-2 text-sm font-semibold"><span className={i.severity === "high" ? "text-destructive" : "text-primary"}>{SEVERITY[i.severity]}</span>{i.field}</div><p className="mt-2 break-words text-xs text-muted-foreground">依据：{i.evidence}</p><p className="mt-2 text-sm">{i.suggestion}</p></div>)}</div>
    <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="bg-muted"><tr><th className="p-2">字段</th><th className="p-2">原文 / 对照</th><th className="p-2">状态</th></tr></thead><tbody>{r.checks.map((c, i) => <tr className="border-b" key={i}><th className="p-2 align-top font-medium">{c.field}</th><td className="max-w-64 break-words p-2"><div>{c.values.join(" / ")}</div><div className="mt-1 text-muted-foreground">{c.note}</div></td><td className={`whitespace-nowrap p-2 align-top ${c.status === "mismatch" ? "text-destructive" : c.status === "pass" ? "text-success" : "text-muted-foreground"}`}>{STATUS[c.status]}</td></tr>)}</tbody></table></div>
    {r.revised && <div className="border-t pt-4"><div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-semibold">{r.checks.length > 10 ? "核对报告" : "修订参考"}</h3><Button aria-label="复制修订参考" title="复制" variant="ghost" size="icon" onClick={() => onCopy(r.revised)}><Copy /></Button></div><p className="whitespace-pre-wrap break-words rounded border bg-muted/40 p-4 text-sm leading-relaxed">{r.revised}</p></div>}
    <ul className="list-disc space-y-1 pl-5 text-sm">{r.nextSteps.map((s, i) => <li key={i}>{s}</li>)}</ul>
  </>;
}
function EnglishOutput({ result: r, onCopy }: { result: EnglishResult; onCopy: (text: string) => void }) {
  return <>
    <div><div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-semibold">{r.subject || "润色稿"}</h3><Button aria-label="复制润色稿" title="复制" variant="ghost" size="icon" onClick={() => onCopy(r.polished)}><Copy /></Button></div><p className="whitespace-pre-wrap break-words rounded border bg-card p-4 text-sm leading-relaxed">{r.polished}</p></div>
    <div className="space-y-3">{r.corrections.map((c, i) => <div key={i} className="border-b pb-3 text-sm"><p className="break-words text-muted-foreground line-through">{c.original}</p><p className="mt-1 break-words font-medium">{c.better}</p><p className="mt-1 text-xs text-primary">{c.reason}</p></div>)}</div>
    {r.alternatives.map((a, i) => <div key={i}><h3 className="text-sm font-semibold">{a.tone}</h3><p className="mt-1 break-words text-sm text-muted-foreground">{a.text}</p></div>)}
    {r.warnings.length > 0 && <ul className="list-disc space-y-1 rounded border border-warning bg-warning/10 p-4 pl-8 text-xs">{r.warnings.map((s, i) => <li key={i}>{s}</li>)}</ul>}
  </>;
}