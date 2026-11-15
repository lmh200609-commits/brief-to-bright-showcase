import { z } from "zod";

export const SCENARIOS = [
  { id: "inquiry", name: "首次询盘回复", en: "The buyer sent an inquiry on a B2B platform and you are now on a first call to clarify needs" },
  { id: "price", name: "价格异议", en: "The buyer received your quotation and says your price is 15% higher than a competitor" },
  { id: "payment", name: "付款催收", en: "The goods are ready but the buyer has delayed the 70% balance payment for 10 days" },
  { id: "fair", name: "展会接待", en: "The buyer walks up to your booth at a trade fair and is browsing your products" },
  { id: "coldcall", name: "Cold Call", en: "You cold-call the buyer, a purchasing manager who has never heard of your company" },
] as const;
export const PERSONAS = [
  { id: "busy", name: "忙碌直接型", en: "busy, impatient, direct purchasing manager who values data" },
  { id: "bargain", name: "砍价老手", en: "experienced bargainer who always pushes for discounts and longer payment terms" },
  { id: "careful", name: "谨慎多疑型", en: "cautious buyer worried about quality, certifications and supplier reliability" },
] as const;
export const CERT_DEFINITIONS = [
  { id: "flow", name: "流程通关", chapters: [1, 2], scenario: "inquiry", tool: "quote", task: "提交一笔订单从询盘到回款的15步推进计划，包含四条控制线、关键风险、负责人和下一步。" },
  { id: "product", name: "产品素材官", chapters: [4], scenario: "fair", tool: "english", task: "提交产品一页纸：客户痛点、参数与价值、可核验的证据、交期/包装/售后边界，以及英文介绍。" },
  { id: "dev", name: "客户开发手", chapters: [7, 29], scenario: "coldcall", tool: "english", task: "提交一封针对真实客户画像的英文开发信：真实观察、需求假设、价值证据、低压力行动请求及停止跟进条件。" },
  { id: "nego", name: "谈判攻防", chapters: [22, 23], scenario: "price", tool: "quote", task: "提交英文报价邮件或PI及谈判方案：规格/数量/币种/贸易术语、付款交期、有效期、让步交换条件和下一步。" },
  { id: "doc", name: "单证核对员", chapters: [34, 35, 36], scenario: "payment", tool: "documents", task: "提交商业发票、箱单与报关信息的核对报告：逐字段一致性、数量/金额/件重体积计算、差异依据及专业复核项。" },
  { id: "full", name: "一单到底", chapters: [33, 41], scenario: "payment", tool: "quote", task: "提交一单到底的完整履约方案：报价合同、付款、生产验货、装运单证、放货、售后回款，附节点风险及责任人。" },
] as const;
export type CertId = typeof CERT_DEFINITIONS[number]["id"];
export const certIdSchema = z.enum(["flow", "product", "dev", "nego", "doc", "full"]);
export const getCert = (id?: string) => CERT_DEFINITIONS.find((c) => c.id === id);
export const SCORE_WEIGHTS = { knowledge: 0.3, roleplay: 0.4, artifact: 0.3 };
export const clampScore = (n: number) => Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0;
export function weightedScore(knowledge: number, roleplay: number, artifact: number) {
  return Math.round(clampScore(knowledge) * SCORE_WEIGHTS.knowledge + clampScore(roleplay) * SCORE_WEIGHTS.roleplay + clampScore(artifact) * SCORE_WEIGHTS.artifact);
}
export function certificationPassed(scores: { knowledge: number; roleplay: number; artifact: number; complete: boolean }) {
  return scores.complete && weightedScore(scores.knowledge, scores.roleplay, scores.artifact) >= 80;
}
export const artifactResultSchema = z.object({
  score: z.number(), verdict: z.string(),
  criteria: z.array(z.object({ name: z.string(), score: z.number(), evidence: z.string() }).strict()),
  strengths: z.array(z.string()), improvements: z.array(z.string()), questions: z.array(z.string()),
}).strict();
export type ArtifactResult = z.infer<typeof artifactResultSchema>;
export type ArtifactSubmission = { text: string; result: ArtifactResult; submittedAt: string };

export function chapterPractice(id: number) {
  const cert = CERT_DEFINITIONS.find((c) => (c.chapters as readonly number[]).includes(id));
  const tool = id >= 34 && id <= 37 ? "documents" : id >= 28 && id <= 32 ? "english" : "quote";
  const scenario = id >= 21 && id <= 23 ? "price" : id === 24 || id >= 33 ? "payment" : id === 12 || id === 18 || id === 19 ? "fair" : id >= 7 && id <= 11 ? "coldcall" : "inquiry";
  return { cert: cert?.id, tool, scenario };
}