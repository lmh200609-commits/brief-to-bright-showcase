import { describe, expect, it } from "vitest";
import { preserveCurrentQuiz, quizSessionContext, type QuizSession } from "@/lib/quiz-session";
const session: QuizSession = { chapter: 34, title: "Commercial Invoice", phase: "ready", questions: [{ type: "single", question: "币种是否一致？", options: ["是", "否"] }], answered: [], error: "" };

describe("voice quiz continuity", () => {
  it("preserves chapter 34 when the learner starts the first question", () => {
    expect(preserveCurrentQuiz(session, 34, "现在我要开始做第一题")).toBe(true);
  });
  it("does not interpret an instruction not to regenerate as a new-set request", () => {
    expect(preserveCurrentQuiz(session, 34, "开始第一题，不要重新出题")).toBe(true);
  });
  it("preserves an in-progress generation when the learner asks where the questions are", () => {
    expect(preserveCurrentQuiz({ ...session, phase: "loading" }, 34, "他没有生成五道题")).toBe(true);
  });
  it("allows an explicitly requested new question set", () => {
    expect(preserveCurrentQuiz(session, 34, "重新生成第34章测验")).toBe(false);
    expect(preserveCurrentQuiz(session, 34, "再出一套题")).toBe(false);
  });
  it("allows another chapter or recovery from a failed generation", () => {
    expect(preserveCurrentQuiz(session, 35, "给我第35章测验")).toBe(false);
    expect(preserveCurrentQuiz({ ...session, phase: "error" }, 34, "开始测验")).toBe(false);
  });
  it("publishes current questions to the assistant without answer keys", () => {
    const context = quizSessionContext(session);
    expect(context).toContain('"question":"币种是否一致？"');
    expect(context).not.toContain('"answer":');
  });
});