import type { QuizAnswer } from "./assessment";

export type PageCommand =
  | { type: "answerQuiz"; question: number; answer: QuizAnswer }
  | { type: "submitQuiz" }
  | { type: "replyRoleplay"; text: string }
  | { type: "finishRoleplay" };
type Handler = (command: PageCommand) => Promise<string> | string;
let handler: Handler | null = null;
export function registerAssistantPage(next: Handler) {
  handler = next;
  return () => { if (handler === next) handler = null; };
}
export async function executePageCommand(command: PageCommand) {
  if (!handler) return "请先打开对应练习页面，当前没有可操作的练习。";
  return handler(command);
}

export function validateSpokenAnswer(q: { type: string; options: string[] }, answer: QuizAnswer) {
  if (q.type === "order") return Array.isArray(answer) && answer.length === q.options.length && new Set(answer).size === answer.length && answer.every((n) => Number.isInteger(n) && n >= 0 && n < q.options.length);
  return typeof answer === "number" && Number.isInteger(answer) && answer >= 0 && answer < q.options.length;
}