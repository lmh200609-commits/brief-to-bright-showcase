import { z } from "zod";

// All properties are present on the wire; unused answers are nullable for strict structured output.
export const questionSchema = z.object({
  type: z.enum(["single", "judge", "scenario", "spot", "order"]),
  question: z.string(), options: z.array(z.string()), answer: z.number().nullable(),
  order: z.array(z.number()).nullable(), explanation: z.string(),
}).strict();
export const quizResultSchema = z.object({ questions: z.array(questionSchema) }).strict();
export type Question = z.infer<typeof questionSchema>;
export type QuizAnswer = number | number[];
export const QUESTION_TYPES = { single: "单选", judge: "判断", scenario: "情景", spot: "找茬", order: "排序" };
export function validQuestions(questions: Question[]) {
  return questions.length === 5 && questions.every((q) => {
    if (!q.question.trim() || q.options.length < 2 || q.options.some((o) => !o.trim())) return false;
    if (q.type === "order") return q.order?.length === q.options.length && new Set(q.order).size === q.options.length && q.order.every((n) => Number.isInteger(n) && n >= 0 && n < q.options.length);
    return q.answer !== null && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length;
  }) && new Set(questions.map((q) => q.type)).size === 5;
}
export function isCorrect(q: Question, answer?: QuizAnswer) {
  if (q.type === "order") return Array.isArray(answer) && q.order !== null && answer.length === q.order.length && answer.every((v, i) => v === q.order?.[i]);
  return typeof answer === "number" && answer === q.answer;
}
export function quizScore(qs: Question[], answers: Record<number, QuizAnswer>) {
  return qs.length ? Math.round(qs.filter((q, i) => isCorrect(q, answers[i])).length / qs.length * 100) : 0;
}