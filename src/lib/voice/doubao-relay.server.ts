import { DOUBAO_VOICE_PATH, DOUBAO_VOICE_URL, doubaoSession, validVoiceOrigin } from "./doubao-protocol";
import { z } from "zod";

export interface VoiceSocket {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  onMessage(callback: (data: string) => void): void;
  onClose(callback: () => void): void;
}
const messageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("start"), context: z.string().max(18000) }),
  z.object({ type: z.literal("context"), context: z.string().max(18000) }),
  z.object({ type: z.literal("input_audio_buffer.append"), audio: z.string().max(10000) }),
  z.object({ type: z.enum(["input_audio_mute.commit", "input_audio_unmute.commit", "response.cancel", "session.close"]) }),
  z.object({ type: z.literal("tool.result"), call_id: z.string().max(200), text: z.string().max(16000) }),
  z.object({ type: z.literal("say"), text: z.string().min(1).max(12000) }),
]);
export function bindDoubao(browser: VoiceSocket, upstream: VoiceSocket) {
  let started = false;
  let closed = false;
  const calls = new Set<string>();
  const close = () => { if (closed) return; closed = true; upstream.close(); browser.close(); };
  browser.onClose(close); upstream.onClose(close);
  browser.onMessage((raw) => {
    if (closed) return;
    try {
      const msg = messageSchema.parse(JSON.parse(raw));
      if (msg.type === "start") {
        if (started) return;
        started = true;
        upstream.send(JSON.stringify({ type: "session.create", session: doubaoSession(msg.context), extension: { extra: { enable_proactive_speak: true } } }));
      } else if (!started) return;
      else if (msg.type === "context") upstream.send(JSON.stringify({ type: "session.update", session: doubaoSession(msg.context) }));
      else if (msg.type === "tool.result") {
        if (!calls.delete(msg.call_id)) return;
        upstream.send(JSON.stringify({ type: "conversation.item.create", items: [{ call_id: msg.call_id, role: "tool", content: [{ type: "input_text", text: msg.text }] }] }));
      } else if (msg.type === "say") {
        upstream.send(JSON.stringify({ type: "speech_text_buffer.replacement.append", text: msg.text }));
        upstream.send(JSON.stringify({ type: "speech_text_buffer.replacement.commit" }));
      } else upstream.send(JSON.stringify(msg));
    } catch { browser.send(JSON.stringify({ type: "app.error", message: "语音请求格式无效，请关闭后重新开启。" })); }
  });
  upstream.onMessage((raw) => {
    if (closed) return;
    try {
      const msg = JSON.parse(raw);
      if (msg.type === "error") {
        browser.send(JSON.stringify({ type: "app.error", message: "豆包语音请求失败，请检查语音服务开通状态、余额和密钥权限。" }));
        close(); return;
      }
      if (msg.type === "response.function_call_arguments.done") {
        for (const item of msg.items ?? []) if (typeof item.call_id === "string" && item.name === "platform") calls.add(item.call_id);
      }
      browser.send(raw);
    } catch { close(); }
  });
}
type AcceptedSocket = WebSocket & { accept(): void };
type PairConstructor = new () => { 0: AcceptedSocket; 1: AcceptedSocket };
function workerSocket(socket: WebSocket): VoiceSocket {
  return { send: (data) => socket.send(data), close: () => { try { socket.close(1000); } catch {} }, onMessage: (cb) => socket.addEventListener("message", (e) => { if (typeof e.data === "string") cb(e.data); }), onClose: (cb) => { socket.addEventListener("close", cb); socket.addEventListener("error", cb); } };
}
export async function handleDoubaoRequest(request: Request) {
  if (new URL(request.url).pathname !== DOUBAO_VOICE_PATH) return new Response(null, { status: 404 });
  if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") return Response.json({ error: "需要实时语音连接" }, { status: 426 });
  if (!validVoiceOrigin(request)) return new Response(null, { status: 403 });
  const { verifyToken } = await import("../auth.server");
  if (!(await verifyToken(new URL(request.url).searchParams.get("token")))) return new Response(null, { status: 401 });
  const key = process.env["DOUBAO_VOICE_API_KEY"];
  if (!key) return Response.json({ error: "豆包语音密钥尚未配置" }, { status: 503 });
  const upstream = await fetch(DOUBAO_VOICE_URL, { headers: { Upgrade: "websocket", "X-Api-Key": key } });
  const socket = (upstream as Response & { webSocket?: WebSocket }).webSocket;
  if (!socket) return Response.json({ error: "豆包语音连接失败，请检查服务权限或余额", status: upstream.status }, { status: 502 });
  const Pair = (globalThis as typeof globalThis & { WebSocketPair: PairConstructor }).WebSocketPair;
  const pair = new Pair();
  pair[1].accept(); (socket as AcceptedSocket).accept();
  bindDoubao(workerSocket(pair[1]), workerSocket(socket));
  return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit & { webSocket: WebSocket });
}