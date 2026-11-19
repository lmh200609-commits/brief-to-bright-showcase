import { useSyncExternalStore } from "react";
import type { Question } from "./assessment";

export type QuizSession = {
  chapter: number;
  title: string;
  phase: "idle" | "loading" | "ready" | "error";
  questions: Pick<Question, "type" | "question" | "options">[];
  answered: number[];
  error: string;
  certification?: boolean;
  submitted?: boolean;
};
let current: QuizSession | null = null;
const listeners = new Set<() => void>();
export function publishQuizSession(session: QuizSession | null) {
  current = session;
  listeners.forEach((listener) => listener());
}
export function readQuizSession() { return current; }
export function useQuizSession() {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    readQuizSession,
    () => null,
  );
}

export function preserveCurrentQuiz(session: QuizSession | null, chapter: number, request: string) {
  if (!session || session.chapter !== chapter || (session.phase !== "loading" && session.phase !== "ready")) return false;
  const affirmative = request.replace(/(?:不要|不用|别|无需|不需要|不想|不必|不能)\s*(?:重新|再次|再|重来|换|新).{0,8}(?:出题|生成|一套|一组|测验|题目|考一|开始)/g, "");
  return !/(重新|再|再次|重来|换|新).{0,8}(出题|生成|一套|一组|测验|题目|考一|开始)|重新来|重做测验/i.test(affirmative);
}

export function quizSessionContext(session: QuizSession | null) {
  if (!session) return "当前未打开测验。";
  return `当前实际测验：第${session.chapter}章《${session.title}》；认证考试=${Boolean(session.certification)}；已交卷=${Boolean(session.submitted)}；状态=${session.phase}（loading=正在出题，ready=已有题目，error=出题失败，idle=尚未出题）；已完成题号=${session.answered.map((i) => i + 1).join(",") || "无"}；错误=${session.error || "无"}。
题目与选项：${JSON.stringify(session.questions)}
题目已经生成或正在生成时，用户说继续做题、开始第一题或询问出题进度，不得执行startQuiz或再次打开测验；依据上面的真实状态回答，保留现有题目。只有用户明确要求重新生成或更换一套题，才可再次startQuiz。读题时仅读题干与选项。只有用户明确给出题号与选择（未给题号时第一道未答题）才执行answerQuiz；不替用户猜答案。认证题不提供正确答案，交卷使用submitQuiz。`;
}