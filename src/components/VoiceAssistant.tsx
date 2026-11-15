import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Mic, MicOff, Send, Volume2, VolumeX, Minus, AudioLines, Loader2, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useFloatingPanel } from "@/hooks/use-floating-panel";
import { jsonAi, type ChatMsg } from "@/lib/ai-client";
import { useAppState, CERTS, certScores } from "@/lib/store";
import { chapters, checklist } from "@/lib/textbook";
import { navTargetFor, checklistKey, type AssistantAction } from "@/lib/assistant-actions";
import { createBrowserVoice } from "@/lib/voice/provider";
import { createVoiceSession, type VoiceSession, type VoiceSessionState } from "@/lib/voice/session";
import { readQuizSession, useQuizSession, preserveCurrentQuiz, quizSessionContext } from "@/lib/quiz-session";
import { readRoleplaySession, preserveCurrentRoleplay, roleplaySessionContext } from "@/lib/roleplay-session";
import { subscribePageVoice } from "@/lib/voice/media";

const chapterList = chapters.map((c) => `${c.id}.${c.title}`).join("；");
const checklistText = checklist.map((g, gi) => `组${gi + 1}「${g.title}」：` + g.items.map((it, ii) => `${ii + 1})${it.slice(0, 24)}`).join(" ")).join("\n");

