import { describe, it, expect, vi } from "vitest";
import { assistantPolicy } from "../lib/assistant-policy";
import { executePageCommand, registerAssistantPage, validateSpokenAnswer } from "../lib/assistant-page";

describe("assistant extensions", () => {
  it("prioritizes foreign trade and limits unrelated answers to one short sentence", () => {
    expect(assistantPolicy.primaryTopic).toBe("foreign-trade");
    expect(assistantPolicy.offTopicMaxSentences).toBe(1);
    expect(assistantPolicy.offTopicMaxCharacters).toBe(40);
    expect(assistantPolicy.extendOffTopic).toBe(false);
  });
  it("submits the learner's selected option to the real page handler once", async () => {
    const fn = vi.fn(() => "已提交");
    const release = registerAssistantPage(fn);
    expect(await executePageCommand({ type: "answerQuiz", question: 2, answer: 1 })).toBe("已提交");
    expect(fn).toHaveBeenCalledExactlyOnceWith({ type: "answerQuiz", question: 2, answer: 1 });
    release();
    await executePageCommand({ type: "submitQuiz" });
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it("rejects invalid choices and duplicate ordering steps", () => {
    expect(validateSpokenAnswer({ type: "single", options: ["A", "B"] }, 2)).toBe(false);
    expect(validateSpokenAnswer({ type: "single", options: ["A", "B"] }, 1)).toBe(true);
    expect(validateSpokenAnswer({ type: "order", options: ["A", "B", "C"] }, [2, 0, 1])).toBe(true);
    expect(validateSpokenAnswer({ type: "order", options: ["A", "B", "C"] }, [2, 2, 1])).toBe(false);
  });
  it("forwards the exact English sentence without rewriting", async () => {
    const fn = vi.fn(() => "sent");
    const release = registerAssistantPage(fn);
    await executePageCommand({ type: "replyRoleplay", text: "Our MOQ is 500 units at USD 12 each." });
    expect(fn).toHaveBeenCalledWith({ type: "replyRoleplay", text: "Our MOQ is 500 units at USD 12 each." });
    release();
  });
});