import { z } from "zod";
import { quizResultSchema } from "../assessment";
import { artifactResultSchema, certIdSchema } from "../training";
import { englishResultSchema, reviewResultSchema } from "../trade-tools";

export const aiBodySchema = z.object({
  mode: z.enum(["tutor", "roleplay", "evaluate", "quiz", "assistant", "quoteReview", "documentReview", "englishCoach", "artifact"]),
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(16000) })).max(80).optional(),
  context: z.string().max(60000).optional(), title: z.string().max(300).optional(),
  scenario: z.string().max(1000).optional(), persona: z.string().max(1000).optional(),
  profile: z.object({ product: z.string().max(300).optional(), market: z.string().max(300).optional(), english: z.string().max(100).optional(), stage: z.string().max(100).optional() }).optional(),
  count: z.number().int().min(1).max(10).optional(),
  examiner: z.boolean().optional(), cert: certIdSchema.optional(), submission: z.string().max(24000).optional(),
}).strict();
export type AiBody = z.infer<typeof aiBodySchema>;
export const evaluationSchema = z.object({
  overall: z.number(), scores: z.object({ "话术结构": z.number(), "推进逻辑": z.number(), "英文表达": z.number(), "专业度": z.number() }).strict(),
  dimensions: z.object({ accuracy: z.number(), completeness: z.number(), professionalism: z.number(), language: z.number() }).strict(),
  strengths: z.array(z.string()), improvements: z.array(z.string()),
  better_lines: z.array(z.object({ original: z.string(), better: z.string() }).strict()),
}).strict();
const actionSchema = z.object({
  type: z.enum(["navigate", "openChapter", "startRoleplay", "startQuiz", "toggleChecklist", "openCertification", "markChapter", "answerQuiz", "submitQuiz", "replyRoleplay", "finishRoleplay", "setToolDraft", "runTool"]),
  path: z.string().nullable(), id: z.number().nullable(), scenario: z.string().nullable(), persona: z.string().nullable(),
  chapter: z.number().nullable(), group: z.number().nullable(), item: z.number().nullable(), checked: z.boolean().nullable(), cert: z.string().nullable(),
  question: z.number().int().nullable(), answer: z.union([z.number().int(), z.array(z.number().int())]).nullable(),
  text: z.string().max(16000).nullable(), tool: z.enum(["quote", "documents", "english"]).nullable(), field: z.number().int().nullable(),
}).strict();
const assistantSchema = z.object({ reply: z.string(), actions: z.array(actionSchema) }).strict();
export function outputSchema(mode: AiBody["mode"]): z.ZodType<unknown> | undefined {
  switch (mode) {
    case "quiz": return quizResultSchema;
    case "evaluate": return evaluationSchema;
    case "artifact": return artifactResultSchema;
    case "quoteReview": case "documentReview": return reviewResultSchema;
    case "englishCoach": return englishResultSchema;
    case "assistant": return assistantSchema;
    default: return undefined;
  }
}