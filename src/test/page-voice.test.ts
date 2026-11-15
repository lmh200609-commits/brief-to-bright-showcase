import { describe, expect, it, vi } from "vitest";
import { createPageVoice, subscribePageVoice } from "@/lib/voice/media";
import type { VoiceProvider } from "@/lib/voice/provider";
describe("shared page voice", () => {
  it("an idle page cannot cancel the assistant's speech on unmount", () => {
    const provider: VoiceProvider = { supported: true, listen: vi.fn(), speak: vi.fn(), stopListening: vi.fn(), stopSpeaking: vi.fn() };
    const page = createPageVoice(provider); page.stopSpeaking(); page.stopListening();
    expect(provider.stopSpeaking).not.toHaveBeenCalled(); expect(provider.stopListening).not.toHaveBeenCalled();
  });
  it("releases audio after narration ends", () => {
    let finish: () => void = () => {};
    const states: boolean[] = [];
    const unsubscribe = subscribePageVoice((active) => states.push(active));
    const provider: VoiceProvider = { supported: true, listen: vi.fn(), stopListening: vi.fn(), stopSpeaking: vi.fn(), speak: vi.fn((_text, onEnd) => { finish = onEnd ?? (() => {}); }) };
    const page = createPageVoice(provider); page.speak("Price objection"); finish();
    expect(states).toEqual([false, true, false]); unsubscribe();
  });
});