import { describe, expect, it } from "vitest";
import { isCorrect, quizScore, validQuestions, type Question } from "@/lib/assessment";

const ordering: Question = { type: "order", question: "业务推进", options: ["C", "A", "B"], answer: null, order: [1, 2, 0], explanation: "业务顺序" };
const spot: Question = { type: "spot", question: "找出错误", options: ["USD金额写CNY", "USD金额写USD"], answer: 0, order: null, explanation: "币种须一致" };
describe("new question grading", () => {
  it("marks ordering only when the complete permutation is correct", () => {
    expect(isCorrect(ordering, [1, 2, 0])).toBe(true);
    expect(isCorrect(ordering, [1, 0, 2])).toBe(false);
    expect(isCorrect(ordering, [1, 2])).toBe(false);
    expect(isCorrect(ordering, 1)).toBe(false);
  });
  it("grades spot-error selection", () => {
    expect(isCorrect(spot, 0)).toBe(true);
    expect(isCorrect(spot, 1)).toBe(false);
  });
  it("scores both ordering and single-choice answers", () => expect(quizScore([ordering, spot], { 0: [1, 2, 0], 1: 1 })).toBe(50));
  it("requires five distinct question types and valid permutations", () => {
    const questions: Question[] = ["single", "judge", "scenario"].map((type) => ({ ...spot, type: type as "single" | "judge" | "scenario" }));
    questions.push(spot, ordering);
    expect(validQuestions(questions)).toBe(true);
    expect(validQuestions([...questions.slice(0, 4), { ...ordering, order: [1, 1, 0] }])).toBe(false);
    expect(validQuestions(questions.slice(0, 4))).toBe(false);
  });
});