/** Swappable voice layer. Browser implementation now; a Doubao realtime provider plugs in later. */
export interface VoiceProvider {
  readonly supported: boolean;
  listen(onText: (text: string, final: boolean) => void, onEnd: () => void, onError?: (message: string) => void): void;
  stopListening(): void;
  speak(text: string, onEnd?: () => void): void;
  stopSpeaking(): void;
}

type SR = {
  start: () => void; stop: () => void; lang: string; interimResults: boolean; continuous: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void;
  onend: () => void; onerror: (event: { error?: string }) => void;
};

export function createBrowserVoice(lang = "zh-CN"): VoiceProvider {
  const w = (typeof window !== "undefined" ? window : {}) as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  const C = w.SpeechRecognition || w.webkitSpeechRecognition;
  let rec: SR | null = null;
  let speechFinished: (() => void) | undefined;
  return {
    supported: !!C,
    listen(onText, onEnd, onError) {
      if (!C) return onEnd();
      if (rec) return;
      if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
      const active = new C();
      rec = active;
      active.lang = lang;
      active.interimResults = true;
      active.continuous = false;
      let ended = false;
      const finish = (message?: string) => {
        if (ended) return;
        ended = true;
        if (rec === active) rec = null;
        if (message && onError) onError(message); else onEnd();
      };
      active.onresult = (e) => {
        if (ended) return;
        let t = "";
        let fin = false;
        for (let i = 0; i < e.results.length; i++) {
          t += e.results[i]?.[0]?.transcript ?? "";
          fin = e.results[i]?.isFinal ?? false;
        }
        onText(t, fin);
      };
      active.onend = () => finish();
      active.onerror = (event) => {
        if (event.error === "no-speech" || event.error === "aborted") return finish();
        finish(event.error === "not-allowed" || event.error === "service-not-allowed" ? "麦克风权限未开启，请允许使用麦克风后继续。" : event.error === "audio-capture" ? "未找到可用的麦克风，请检查设备后继续。" : "语音收音暂时不可用，请重新开启连续对话。");
      };
      try { active.start(); } catch { finish("语音收音未能启动，请重新开启连续对话。"); }
    },
    stopListening() { rec?.stop(); },
    speak(text, onEnd) {
      if (typeof speechSynthesis === "undefined") { onEnd?.(); return; }
      speechFinished = undefined;
      speechSynthesis.cancel();
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        if (speechFinished === finish) speechFinished = undefined;
        onEnd?.();
      };
      speechFinished = finish;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      u.onend = finish;
      u.onerror = finish;
      try { speechSynthesis.speak(u); } catch { finish(); }
    },
    stopSpeaking() { if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel(); const finish = speechFinished; speechFinished = undefined; finish?.(); },
  };
}