export function VoiceAssistant() {
  const { state, update } = useAppState();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const floating = useFloatingPanel(open);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [interim, setInterim] = useState("");
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(false);
  const [voiceState, setVoiceState] = useState<VoiceSessionState>({ continuous: false, listening: false, speaking: false, error: "" });
  const { continuous: handsFree, listening } = voiceState;
  const live = useRef({ open, busy, muted });
  live.current = { open, busy, muted };
  const sendCurrent = useRef<(text: string) => Promise<void>>(async () => {});
  const session = useRef<VoiceSession | null>(null);
  const messages = useRef<ChatMsg[]>([]);
  messages.current = msgs;
  const quiz = useQuizSession();
  const end = useRef<HTMLDivElement>(null);
  const [srOk, setSrOk] = useState(true);
  useEffect(() => {
    const provider = createBrowserVoice();
    setSrOk(provider.supported);
    session.current = createVoiceSession(provider, { onState: setVoiceState, onTranscript: setInterim, onUtterance: (text) => { void sendCurrent.current(text); } });
    const unsubscribe = subscribePageVoice((active) => session.current?.setPageMedia(active));
    return () => { unsubscribe(); session.current?.dispose(); session.current = null; };
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs, interim]);

  const ctx = useMemo(() => {
    const done = Object.values(state.checklist).filter(Boolean).length;
    const certs = CERTS.filter((c) => c.check(state)).map((c) => c.name).join("、") || "无";
    return `当前页面：${path}
进度：已读章节[${state.readChapters.join(",") || "无"}]；测验最高分${JSON.stringify(state.quizScores)}；陪练最高分${JSON.stringify(state.roleplayScores)}；检查表已勾${done}项；已获认证：${certs}
认证三项进度：${JSON.stringify(CERTS.map((c) => ({ name: c.name, ...certScores(state, c.id) })))}；认证采用知识30%、场景40%、产出物30%，三项完成且综合80分为演示达标。
陪练场景：inquiry首次询盘回复, price价格异议, payment付款催收, fair展会接待, coldcall冷电话；客户性格：busy忙碌直接, bargain砍价老手, careful谨慎多疑
章节目录：${chapterList}
检查表：\n${checklistText}`.slice(0, 13000);
  }, [state, path]);

  function run(actions: AssistantAction[], request: string) {
    let navigation: ReturnType<typeof navTargetFor> = null;
    let preserved: "quiz" | "roleplay" | null = null;
    for (const a of actions || []) {
      if (a.type === "toggleChecklist") {
        const k = checklistKey(checklist, a.group, a.item);
        if (k) update((s) => ({ ...s, checklist: { ...s.checklist, [k]: a.checked ?? !s.checklist[k] } }));
      }
      const currentQuiz = readQuizSession();
      if ((a.type === "startQuiz" && preserveCurrentQuiz(currentQuiz, a.chapter, request)) || (a.type === "navigate" && a.path === "/quiz" && currentQuiz && (currentQuiz.phase === "loading" || currentQuiz.phase === "ready"))) {
        preserved = "quiz";
        continue;
      }
      const roleplay = readRoleplaySession();
      if ((a.type === "startRoleplay" && preserveCurrentRoleplay(roleplay, a.scenario, a.persona, request)) || (a.type === "navigate" && a.path === "/roleplay" && roleplay && roleplay.phase !== "idle")) {
        preserved = "roleplay";
        continue;
      }
      const t = navTargetFor(a);
      if (t) navigation = t;
    }
    if (navigation) void navigate(navigation);
    return preserved;
  }

  async function send(text: string) {
    const q = text.trim();
    if (!q || live.current.busy) return;
    live.current.busy = true;
    session.current?.beginRequest();
    setInput("");
    setInterim("");
    const next: ChatMsg[] = [...messages.current.slice(-18), { role: "user", content: q }];
    setMsgs(next);
    setBusy(true);
    try {
      const r = await jsonAi<{ reply: string; actions: AssistantAction[] }>({ mode: "assistant", messages: next, context: `${ctx}\n${quizSessionContext(readQuizSession())}\n${roleplaySessionContext(readRoleplaySession())}`, profile: state.profile ?? undefined });
      const preserved = run(r.actions, q);
      const reply = preserved === "roleplay" ? "当前陪练对话与点评已保留，不重新开始。" : preserved === "quiz" ? readQuizSession()?.phase === "loading" ? "测验还在出题中，当前请求已保留，不会重复生成。" : "当前测验已保留，我们继续做现有题目，不重新出题。" : r.reply;
      setMsgs([...next, { role: "assistant", content: reply }]);
      session.current?.completeRequest(reply, !live.current.muted);
    } catch (e) {
      setMsgs([...next, { role: "assistant", content: `⚠️ ${(e as Error).message}` }]);
      session.current?.completeRequest();
    } finally {
      setBusy(false);
      live.current.busy = false;
    }
  }

  sendCurrent.current = send;

  if (!open)
    return (
      <div ref={floating.ref} style={floating.style} className="fixed bottom-5 left-5 z-40 h-11 w-11">
        <TooltipProvider delayDuration={300}><Tooltip><TooltipTrigger asChild>
      <Button
        size="icon"
        aria-label="打开语音助手"
        aria-pressed={handsFree}
        {...floating.handleProps}
        onClick={() => { if (!floating.consumeDrag()) setOpen(true); }}
        className={`grid h-11 w-11 touch-none select-none place-items-center rounded-full bg-primary text-primary-foreground shadow-lg ring-2 ring-primary/20 ${floating.dragging ? "cursor-grabbing" : "cursor-grab"}`}
      >
        <AudioLines className={`h-5 w-5 ${listening ? "animate-pulse" : ""}`} />
        {handsFree && <span className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full border border-card bg-success" />}
      </Button>
        </TooltipTrigger><TooltipContent side="right">{handsFree ? "连续对话中 · 打开语音助手" : "打开语音助手 · 可拖动"}</TooltipContent></Tooltip></TooltipProvider>
      </div>
    );

  return (
    <TooltipProvider delayDuration={300}>
    <div ref={floating.ref} style={floating.style} role="region" aria-label="语音助手对话" className="fixed bottom-5 left-5 z-40 flex h-[350px] max-h-[calc(100dvh-1.5rem)] w-[300px] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-lg border bg-card shadow-2xl">
      <div className="flex shrink-0 items-center justify-between gap-1 bg-navy px-2 py-1.5 text-navy-foreground">
        <Tooltip><TooltipTrigger asChild>
        <Button variant="ghost" aria-label="移动语音助手" {...floating.handleProps} className={`h-7 min-w-0 flex-1 touch-none select-none justify-start gap-1.5 px-1 text-xs font-semibold hover:bg-navy-foreground/10 hover:text-navy-foreground ${floating.dragging ? "cursor-grabbing" : "cursor-grab"}`}>
          <GripVertical className="opacity-60" />
          <AudioLines className="h-4 w-4" /> 语音助手
        </Button>
        </TooltipTrigger><TooltipContent>拖动标题栏移动</TooltipContent></Tooltip>
        <div className="flex shrink-0 items-center gap-1">
          <Tooltip><TooltipTrigger asChild>
          <Button size="icon" variant="ghost" aria-label={muted ? "开启朗读" : "静音"} onClick={() => { live.current.muted = !muted; setMuted(!muted); if (!muted) session.current?.mute(); }} className="h-7 w-7 hover:bg-navy-foreground/10 hover:text-navy-foreground">
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </Button>
          </TooltipTrigger><TooltipContent>{muted ? "开启朗读" : "静音"}</TooltipContent></Tooltip>
          <Tooltip><TooltipTrigger asChild>
          <Button size="icon" variant="ghost" aria-label="收起语音助手" onClick={() => { live.current.open = false; setOpen(false); }} className="h-7 w-7 hover:bg-navy-foreground/10 hover:text-navy-foreground">
            <Minus className="h-4 w-4" />
          </Button>
          </TooltipTrigger><TooltipContent>收起语音助手</TooltipContent></Tooltip>
        </div>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2.5 text-sm">
        {msgs.length === 0 && (
          <div className="space-y-2 text-muted-foreground">
            {["打开第23章", "打开报价与合同检查", "我要核对单据", "打开商务英语教练", "去会谈判认证"].map((s) => (
              <Button variant="outline" key={s} onClick={() => send(s)} className="h-auto w-full justify-start whitespace-normal px-2 py-1.5 text-left text-xs">
                {s}
              </Button>
            ))}
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={m.role === "user" ? "ml-auto w-fit max-w-[85%] break-words rounded-lg bg-navy px-3 py-1.5 text-navy-foreground" : "w-fit max-w-[90%] break-words rounded-lg bg-muted px-3 py-1.5"}>
            {m.content}
          </div>
        ))}
        {interim && listening && <div className="ml-auto w-fit max-w-[85%] rounded-lg border border-dashed px-3 py-1.5 text-muted-foreground">{interim}</div>}
        {busy && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
        {voiceState.error && <p role="alert" className="text-xs text-destructive">{voiceState.error}</p>}
        <div ref={end} />
      </div>
      <label className="flex shrink-0 items-center gap-2 border-t px-3 py-1.5 text-xs text-muted-foreground">
        <input type="checkbox" aria-label="连续对话" checked={handsFree} disabled={!srOk} onChange={(e) => session.current?.setContinuous(e.target.checked)} />
        连续对话
        <span role="status" className="ml-auto">{busy ? "思考中" : voiceState.speaking ? "回答中" : listening ? "聆听中" : quiz?.phase === "loading" ? "出题中" : handsFree ? "等待说话" : ""}</span>
      </label>
      <form className="flex shrink-0 gap-1.5 border-t p-2" onSubmit={(e) => { e.preventDefault(); void send(input); }}>
        <Button type="button" size="icon" className="shrink-0" variant={listening ? "destructive" : "default"} onClick={() => session.current?.toggleListening()} disabled={!srOk || busy} aria-label={listening ? "停止收音" : "开始说话"}>
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </Button>
        <Input className="min-w-0" value={input} onChange={(e) => setInput(e.target.value)} placeholder={srOk ? "说话或打字…" : "请打字…"} aria-label="对语音助手说" />
        <Button type="submit" size="icon" className="shrink-0" variant="outline" disabled={!input.trim() || busy} aria-label="发送">
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
    </TooltipProvider>
  );
}
