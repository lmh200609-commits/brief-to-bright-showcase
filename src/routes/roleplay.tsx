import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send, Volume2, VolumeX, Play, Flag, RotateCcw, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/AppShell";
import { streamAi, jsonAi, type ChatMsg } from "@/lib/ai-client";
import { useAppState } from "@/lib/store";
import { SCENARIOS, PERSONAS, getCert, certIdSchema, type CertId } from "@/lib/training";
import { publishRoleplaySession } from "@/lib/roleplay-session";
import { createBrowserVoice, type VoiceProvider } from "@/lib/voice/provider";
import { createPageVoice } from "@/lib/voice/media";
import { runPendingTask } from "@/lib/pending-task";
import { registerAssistantPage } from "@/lib/assistant-page";

export const Route = createFileRoute("/roleplay")({
  validateSearch: z.object({ sc: z.string().optional(), pe: z.string().optional(), go: z.number().optional(), cert: certIdSchema.optional() }),
  head: () => ({
    meta: [
      { title: "客户语音陪练 · 外贸学院" },
      { name: "description", content: "AI 扮演外国买家，用英文开口练询盘回复、价格异议、催款、展会和 Cold Call，结束后打分点评。" },
      { property: "og:title", content: "客户语音陪练 · 外贸学院" },
      { property: "og:description", content: "和 AI 外国买家用英文开口练话术。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RoleplayPage,
});

type Eval = {
  overall: number;
  scores: Record<string, number>;
  strengths: string[];
  improvements: string[];
  better_lines: { original: string; better: string }[];
};

function RoleplayPage() {
  const { cert } = Route.useSearch();
  return <RoleplaySession key={cert ?? "practice"} certId={cert} />;
}
function RoleplaySession({ certId }: { certId: CertId | undefined }) {
  const cert = getCert(certId);
  const { state, update } = useAppState();
  const [sc, setSc] = useState<typeof SCENARIOS[number]>(SCENARIOS.find((s) => s.id === cert?.scenario) ?? SCENARIOS[1]);
  const [pe, setPe] = useState<typeof PERSONAS[number]>(PERSONAS[1]);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [started, setStarted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const [tts, setTts] = useState(true);
  const [err, setErr] = useState("");
  const [evalRes, setEvalRes] = useState<Eval | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [srOk, setSrOk] = useState(true);
  const voice = useRef<VoiceProvider | null>(null);
  const sendLatest = useRef<(text: string) => void>(() => {});
  const search = Route.useSearch();
  const pendingStart = useRef<number | undefined>(undefined);
  const consumedStart = useRef<number | undefined>(undefined);
  const generation = useRef(0);
  const activeRequest = useRef<AbortController | null>(null);
  useEffect(() => () => { generation.current += 1; activeRequest.current?.abort(); voice.current?.stopListening(); voice.current?.stopSpeaking(); }, []);
  useEffect(() => {
    publishRoleplaySession({ scenario: sc.id, persona: pe.id, cert: certId, phase: evalRes ? "finished" : evaluating ? "evaluating" : started ? "talking" : "idle", busy, messages: msgs });
  }, [sc, pe, certId, evalRes, evaluating, started, busy, msgs]);
  useEffect(() => () => publishRoleplaySession(null), []);
  useEffect(() => {
    const a = SCENARIOS.find((x) => x.id === search.sc);
    const b = PERSONAS.find((x) => x.id === search.pe);
    if (a && !cert) setSc(a);
    if (b) setPe(b);
    if (search.go && search.go !== consumedStart.current) pendingStart.current = search.go;
  }, [search.sc, search.pe, search.go]);
  useEffect(() => {
    const expectedScenario = cert?.scenario ?? SCENARIOS.find((s) => s.id === search.sc)?.id ?? sc.id;
    const expectedPersona = PERSONAS.find((p) => p.id === search.pe)?.id ?? pe.id;
    if (pendingStart.current && sc.id === expectedScenario && pe.id === expectedPersona) {
      consumedStart.current = pendingStart.current;
      pendingStart.current = undefined;
      generation.current += 1; activeRequest.current?.abort();
      start();
    }
  });
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs, evalRes]);
  useEffect(() => {
    voice.current = createPageVoice(createBrowserVoice("en-US"));
    setSrOk(voice.current.supported);
    return () => { voice.current?.stopListening(); voice.current?.stopSpeaking(); };
  }, []);

  function speak(text: string) {
    if (tts) voice.current?.speak(text);
  }

  async function turn(history: ChatMsg[]) {
    const current = generation.current;
    const controller = new AbortController(); activeRequest.current = controller;
    setBusy(true);
    setErr("");
    setMsgs([...history, { role: "assistant", content: "" }]);
    try {
      const full = await streamAi(
        { mode: "roleplay", messages: history, scenario: sc.en, persona: pe.en, profile: state.profile ?? undefined, examiner: Boolean(cert), cert: cert?.id },
        (t) => { if (generation.current === current) setMsgs([...history, { role: "assistant", content: t }]); },
        controller.signal,
      );
      if (generation.current === current) speak(full);
    } catch (e) {
      if (generation.current === current && !controller.signal.aborted) { setErr((e as Error).message); setMsgs(history); }
    } finally {
      if (generation.current === current) setBusy(false);
    }
  }

  function start() {
    voice.current?.stopListening(); voice.current?.stopSpeaking(); setListening(false);
    setStarted(true);
    setEvalRes(null);
    setMsgs([]);
    turn([]);
  }

  function send(text: string) {
    if (!text.trim() || busy || evaluating || evalRes) return;
    setInput("");
    turn([...msgs, { role: "user", content: text.trim() }]);
  }
  sendLatest.current = send;

  function toggleMic() {
    if (listening) {
      voice.current?.stopListening(); setListening(false);
      return;
    }
    if (!voice.current?.supported) return;
    let finalText = "";
    setListening(true);
    voice.current.listen((text, final) => { if (final) finalText = text; setInput(text); }, () => {
      setListening(false);
      if (finalText.trim()) sendLatest.current(finalText);
    }, (message) => { setListening(false); setErr(message); });
  }

  async function finish() {
    if (busy || evaluating) return "买家回复或点评仍在进行中，请稍等，不重复请求。";
    if (evalRes) return `已有点评，成绩为${evalRes.overall}分，不重复评分。`;
    if (!started || msgs.filter((m) => m.role === "user").length < 2) return "请先完成至少两轮英文回复，再结束点评。";
    voice.current?.stopListening(); voice.current?.stopSpeaking(); setListening(false);
    setEvaluating(true);
    setErr("");
    try {
      const r = await runPendingTask(`roleplay-grade:${certId ?? "practice"}:${sc.id}`, async () => {
        const result = await jsonAi<Eval>({ mode: "evaluate", messages: msgs, scenario: sc.name, examiner: Boolean(cert), cert: cert?.id });
        update((s) => cert ? ({ ...s, assessmentScores: { ...s.assessmentScores, [cert.id]: { ...s.assessmentScores[cert.id], roleplay: result.overall } } }) : ({ ...s, roleplayScores: { ...s.roleplayScores, [sc.id]: Math.max(s.roleplayScores[sc.id] ?? 0, result.overall) } }));
        return result;
      });
      setEvalRes(r);
      return `陪练点评已完成，成绩${r.overall}分。改进建议：${r.improvements.join("；")}`;
    } catch (e) {
      setErr((e as Error).message);
      return "点评暂未完成，请稍后重试，当前对话已保留。";
    } finally {
      setEvaluating(false);
    }
  }

  useEffect(() => registerAssistantPage((command) => {
    if (command.type === "finishRoleplay") return finish();
    if (command.type !== "replyRoleplay") return "当前是客户陪练，请先打开测验。";
    if (!started || evalRes) return "当前没有进行中的陪练，不会重新启动。";
    if (busy || evaluating) return "买家正在回复或评分，请稍等，不重复发送。";
    if (!command.text.trim()) return "请提供要发给买家的英文原话。";
    send(command.text);
    return "你的英文原话已发送给买家，回复将在陪练页面显示并朗读。";
  }));

  const userTurns = msgs.filter((m) => m.role === "user").length;

  return (
    <div>
      <PageHeader kicker={cert ? "CERTIFICATION ROLE-PLAY" : "VOICE ROLE-PLAY"} title={cert ? `${cert.name} · 场景考核` : "外贸客户扮演器"}>
        {cert && <Button variant="outline" size="sm" asChild><Link to="/certs" search={{ cert: cert.id }}>返回认证</Link></Button>}
        <Button variant="outline" size="sm" onClick={() => { setTts(!tts); voice.current?.stopSpeaking(); }}>
          {tts ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />} 朗读{tts ? "开" : "关"}
        </Button>
      </PageHeader>

      {!started ? (
        <div className="mx-auto max-w-4xl space-y-6 p-6 pb-24">
          {cert && <div className="border-b pb-4 text-sm"><b className="text-primary">冷面考官 · 场景占40%</b><p className="mt-2 leading-relaxed text-muted-foreground">{cert.task}</p></div>}
          <section>
            <h2 className="text-sm font-bold">1. 选择场景</h2>
            <div className="mt-2 grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {SCENARIOS.map((s) => (
                <Button variant="outline" disabled={Boolean(cert)} key={s.id} onClick={() => setSc(s)} className={`h-auto min-h-20 justify-start whitespace-normal p-3 text-left text-sm disabled:opacity-100 ${sc.id === s.id ? "border-primary bg-accent" : "bg-card"}`}><div>
                  <div className="font-semibold">{s.name}</div>
                  {state.roleplayScores[s.id] != null && <div className="mt-1 font-mono text-xs text-muted-foreground">最佳 {state.roleplayScores[s.id]}</div>}
                </div></Button>
              ))}
            </div>
          </section>
          <section>
            <h2 className="text-sm font-bold">2. 选择客户性格</h2>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {PERSONAS.map((p) => (
                <Button variant="outline" key={p.id} onClick={() => setPe(p)} className={`h-auto min-h-20 flex-col items-start justify-start whitespace-normal p-3 text-left text-sm ${pe.id === p.id ? "border-primary bg-accent" : "bg-card"}`}>
                  <UserRound className="mb-1 h-4 w-4" />
                  <div className="font-semibold">{p.name}</div>
                </Button>
              ))}
            </div>
          </section>
          <div className="rounded-lg bg-hero p-6 text-navy-foreground">
            <div className="text-xs opacity-70">情景</div>
            <div className="mt-1">{sc.en}.</div>
            <Button className="mt-4" onClick={start}>
              <Play className="h-4 w-4" /> {cert ? "开始场景考核" : "开始陪练"}
            </Button>
            {!srOk && <div className="mt-3 text-xs opacity-70">当前浏览器不支持语音识别，可以打字回复（推荐用 Chrome 体验语音）。</div>}
          </div>
        </div>
      ) : (
        <div className="mx-auto flex max-w-3xl flex-col p-4 pb-24">
          <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>{sc.name} · {cert ? "冷面考官" : pe.name}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" disabled={evaluating} onClick={() => { generation.current += 1; activeRequest.current?.abort(); voice.current?.stopListening(); voice.current?.stopSpeaking(); setListening(false); setBusy(false); setStarted(false); }}>
                <RotateCcw className="h-3.5 w-3.5" /> 换场景
              </Button>
              <Button size="sm" variant="outline" disabled={userTurns < 2 || busy || evaluating || Boolean(evalRes)} onClick={finish}>
                <Flag className="h-3.5 w-3.5" /> {evaluating ? "评估中…" : cert ? "结束并评分" : "结束并点评"}
              </Button>
            </div>
          </div>
          <div className="space-y-3">
            {msgs.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : ""}`}>
                <div className={`max-w-[80%] rounded-lg px-4 py-2.5 text-sm ${m.role === "user" ? "bg-navy text-navy-foreground" : "border bg-card"}`}>
                  <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wider opacity-60">{m.role === "user" ? "You · Sales" : "Buyer"}</div>
                  {m.content || <span className="animate-pulse">…</span>}
                  {m.role === "assistant" && m.content && (
                    <button className="ml-2 align-middle opacity-50 hover:opacity-100" onClick={() => speak(m.content)} aria-label="朗读">
                      <Volume2 className="inline h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
            {err && <div className="rounded border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{err}</div>}
            {evalRes && <><EvalCard r={evalRes} /><div className="flex flex-wrap gap-2 border-t pt-4"><Button asChild><Link to="/certs" search={{ cert: cert?.id }}>查看认证成绩</Link></Button><Button variant="outline" asChild><Link to="/english-coach">改进商务表达</Link></Button><Button variant="outline" asChild><Link to="/quote-check">检查报价与合同</Link></Button></div></>}
            <div ref={end} />
          </div>
          {!evalRes && (
            <div className="sticky bottom-0 mt-4 flex items-end gap-2 border-t bg-background py-3">
              <Button
                size="icon"
                className={`h-12 w-12 shrink-0 rounded-full ${listening ? "animate-pulse bg-destructive hover:bg-destructive" : ""}`}
                onClick={toggleMic}
                disabled={!srOk || busy || evaluating}
                aria-label="按下说话"
              >
                {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </Button>
              <Textarea
                disabled={evaluating}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                placeholder={listening ? "正在听…（英文）" : "点麦克风说英文，或在此输入"}
                className="min-h-[48px] resize-none"
                rows={1}
              />
              <Button aria-label="发送英文回复" size="icon" className="h-12 w-12 shrink-0" onClick={() => send(input)} disabled={busy || evaluating || !input.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function EvalCard({ r }: { r: Eval }) {
  return (
    <div className="rounded-lg border-2 border-primary bg-card p-5 shadow-card">
      <div className="flex items-center gap-4">
        <div className="grid h-20 w-20 place-items-center rounded-full bg-primary font-display text-3xl font-bold text-primary-foreground">{r.overall}</div>
        <div className="grid flex-1 grid-cols-2 gap-2 text-sm">
          {Object.entries(r.scores || {}).map(([k, v]) => (
            <div key={k}>
              <div className="flex justify-between text-xs"><span>{k}</span><span className="font-mono">{v}</span></div>
              <div className="mt-1 h-1.5 rounded bg-muted"><div className="h-full rounded bg-primary" style={{ width: `${v}%` }} /></div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <div className="font-semibold text-success">做得好</div>
          <ul className="mt-1 list-disc space-y-1 pl-4">{r.strengths?.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
        <div>
          <div className="font-semibold text-primary">可改进</div>
          <ul className="mt-1 list-disc space-y-1 pl-4">{r.improvements?.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      </div>
      {r.better_lines?.length > 0 && (
        <div className="mt-4 space-y-2 text-sm">
          <div className="font-semibold">更好的说法</div>
          {r.better_lines.map((b, i) => (
            <div key={i} className="rounded bg-muted p-3">
              <div className="text-muted-foreground line-through">{b.original}</div>
              <div className="mt-1 font-medium">→ {b.better}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
