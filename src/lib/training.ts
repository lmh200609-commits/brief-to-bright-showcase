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
  { id: "flow", name: "懂产品与客户", chapters: [3, 4, 14], scenario: "inquiry", tool: "english", task: "提交产品一页纸与 Buyer Guide：客户痛点、规格与价值、可核验的证据、交期/包装/售后边界，以及客户常见问题。" },
  { id: "product", name: "会背调与提问", chapters: [8, 13, 15], scenario: "inquiry", tool: "english", task: "提交10份客户背调报告，分别包含信息来源、公司画像、采购需求、风险线索、分级依据与SPIN提问清单。不可编造来源。" },
  { id: "dev", name: "会表达价值", chapters: [18, 19, 28], scenario: "fair", tool: "english", task: "提交FABE价值表达与英文Presentation脚本：特征、优势、客户收益、可核验的证据，以及会议推进问题。" },
  { id: "nego", name: "会谈判", chapters: [21, 22, 23], scenario: "price", tool: "quote", task: "提交让步交换表与英文价格异议回应，包含报价边界、配置/数量/付款对齐、授权底线、交换条件及下一步。" },
  { id: "doc", name: "会跟进与判断", chapters: [20, 24, 30], scenario: "payment", tool: "english", task: "提交阶段化客户跟进序列，涵盖需求确认、方案评估、决策推进、催款；注明触发条件、价值内容、下一步与停止跟进条件。" },
  { id: "full", name: "会成交与交付", chapters: [33, 34, 35, 36, 37, 41], scenario: "payment", tool: "documents", task: "提交PI、全套单据核对报告与订单复盘：报价合同、付款、生产验货、装运单证、放货、售后回款，附差异依据、节点风险及责任人。" },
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
  dimensions: z.object({ accuracy: z.number(), completeness: z.number(), professionalism: z.number(), language: z.number() }).strict(),
  criteria: z.array(z.object({ name: z.string(), score: z.number(), evidence: z.string() }).strict()),
  strengths: z.array(z.string()), improvements: z.array(z.string()), questions: z.array(z.string()),
}).strict();
export type ArtifactResult = z.infer<typeof artifactResultSchema>;
export type ArtifactSubmission = { text: string; result: ArtifactResult; submittedAt: string };
export const RUBRIC_WEIGHTS = { accuracy: 0.4, completeness: 0.3, professionalism: 0.2, language: 0.1 };
export function rubricScore(d: ArtifactResult["dimensions"]) {
  return Math.round(clampScore(d.accuracy) * 0.4 + clampScore(d.completeness) * 0.3 + clampScore(d.professionalism) * 0.2 + clampScore(d.language) * 0.1);
}

export function chapterPractice(id: number) {
  const cert = CERT_DEFINITIONS.find((c) => (c.chapters as readonly number[]).includes(id));
  const tool = id >= 34 && id <= 37 ? "documents" : id >= 28 && id <= 32 ? "english" : "quote";
  const scenario = id >= 21 && id <= 23 ? "price" : id === 24 || id >= 33 ? "payment" : id === 12 || id === 18 || id === 19 ? "fair" : id >= 7 && id <= 11 ? "coldcall" : "inquiry";
  return { cert: cert?.id, tool, scenario };
}