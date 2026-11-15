import { useEffect, useRef, useState } from "react";
import { Send, Square, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Markdown } from "@/components/Markdown";
import { streamAi, type ChatMsg } from "@/lib/ai-client";
import { useAppState } from "@/lib/store";

export function TutorChat({ title, context, starters }: { title?: string; context?: string; starters: string[] }) {
  const { state } = useAppState();
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ctrl = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs]);
  useEffect(() => {
    generation.current += 1;
    ctrl.current?.abort();
    setBusy(false);
    setErr("");
    setMsgs([]);
    return () => { generation.current += 1; ctrl.current?.abort(); };
  }, [title]);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    const current = generation.current;
    setErr("");
    const next: ChatMsg[] = [...msgs, { role: "user", content: text.trim() }];
    setMsgs([...next, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    ctrl.current = new AbortController();
    try {
      await streamAi(
        { mode: "tutor", messages: next, title, context, profile: state.profile ?? undefined },
        (full) => { if (generation.current === current) setMsgs([...next, { role: "assistant", content: full }]); },
        ctrl.current.signal,
      );
    } catch (e) {
      if (generation.current === current && (e as Error).name !== "AbortError") {
        setErr((e as Error).message);
        setMsgs(next);
      }
    } finally {
      if (generation.current === current) setBusy(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {msgs.length === 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Compass className="h-4 w-4 text-primary" /> 导师会先提问了解你，再一步步引导。试试：
            </div>
            {starters.map((s) => (
              <button key={s} onClick={() => send(s)} className="block w-full rounded border bg-card px-3 py-2 text-left text-sm hover:border-primary">
                {s}
              </button>
            ))}
          </div>
        )}
        {msgs.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="ml-auto max-w-[85%] rounded-lg bg-navy px-3 py-2 text-sm text-navy-foreground">
              {m.content}
            </div>
          ) : (
            <div key={i} className="flex gap-2">
              <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded bg-primary text-primary-foreground">
                <Compass className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1 text-sm">
                {m.content ? <Markdown className="prose-chat">{m.content}</Markdown> : <span className="animate-pulse text-muted-foreground">思考中…</span>}
              </div>
            </div>
          ),
        )}
        {err && <div className="rounded border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{err}</div>}
        <div ref={end} />
      </div>
      <form
        className="flex gap-2 border-t bg-card p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
          placeholder="向导师提问，Enter 发送"
          className="min-h-[44px] resize-none"
          rows={1}
        />
        {busy ? (
          <Button type="button" size="icon" variant="outline" onClick={() => ctrl.current?.abort()}>
            <Square className="h-4 w-4" />
          </Button>
        ) : (
          <Button type="submit" size="icon" disabled={!input.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        )}
      </form>
    </div>
  );
}
