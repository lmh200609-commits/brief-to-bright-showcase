import { supabase } from "@/integrations/supabase/client";

async function headers() {
  const { data } = await supabase.auth.getSession();
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (data.session) h["Authorization"] = `Bearer ${data.session.access_token}`;
  return h;
}

export type ChatMsg = { role: "user" | "assistant"; content: string };

export async function streamAi(
  body: Record<string, unknown>,
  onDelta: (full: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const res = await fetch("/api/ai", {
    method: "POST",
    headers: await headers(),
    body: JSON.stringify(body),
    signal: signal ?? null,
  });
  if (!res.ok || !res.body) {
    const j = await res.json().catch(() => ({}));
    throw new Error(j.error || "AI 暂时不可用");
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let full = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    full += dec.decode(value, { stream: true });
    onDelta(full);
  }
  if (!full.trim()) throw new Error("AI 没有返回内容，请重试");
  return full;
}

export async function jsonAi<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/ai", {
    method: "POST",
    headers: await headers(),
    body: JSON.stringify(body),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || "AI 暂时不可用");
  return j as T;
}
