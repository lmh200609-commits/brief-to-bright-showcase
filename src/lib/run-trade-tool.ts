import { jsonAi } from "./ai-client";
import { getChapter } from "./textbook";
import { runPendingTask } from "./pending-task";
import { TOOL_CONFIG, toolSource, englishResultSchema, reviewResultSchema, type ToolKind, type ToolDraft } from "./trade-tools";
import type { Profile } from "./store";

export function analyzeTradeTool(kind: ToolKind, draft: ToolDraft, profile: Profile | null) {
  const config = TOOL_CONFIG[kind];
  const source = toolSource(draft.fields, kind);
  if (!draft.fields.slice(0, kind === "documents" ? 3 : 1).every((s) => s.trim())) throw new Error(kind === "documents" ? "请先提供商业发票、装箱单和报关信息，不会自动编造单据。" : "请先提供待分析的材料。");
  return runPendingTask(`trade:${kind}`, async () => {
    const result = await jsonAi<unknown>({ mode: config.mode, submission: source, scenario: draft.scenario, profile: profile ?? undefined, context: config.chapters.map((id) => getChapter(id)?.body ?? "").join("\n\n").slice(0, 24000) });
    return { result: kind === "english" ? englishResultSchema.parse(result) : reviewResultSchema.parse(result), reviewedSource: source };
  });
}