import { supabase } from "@/integrations/supabase/client";
import { useEffect, useRef, useState } from "react";
import { DOUBAO_VOICE_PATH, pcm16 } from "@/lib/voice/doubao-protocol";
import { subscribePageVoice } from "@/lib/voice/media";
import type { VoiceSessionState } from "@/lib/voice/session";

type Options = { context: () => string; onUser: (text: string) => void; onReply: (text: string) => void; onTool: (request: string) => Promise<string> };
type Event = { type: string; delta?: string; text?: string; transcript?: string; audio?: string; message?: string; item_id?: string; items?: { call_id: string; name: string; arguments: string }[] };
export function useDoubaoVoice(options: Options) {
  const callbacks = useRef(options); callbacks.current = options;
  const [state, setState] = useState<VoiceSessionState>({ continuous: false, listening: false, speaking: false, error: "" });
  const [interim, setInterim] = useState("");
  const controller = useRef<{ stop: () => void; say: (text: string) => void; mute: (value: boolean) => void; page: (active: boolean) => void; context: () => void } | null>(null);
  const serial = useRef(0);
  const muted = useRef(false);
  const pageMedia = useRef(false);
  function stop() { serial.current += 1; controller.current?.stop(); controller.current = null; setInterim(""); setState((s) => ({ ...s, continuous: false, listening: false, speaking: false })); }
  async function start() {
    if (controller.current) return;
    const current = ++serial.current;
    setState({ continuous: true, listening: false, speaking: false, error: "" });
    let stream: MediaStream | undefined;
    let audio: AudioContext | undefined;
    let socket: WebSocket | undefined;
    const sources = new Set<AudioBufferSourceNode>();
    let closed = false, ready = false, nextAudio = 0, reply = "", userText = "", turnPending = false;
    const seenCalls = new Set<string>();
    const seenUsers = new Set<string>();
    let queuedSay: string | undefined;
    const send = (message: object) => { if (!closed && socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message)); };
    const clearPlayback = () => { for (const source of sources) { try { source.stop(); } catch {} } sources.clear(); nextAudio = 0; };
    const release = () => {
      if (closed) return; closed = true;
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "session.close" }));
      socket?.close(); stream?.getTracks().forEach((track) => track.stop()); clearPlayback(); void audio?.close();
    };
    const fail = (message: string) => { release(); if (current !== serial.current) return; controller.current = null; setInterim(""); setState({ continuous: false, listening: false, speaking: false, error: message }); };
    const micState = () => { if (!ready) return; send({ type: pageMedia.current ? "input_audio_mute.commit" : "input_audio_unmute.commit" }); setState((s) => ({ ...s, listening: !pageMedia.current })); };
    const say = (text: string) => { if (pageMedia.current) { queuedSay = text; return; } if (ready) send({ type: "say", text }); };
    controller.current = { stop: release, say, mute(value) { muted.current = value; if (value) { clearPlayback(); setState((s) => ({ ...s, speaking: false })); } }, page(active) { pageMedia.current = active; if (active) { clearPlayback(); send({ type: "response.cancel" }); } micState(); if (!active && queuedSay) { const text = queuedSay; queuedSay = undefined; say(text); } }, context() { if (ready) send({ type: "context", context: callbacks.current.context().slice(0, 18000) }); } };
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (current !== serial.current || closed) { stream.getTracks().forEach((track) => track.stop()); return; }
      stream.getAudioTracks().forEach((track) => { track.onended = () => { if (!closed) fail("麦克风已断开，请检查设备后重新开启。"); }; });
      audio = new AudioContext({ sampleRate: 16000 });
      await audio.resume();
      await audio.audioWorklet.addModule("/doubao-capture.js");
      if (current !== serial.current || closed) { release(); return; }
      const capture = new AudioWorkletNode(audio, "doubao-capture");
      const source = audio.createMediaStreamSource(stream);
      const silence = audio.createGain(); silence.gain.value = 0;
      source.connect(capture); capture.connect(silence); silence.connect(audio.destination);
      capture.port.onmessage = (e: MessageEvent<Float32Array>) => {
        if (!ready || pageMedia.current || closed) return;
        const bytes = pcm16(e.data); let binary = ""; bytes.forEach((b) => { binary += String.fromCharCode(b); });
        send({ type: "input_audio_buffer.append", audio: btoa(binary) });
      };
      const token = (await supabase.auth.getSession()).data.session?.access_token ?? "";
      socket = new WebSocket(`${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}${DOUBAO_VOICE_PATH}?token=${encodeURIComponent(token)}`);
      socket.onopen = () => { if (closed) return; send({ type: "start", context: callbacks.current.context().slice(0, 18000) }); };
      socket.onerror = () => fail("豆包实时语音连接失败，请检查网络、服务权限或余额后重新开启。");
      socket.onclose = () => { if (!closed) fail("豆包实时语音连接已结束，请重新开启；当前题目和进度已保留。"); };
      socket.onmessage = (e) => {
        if (closed || current !== serial.current) return;
        let event: Event; try { event = JSON.parse(e.data); } catch { fail("豆包返回的语音消息无法读取。"); return; }
        if (event.type === "app.error") { fail(event.message ?? "豆包语音暂时不可用。"); return; }
        if (event.type === "session.created") { ready = true; micState(); return; }
        if (event.type === "session.closed") { fail("豆包语音会话已结束，请重新开启。"); return; }
        if (event.type.endsWith("input_audio_transcription.started")) { userText = ""; turnPending = true; clearPlayback(); setState((s) => ({ ...s, speaking: false })); }
        if (event.type.endsWith("input_audio_transcription.delta")) { userText = event.text ?? (userText + (event.delta ?? "")); setInterim(userText); }
        if (event.type.endsWith("input_audio_transcription.completed")) {
          const text = event.transcript ?? event.text ?? userText;
          const id = event.item_id;
          if (id && seenUsers.has(id)) return;
          if (id) seenUsers.add(id);
          if (text.trim()) { callbacks.current.onUser(text.trim()); turnPending = false; } setInterim(""); userText = "";
        }
        // Doubao may skip the "completed" transcript event; show the finished sentence once the reply starts.
        if (userText.trim() && (event.type === "response.output_text.delta" || event.type === "response.output_audio.started" || event.type === "response.function_call_arguments.done")) { callbacks.current.onUser(userText.trim()); setInterim(""); userText = ""; turnPending = false; }
        if (event.type === "response.output_text.delta") reply += event.delta ?? event.text ?? "";
        if (event.type === "response.output_text.done") { const text = event.text ?? reply; if (text.trim()) callbacks.current.onReply(text); reply = ""; }
        if (event.type === "response.function_call_arguments.done") {
          for (const item of event.items ?? []) {
            if (item.name !== "platform" || seenCalls.has(item.call_id)) continue;
            seenCalls.add(item.call_id);
            void (async () => {
              let result: string;
              try { const args = JSON.parse(item.arguments); if (typeof args.request !== "string" || args.request.length > 2000) throw new Error(); if (turnPending) { turnPending = false; callbacks.current.onUser(args.request.trim()); } result = await callbacks.current.onTool(args.request); }
              catch { result = "操作未完成，请稍后重试。已有测验、陪练和成绩保持不变。"; }
              if (!closed) { send({ type: "tool.result", call_id: item.call_id, text: result.slice(0, 16000) }); controller.current?.context(); }
            })();
          }
        }
        if (event.type === "response.output_audio.delta" && !muted.current && !pageMedia.current && audio) {
          const encoded = event.delta ?? event.audio;
          if (!encoded) return;
          const binary = atob(encoded); const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
          const data = new DataView(bytes.buffer); const buffer = audio.createBuffer(1, Math.floor(bytes.length / 2), 24000); const channel = buffer.getChannelData(0);
          for (let i = 0; i < channel.length; i++) channel[i] = data.getInt16(i * 2, true) / 32768;
          const playback = audio.createBufferSource(); playback.buffer = buffer; playback.connect(audio.destination); sources.add(playback);
          const at = Math.max(audio.currentTime + 0.015, nextAudio); nextAudio = at + buffer.duration;
          playback.onended = () => { sources.delete(playback); if (!sources.size && !closed) setState((s) => ({ ...s, speaking: false })); };
          playback.start(at); setState((s) => ({ ...s, speaking: true }));
        }
      };
    } catch { fail("无法开启豆包语音，请允许使用麦克风并检查网络后重试。"); }
  }
  useEffect(() => {
    const unsubscribe = subscribePageVoice((active) => { pageMedia.current = active; controller.current?.page(active); });
    const end = () => { serial.current += 1; controller.current?.stop(); controller.current = null; };
    window.addEventListener("pagehide", end);
    return () => { unsubscribe(); window.removeEventListener("pagehide", end); end(); };
  }, []);
  const context = options.context();
  useEffect(() => { controller.current?.context(); }, [context]);
  return { state, interim, start, stop, say: (text: string) => controller.current?.say(text), mute: (value: boolean) => { muted.current = value; controller.current?.mute(value); } };
}