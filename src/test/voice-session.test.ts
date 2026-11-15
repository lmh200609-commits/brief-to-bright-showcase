import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVoiceSession } from "@/lib/voice/session";
import type { VoiceProvider } from "@/lib/voice/provider";

function setup() {
  let text: (value: string, final: boolean) => void = () => {};
  let end: () => void = () => {};
  let speakEnd: () => void = () => {};
  let fail: (message: string) => void = () => {};
  const provider: VoiceProvider = {
    supported: true,
    listen: vi.fn((onText, onEnd, onError) => { text = onText; end = onEnd; fail = onError ?? (() => {}); }),
    stopListening: vi.fn(),
    speak: vi.fn((_value, onEnd) => { speakEnd = onEnd ?? (() => {}); }),
    stopSpeaking: vi.fn(() => speakEnd()),
  };
  const utterance = vi.fn();
  const session = createVoiceSession(provider, { onState: vi.fn(), onTranscript: vi.fn(), onUtterance: utterance });
  return { provider, session, utterance, text: (value: string, final: boolean) => text(value, final), end: () => end(), speakEnd: () => speakEnd(), fail: (value: string) => fail(value) };
}

describe("continuous voice session", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  it("restarts after silence without submitting the old instruction", () => {
    const t = setup(); t.session.setContinuous(true); vi.advanceTimersByTime(400);
    t.end(); vi.advanceTimersByTime(400);
    expect(t.provider.listen).toHaveBeenCalledTimes(2);
    expect(t.utterance).not.toHaveBeenCalled();
    expect(t.session.getState().continuous).toBe(true); t.session.dispose();
  });
  it("keeps conversation active across a request and re-arms only after speech finishes", () => {
    const t = setup(); t.session.setContinuous(true); vi.advanceTimersByTime(400);
    t.text("给我出第34章的题", true); t.end(); t.end();
    expect(t.utterance).toHaveBeenCalledExactlyOnceWith("给我出第34章的题");
    t.session.beginRequest(); vi.advanceTimersByTime(2000);
    expect(t.provider.listen).toHaveBeenCalledTimes(1);
    t.session.completeRequest("正在出题"); vi.advanceTimersByTime(2000);
    expect(t.provider.listen).toHaveBeenCalledTimes(1);
    t.speakEnd(); vi.advanceTimersByTime(400);
    expect(t.provider.listen).toHaveBeenCalledTimes(2);
    expect(t.session.getState().continuous).toBe(true); t.session.dispose();
  });
  it("does not send interim recognition again", () => {
    const t = setup(); t.session.setContinuous(true); vi.advanceTimersByTime(400);
    t.text("打开测验", false); t.end(); vi.advanceTimersByTime(400);
    expect(t.utterance).not.toHaveBeenCalled();
    expect(t.provider.listen).toHaveBeenCalledTimes(2); t.session.dispose();
  });
  it("stops and clears pending listening only when continuous mode is disabled", () => {
    const t = setup(); t.session.setContinuous(true); vi.advanceTimersByTime(400); t.end();
    t.session.setContinuous(false); vi.advanceTimersByTime(4000);
    expect(t.provider.listen).toHaveBeenCalledTimes(1);
    expect(t.session.getState().continuous).toBe(false); t.session.dispose();
  });
  it("resumes after muted speech without waiting for a canceled speech event", () => {
    const t = setup(); t.session.setContinuous(true); t.session.beginRequest(); t.session.completeRequest("好了");
    t.session.mute(); vi.advanceTimersByTime(400);
    expect(t.provider.listen).toHaveBeenCalledTimes(1);
    expect(t.session.getState().speaking).toBe(false); t.session.dispose();
  });
  it("stops after a microphone access failure rather than looping", () => {
    const t = setup(); t.session.setContinuous(true); vi.advanceTimersByTime(400); t.fail("权限未开启"); vi.advanceTimersByTime(4000);
    expect(t.provider.listen).toHaveBeenCalledTimes(1);
    expect(t.session.getState()).toMatchObject({ continuous: false, listening: false, error: "权限未开启" }); t.session.dispose();
  });
  it("keeps continuous mode selected while the roleplay microphone is in use", () => {
    const t = setup(); t.session.setContinuous(true); vi.advanceTimersByTime(400);
    t.session.setPageMedia(true); vi.advanceTimersByTime(2000);
    expect(t.session.getState()).toMatchObject({ continuous: true, listening: false });
    expect(t.provider.listen).toHaveBeenCalledTimes(1);
    t.session.setPageMedia(false); vi.advanceTimersByTime(400);
    expect(t.provider.listen).toHaveBeenCalledTimes(2); t.session.dispose();
  });
  it("waits for page narration instead of canceling it with an assistant reply", () => {
    const t = setup(); t.session.setContinuous(true); t.session.beginRequest(); t.session.setPageMedia(true);
    t.session.completeRequest("已开启陪练");
    expect(t.provider.speak).not.toHaveBeenCalled();
    t.session.setPageMedia(false); expect(t.provider.speak).toHaveBeenCalledTimes(1);
    t.speakEnd(); vi.advanceTimersByTime(400);
    expect(t.provider.listen).toHaveBeenCalledTimes(1); t.session.dispose();
  });
});