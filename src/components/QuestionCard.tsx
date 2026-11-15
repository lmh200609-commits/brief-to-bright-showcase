import { useState } from "react";
import { ArrowUp, ArrowDown, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QUESTION_TYPES, isCorrect, type Question, type QuizAnswer } from "@/lib/assessment";

export function QuestionCard({ question: q, index, answer, reveal, onAnswer }: { question: Question; index: number; answer: QuizAnswer | undefined; reveal: boolean; onAnswer: (answer: QuizAnswer) => void }) {
  const [order, setOrder] = useState(q.options.map((_, i) => i));
  const answered = answer !== undefined;
  function move(index: number, direction: number) {
    const target = index + direction;
    if (target < 0 || target >= order.length || answered) return;
    const next = [...order];
    const first = next[index]; const second = next[target];
    if (first === undefined || second === undefined) return;
    next[index] = second; next[target] = first; setOrder(next);
  }
  return <section className="rounded-lg border bg-card p-4 shadow-card sm:p-5">
    <div className="flex items-center gap-2 text-xs"><span className="rounded bg-secondary px-2 py-0.5 font-semibold">{QUESTION_TYPES[q.type]}</span><span className="font-mono text-muted-foreground">Q{index + 1}</span>{answered && <span className="ml-auto text-muted-foreground">{reveal ? isCorrect(q, answer) ? "正确" : "需复习" : "已作答"}</span>}</div>
    <p className="mt-3 break-words font-medium">{q.question}</p>
    <div className="mt-4 space-y-2">
      {q.type === "order" ? <>
        {order.map((option, i) => <div key={option} className="flex min-h-12 items-center gap-2 rounded border px-3 py-2"><span className="w-5 shrink-0 font-mono text-xs text-primary">{i + 1}</span><span className="min-w-0 flex-1 break-words text-sm">{q.options[option]}</span><div className="flex shrink-0"><Button size="icon" variant="ghost" className="h-8 w-8" title="上移" aria-label={`第${index + 1}题第${i + 1}项上移`} disabled={answered || i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button><Button size="icon" variant="ghost" className="h-8 w-8" title="下移" aria-label={`第${index + 1}题第${i + 1}项下移`} disabled={answered || i === order.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button></div></div>)}
        <Button variant="outline" disabled={answered} onClick={() => onAnswer(order)} className="mt-2">{answered ? "顺序已确认" : "确认顺序"}</Button>
      </> : q.options.map((o, j) => <Button variant="outline" key={j} onClick={() => onAnswer(j)} disabled={answered} className={`h-auto min-h-11 w-full justify-start whitespace-normal break-words px-3 py-3 text-left text-sm disabled:opacity-100 ${reveal && answered && j === q.answer ? "border-success bg-success/10" : reveal && answer === j ? "border-destructive bg-destructive/10" : answer === j ? "border-primary bg-accent" : ""}`}>
        {reveal && answered && j === q.answer ? <CheckCircle2 className="text-success" /> : reveal && answer === j ? <XCircle className="text-destructive" /> : <span className="w-4 shrink-0 font-mono text-xs text-muted-foreground">{String.fromCharCode(65 + j)}</span>}{o}
      </Button>)}
    </div>
    {answered && reveal && <div className="mt-4 rounded bg-muted p-3 text-sm leading-relaxed">{q.type === "order" && <p className="mb-2 font-medium">正确顺序：{q.order?.map((i) => q.options[i]).join(" → ")}</p>}<b>解析：</b>{q.explanation}</div>}
  </section>;
}