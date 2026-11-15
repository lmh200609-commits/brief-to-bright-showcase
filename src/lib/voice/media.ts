import type { VoiceProvider } from "./provider";

const owners = new Set<object>();
const listeners = new Set<(active: boolean) => void>();
function emit() { listeners.forEach((listener) => listener(owners.size > 0)); }
export function subscribePageVoice(listener: (active: boolean) => void) {
  listeners.add(listener); listener(owners.size > 0);
  return () => { listeners.delete(listener); };
}
function acquire() {
  const owner = {}; owners.add(owner); emit();
  return () => { if (owners.delete(owner)) emit(); };
}

/** Page audio temporarily borrows the microphone/speaker; continuous mode stays selected. */
export function createPageVoice(provider: VoiceProvider): VoiceProvider {
  let release: (() => void) | undefined;
  let token = 0;
  function stop() {
    token += 1;
    if (!release) return;
    provider.stopListening(); provider.stopSpeaking();
    release?.(); release = undefined;
  }
  return {
    supported: provider.supported,
    listen(onText, onEnd, onError) {
      stop(); release = acquire(); const current = ++token;
      provider.listen((text, final) => { if (current === token) onText(text, final); }, () => {
        if (current !== token) return;
        token += 1; release?.(); release = undefined; onEnd();
      }, (error) => {
        if (current !== token) return;
        token += 1; release?.(); release = undefined;
        if (onError) onError(error); else onEnd();
      });
    },
    stopListening: stop,
    speak(text, onEnd) {
      stop(); release = acquire(); const current = ++token;
      provider.speak(text, () => {
        if (current !== token) return;
        token += 1; release?.(); release = undefined; onEnd?.();
      });
    },
    stopSpeaking: stop,
  };
}