/** Swappable voice layer. Browser implementation now; a Doubao realtime provider plugs in later. */
export interface VoiceProvider {
  readonly supported: boolean;
  listen(onText: (text: string, final: boolean) => void, onEnd: () => void): void;
  stopListening(): void;
  speak(text: string): void;
  stopSpeaking(): void;
}

type SR = {
  start: () => void; stop: () => void; lang: string; interimResults: boolean; continuous: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void;
  onend: () => void; onerror: () => void;
};

export function createBrowserVoice(lang = "zh-CN"): VoiceProvider {
  const w = (typeof window !== "undefined" ? window : {}) as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  const C = w.SpeechRecognition || w.webkitSpeechRecognition;
  let rec: SR | null = null;
  return {
    supported: !!C,
    listen(onText, onEnd) {
      if (!C) return onEnd();
      if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
      rec = new C();
      rec.lang = lang;
      rec.interimResults = true;
      rec.continuous = false;
      rec.onresult = (e) => {
        let t = "";
        let fin = false;
        for (let i = 0; i < e.results.length; i++) {
          t += e.results[i]![0]!.transcript;
          fin = e.results[i]!.isFinal;
        }
        onText(t, fin);
      };
      rec.onend = () => { rec = null; onEnd(); };
      rec.onerror = () => {};
      rec.start();
    },
    stopListening() { rec?.stop(); },
    speak(text) {
      if (typeof speechSynthesis === "undefined") return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      speechSynthesis.speak(u);
    },
    stopSpeaking() { if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel(); },
  };
}
