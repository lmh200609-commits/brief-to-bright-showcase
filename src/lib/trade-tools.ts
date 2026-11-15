import { z } from "zod";

export type ToolKind = "quote" | "documents" | "english";
export const TOOL_CONFIG = {
  quote: { title: "报价与合同检查员", kicker: "COMMERCIAL REVIEW", mode: "quoteReview", chapters: [22, 23, 41], cert: "nego", action: "检查报价 / 合同", fields: ["报价邮件 / PI / 合同条款"] },
  documents: { title: "单据核对员", kicker: "DOCUMENT CROSS-CHECK", mode: "documentReview", chapters: [34, 35, 36, 37], cert: "full", action: "核对单据", fields: ["商业发票（CI）", "装箱单（PL）", "报关单 / 申报信息", "提单草稿（可选）"] },
  english: { title: "商务英语教练", kicker: "BUSINESS ENGLISH", mode: "englishCoach", chapters: [28, 29, 30], cert: "dev", action: "润色商务英文", fields: ["原文 / 想表达的内容"] },
} as const;
export const reviewResultSchema = z.object({
  score: z.number(), summary: z.string(),
  issues: z.array(z.object({ field: z.string(), severity: z.enum(["high", "medium", "low"]), evidence: z.string(), suggestion: z.string() }).strict()),
  checks: z.array(z.object({ field: z.string(), values: z.array(z.string()), status: z.enum(["pass", "missing", "mismatch", "review"]), note: z.string() }).strict()),
  revised: z.string(), nextSteps: z.array(z.string()),
}).strict();
export const englishResultSchema = z.object({
  polished: z.string(), subject: z.string(),
  corrections: z.array(z.object({ original: z.string(), better: z.string(), reason: z.string() }).strict()),
  alternatives: z.array(z.object({ tone: z.string(), text: z.string() }).strict()),
  warnings: z.array(z.string()),
}).strict();
export type ReviewResult = z.infer<typeof reviewResultSchema>;
export type EnglishResult = z.infer<typeof englishResultSchema>;
export type ToolDraft = { fields: string[]; scenario: string; result?: ReviewResult | EnglishResult | undefined; reviewedSource?: string };

export const TOOL_SAMPLES: Record<ToolKind, string[]> = {
  quote: ["Subject: Quotation for ST-20 stainless steel bottles\nDear Alex,\n1,000 pcs ST-20, 500 ml, USD 5.00/pc. Total USD 5,000. FOB Ningbo, Incoterms 2020. Payment: T/T 30% deposit, 70% before shipment. Packing: 50 pcs/carton.\nWe can offer 10% off for your order. Please confirm today.\nBest regards, Demo Sales\n（教学示例：交期、有效期与折扣交换条件故意缺失。）"],
  documents: [
    "COMMERCIAL INVOICE\nInvoice No: DEMO-001; PO: DEMO-PO-01\nSeller: Demo Export Co.; Buyer: Demo Buyer Ltd.\nProduct: ST-20 stainless steel bottle, 500 ml\nQuantity: 1000 pcs; Unit price: USD 5; Total: USD 5000\nAmount in words: CNY FIVE THOUSAND ONLY\nFOB Ningbo, Incoterms 2020; Origin: China\nPackages: 20 cartons; NW: 300 kg; GW: 330 kg",
    "PACKING LIST\nInvoice: DEMO-001; PO: DEMO-PO-01\nProduct: ST-20 stainless steel bottle, 500 ml\nQuantity: 1000 pcs; Packages: 20 cartons\nNW: 300 kg; GW: 340 kg; CBM: 2.4\nShipping marks: DEMO-PO-01",
    "申报信息（教学示例）\n合同: DEMO-PO-01; 发票: DEMO-001\n品名: ST-20不锈钢水瓶 500ml\n数量: 900 pcs; 总价: USD 5000; 单价: USD 5\n原产国: 中国; 成交方式: FOB Ningbo\n件数: 20 cartons; 净重: 300 kg; 毛重: 330 kg\nHS Code: 待专业人员确认",
    "DRAFT BILL OF LADING\nPO: DEMO-PO-01; Invoice: DEMO-001\nShipper: Demo Export Co.; Consignee: Demo Buyer Ltd.\nST-20 stainless steel bottle, 500 ml; 1000 pcs\n20 cartons; GW: 330 kg; Measurement: 2.4 CBM\nPort of loading: Ningbo; Port of discharge: Hamburg\nShipping marks: DEMO-PO-01; Container/Seal: Pending",
  ],
  english: ["Dear Alex, your price is too low. Our bottle is best quality. If you buy 1000 pieces, we can discuss price after we confirm the specification. Please tell me your target price and payment terms. I wait your reply."],
};

export function toolSource(fields: string[], kind: ToolKind) {
  return fields.map((text, i) => `${TOOL_CONFIG[kind].fields[i] ?? "原文"}：\n${text}`).join("\n\n");
}