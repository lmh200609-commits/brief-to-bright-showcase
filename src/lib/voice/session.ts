import type { VoiceProvider } from "./provider";

export type VoiceSessionState = { continuous: boolean; listening: boolean; speaking: boolean; error: string };
type Callbacks = {
  onState: (state: VoiceSessionState) => void;
  onTranscript: (text: string) => void;
  onUtterance: (text: string) => void;
};

/** Conversation lifetime is independent of the assistant window and page lifetime. */
export function createVoiceSession(provider: VoiceProvider, callbacks: Callbacks) {
  let state: VoiceSessionState = { continuous: false, listening: false, speaking: false, error: "" };
  let busy = false;
  let mediaBusy = false;
  let pendingReply: { reply: string | undefined; audible: boolean } | undefined;
  let disposed = false;
  let recognition = 0;
  let speech = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const emit = (patch: Partial<VoiceSessionState>) => {
    state = { ...state, ...patch };
    if (!disposed) callbacks.onState(state);
  };
  const clearTimer = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
  const stopListening = () => {
    recognition += 1;
    provider.stopListening();
    emit({ listening: false });
  };
  const stopSpeaking = () => {
    speech += 1;
    provider.stopSpeaking();
    emit({ speaking: false });
  };
  const resume = () => {
    clearTimer();
    if (disposed || !state.continuous || busy || mediaBusy || state.speaking || state.listening) return;
    timer = setTimeout(() => { timer = undefined; startListening(); }, 350);
  };

  function startListening() {
    if (disposed || !provider.supported || busy || mediaBusy || state.speaking || state.listening) return;
    clearTimer();
    const current = ++recognition;
    let finalText = "";
    emit({ listening: true, error: "" });
    callbacks.onTranscript("");
    provider.listen(
      (text, final) => {
        if (disposed || current !== recognition) return;
        callbacks.onTranscript(text);
        if (final) finalText = text.trim();
      },
      () => {
        if (disposed || current !== recognition) return;
        recognition += 1;
        emit({ listening: false });
        callbacks.onTranscript("");
        if (finalText) {
          busy = true;
          callbacks.onUtterance(finalText);
        } else resume();
      },
      (error) => {
        if (disposed || current !== recognition) return;
        recognition += 1;
        clearTimer();
        callbacks.onTranscript("");
        emit({ listening: false, continuous: false, error });
      },
    );
  }
  function completeRequest(reply?: string, audible = true) {
    busy = false;
    if (disposed) return;
    if (mediaBusy) { pendingReply = { reply, audible }; return; }
    if (reply && audible) {
      stopListening();
      const current = ++speech;
      emit({ speaking: true });
      provider.speak(reply, () => {
        if (disposed || current !== speech) return;
        speech += 1;
        emit({ speaking: false });
        resume();
      });
    } else resume();
  }

  return {
    getState: () => state,
    setPageMedia(active: boolean) {
      mediaBusy = active;
      if (active) { clearTimer(); stopListening(); stopSpeaking(); callbacks.onTranscript(""); }
      else if (pendingReply) {
        const reply = pendingReply; pendingReply = undefined; completeRequest(reply.reply, reply.audible);
      } else resume();
    },
    setContinuous(enabled: boolean) {
      emit({ continuous: enabled && provider.supported, error: "" });
      if (enabled && provider.supported) resume();
      else { clearTimer(); stopListening(); callbacks.onTranscript(""); }
    },
    toggleListening() {
      if (state.listening) {
        emit({ continuous: false });
        clearTimer(); stopListening(); callbacks.onTranscript("");
      } else { stopSpeaking(); startListening(); }
    },
    beginRequest() {
      busy = true;
      pendingReply = undefined;
      clearTimer(); stopListening(); stopSpeaking();
      callbacks.onTranscript("");
    },
    completeRequest,
    mute() { if (pendingReply) pendingReply.audible = false; stopSpeaking(); resume(); },
    dispose() {
      disposed = true;
      clearTimer(); stopListening(); stopSpeaking();
    },
  };
}

export type VoiceSession = ReturnType<typeof createVoiceSession>;