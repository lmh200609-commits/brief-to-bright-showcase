import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send, Volume2, VolumeX, Play, Flag, RotateCcw, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/AppShell";
import { streamAi, jsonAi, type ChatMsg } from "@/lib/ai-client";
import { useAppState } from "@/lib/store";

export const Route = createFileRoute("/roleplay")({
  validateSearch: z.object({ sc: z.string().optional(), pe: z.string().optional(), go: z.number().optional() }),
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

const SCENARIOS = [
  { id: "inquiry", name: "首次询盘回复", en: "The buyer sent an inquiry on a B2B platform and you are now on a first call to clarify needs" },
  { id: "price", name: "价格异议", en: "The buyer received your quotation and says your price is 15% higher than a competitor" },
  { id: "payment", name: "付款催收", en: "The goods are ready but the buyer has delayed the 70% balance payment for 10 days" },
  { id: "fair", name: "展会接待", en: "The buyer walks up to your booth at a trade fair and is browsing your products" },
  { id: "coldcall", name: "Cold Call", en: "You cold-call the buyer, a purchasing manager who has never heard of your company" },
];
const PERSONAS = [
  { id: "busy", name: "忙碌直接型", en: "busy, impatient, direct German purchasing manager who values data" },
  { id: "bargain", name: "砍价老手", en: "experienced bargainer who always pushes for discounts and longer payment terms" },
  { id: "careful", name: "谨慎多疑型", en: "cautious buyer worried about quality, certifications and supplier reliability" },
];

type Eval = {
  overall: number;
  scores: Record<string, number>;
  strengths: string[];
  improvements: string[];
  better_lines: { original: string; better: string }[];
};

type SR = { start: () => void; stop: () => void; lang: string; interimResults: boolean; continuous: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void; onend: () => void; onerror: () => void };

function RoleplayPage() {
  const { state, update } = useAppState();
  const [sc, setSc] = useState(SCENARIOS[1]!);
  const [pe, setPe] = useState(PERSONAS[1]!);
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
  const rec = useRef<SR | null>(null);
  const search = Route.useSearch();
  const pendingStart = useRef(false);
  useEffect(() => {
    const a = SCENARIOS.find((x) => x.id === search.sc);
    const b = PERSONAS.find((x) => x.id === search.pe);
    if (a) setSc(a);
    if (b) setPe(b);
    if (search.go) pendingStart.current = true;
  }, [search.sc, search.pe, search.go]);
  useEffect(() => {
    if (pendingStart.current) {
      pendingStart.current = false;
      start();
    }
  });
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs, evalRes]);
  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    setSrOk(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  function speak(text: string) {
    if (!tts || typeof speechSynthesis === "undefined") return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.95;
    const v = speechSynthesis.getVoices().find((v) => v.lang.startsWith("en") && /Google|Samantha|Daniel/.test(v.name));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }

  async function turn(history: ChatMsg[]) {
    setBusy(true);
    setErr("");
    setMsgs([...history, { role: "assistant", content: "" }]);
    try {
      const full = await streamAi(
        { mode: "roleplay", messages: history, scenario: sc.en, persona: pe.en, profile: state.profile ?? undefined },
        (t) => setMsgs([...history, { role: "assistant", content: t }]),
      );
      speak(full);
    } catch (e) {
      setErr((e as Error).message);
      setMsgs(history);
    } finally {
      setBusy(false);
    }
  }

  function start() {
    setStarted(true);
    setEvalRes(null);
    setMsgs([]);
    turn([]);
  }

  function send(text: string) {
    if (!text.trim() || busy) return;
    setInput("");
    turn([...msgs, { role: "user", content: text.trim() }]);
  }

  function toggleMic() {
    if (listening) {
      rec.current?.stop();
      return;
    }
    const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const C = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!C) return;
    speechSynthesis?.cancel();
    const r = new C();
    r.lang = "en-US";
    r.interimResults = true;
    r.continuous = false;
    let finalText = "";
    r.onresult = (e) => {
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i]?.[0]?.transcript ?? "";
      finalText = t;
      setInput(t);
    };
    r.onend = () => {
      setListening(false);
      if (finalText.trim()) send(finalText);
    };
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  }

  async function finish() {
    speechSynthesis?.cancel();
    setEvaluating(true);
    setErr("");
    try {
      const r = await jsonAi<Eval>({ mode: "evaluate", messages: msgs, scenario: sc.name });
      setEvalRes(r);
      update((s) => ({ ...s, roleplayScores: { ...s.roleplayScores, [sc.id]: Math.max(s.roleplayScores[sc.id] ?? 0, r.overall) } }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setEvaluating(false);
    }
  }

  const userTurns = msgs.filter((m) => m.role === "user").length;

  return (
    <div>
      <PageHeader kicker="VOICE ROLE-PLAY" title="外贸客户扮演器" desc="AI 扮演外国买家，你用英文开口回应。说一句 → 听一句，结束后获得教练点评。">
        <Button variant="outline" size="sm" onClick={() => { setTts(!tts); speechSynthesis?.cancel(); }}>
          {tts ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />} 朗读{tts ? "开" : "关"}
        </Button>
      </PageHeader>

      {!started ? (
        <div className="mx-auto max-w-4xl space-y-6 p-6">
          <section>
            <h2 className="text-sm font-bold">1. 选择场景</h2>
            <div className="mt-2 grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {SCENARIOS.map((s) => (
                <button key={s.id} onClick={() => setSc(s)} className={`rounded border p-3 text-left text-sm ${sc.id === s.id ? "border-primary bg-accent" : "bg-card hover:border-primary"}`}>
                  <div className="font-semibold">{s.name}</div>
                  {state.roleplayScores[s.id] != null && <div className="mt-1 font-mono text-xs text-muted-foreground">最佳 {state.roleplayScores[s.id]}</div>}
                </button>
              ))}
            </div>
          </section>
          <section>
            <h2 className="text-sm font-bold">2. 选择客户性格</h2>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {PERSONAS.map((p) => (
                <button key={p.id} onClick={() => setPe(p)} className={`rounded border p-3 text-left text-sm ${pe.id === p.id ? "border-primary bg-accent" : "bg-card hover:border-primary"}`}>
                  <UserRound className="mb-1 h-4 w-4" />
                  <div className="font-semibold">{p.name}</div>
                </button>
              ))}
            </div>
          </section>
          <div className="rounded-lg bg-hero p-6 text-navy-foreground">
            <div className="text-xs opacity-70">情景</div>
            <div className="mt-1">{sc.en}.</div>
            <Button className="mt-4" onClick={start}>
              <Play className="h-4 w-4" /> 开始陪练
            </Button>
            {!srOk && <div className="mt-3 text-xs opacity-70">当前浏览器不支持语音识别，可以打字回复（推荐用 Chrome 体验语音）。</div>}
          </div>
        </div>
      ) : (
        <div className="mx-auto flex max-w-3xl flex-col p-4">
          <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>{sc.name} · {pe.name}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => { speechSynthesis?.cancel(); setStarted(false); }}>
                <RotateCcw className="h-3.5 w-3.5" /> 换场景
              </Button>
              <Button size="sm" variant="outline" disabled={userTurns < 2 || busy || evaluating} onClick={finish}>
                <Flag className="h-3.5 w-3.5" /> {evaluating ? "评估中…" : "结束并点评"}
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
            {evalRes && <EvalCard r={evalRes} />}
            <div ref={end} />
          </div>
          {!evalRes && (
            <div className="sticky bottom-0 mt-4 flex items-end gap-2 border-t bg-background py-3">
              <Button
                size="icon"
                className={`h-12 w-12 shrink-0 rounded-full ${listening ? "animate-pulse bg-destructive hover:bg-destructive" : ""}`}
                onClick={toggleMic}
                disabled={!srOk || busy}
                aria-label="按下说话"
              >
                {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </Button>
              <Textarea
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
              <Button size="icon" className="h-12 w-12 shrink-0" onClick={() => send(input)} disabled={busy || !input.trim()}>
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
