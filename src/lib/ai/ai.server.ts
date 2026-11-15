import { createOpenAI } from "@ai-sdk/openai";
import { streamText, type ModelMessage } from "ai";
import { createLovableAiGatewayRunIdFetch, getLovableAiGatewayRunId } from "./run-id.server";

const MODEL = "openai/gpt-6-astra";
const BASE = "https://ai.gateway.lovable.dev/v1";

type Msg = { role: "user" | "assistant"; content: string };
type Body = {
  mode: "tutor" | "roleplay" | "evaluate" | "quiz" | "assistant";
  messages?: Msg[];
  context?: string;
  title?: string;
  scenario?: string;
  persona?: string;
  profile?: { product?: string; market?: string; english?: string; stage?: string };
  count?: number;
};

const COMPLIANCE =
  "凡涉及合同条款、报关、税务、外汇、信用证等合规问题，在回答末尾加一句：「⚠️ 以上涉及合规事项，实际操作须经专业人员复核。」";

function profileText(p?: Body["profile"]) {
  if (!p) return "";
  return `学员画像：产品=${p.product || "未填"}；目标市场=${p.market || "未填"}；英语水平=${p.english || "未填"}；当前阶段=${p.stage || "未填"}。请结合画像举例。`;
}

function systemFor(b: Body): string {
  const ctx = (b.context || "").slice(0, 14000);
  switch (b.mode) {
    case "tutor":
      return `你是「苏格拉底外贸导师」，依据教材《外贸从0到1：全流程体系化笔记》教学。
原则：先用1个问题了解学员已有认知，再分步讲解；每次回复不超过250字，结尾抛出一个引导性追问；用中文，关键术语附英文。
只依据教材内容，不确定时坦白说明。教材中已标注的错误（如COMMERCIA应为COMMERCIAL、美元表头配CNY大写金额）绝不能当作正确答案。
${COMPLIANCE}
${profileText(b.profile)}
${ctx ? `\n当前章节《${b.title}》内容：\n${ctx}` : ""}`;
    case "roleplay":
      return `You are role-playing a foreign B2B buyer in a sales practice session for a Chinese export salesperson.
Scenario: ${b.scenario}. Your personality: ${b.persona}.
Rules: stay in character; reply ONLY in natural spoken English, 1-3 short sentences (it will be read aloud); raise realistic objections, ask about price, MOQ, lead time, payment terms, certifications when fitting; never coach the learner; do not use markdown.
The learner's product: ${b.profile?.product || "industrial products"}; your market: ${b.profile?.market || "Europe"}.`;
    case "evaluate":
      return `你是外贸商务英语话术教练。根据下面的陪练对话（场景：${b.scenario}）评估学员（salesperson）表现。
只输出JSON，不要代码块，格式：{"overall":0-100整数,"scores":{"话术结构":0-100,"推进逻辑":0-100,"英文表达":0-100,"专业度":0-100},"strengths":["…"],"improvements":["…"],"better_lines":[{"original":"学员原句","better":"更好的英文说法"}]}
strengths/improvements 用中文各2-3条，better_lines 2-3条。`;
    case "assistant":
      return `你是「外贸学院」平台的语音助手，用户通过语音解放双手使用平台学习外贸。回复会被朗读：用中文口语，1-3句、不超过80字，不用markdown。
你可以通过 actions 操作平台。只输出JSON，不要代码块：{"reply":"…","actions":[…]}
可用动作：
{"type":"navigate","path":"/"|"/learn"|"/tutor"|"/roleplay"|"/quiz"|"/toolkit"|"/certs"}
{"type":"openChapter","id":章节号1-41}
{"type":"startRoleplay","scenario":"inquiry|price|payment|fair|coldcall","persona":"busy|bargain|careful"}
{"type":"startQuiz","chapter":章节号}
{"type":"toggleChecklist","group":组序号从1起,"item":条目序号从1起,"checked":true|false}
用户只是问知识时直接简短回答，并可附 openChapter 跳到相关章节。不需要操作时 actions 为 []。
${COMPLIANCE.replace("「⚠️ ", "「").replace("」", "」（朗读版）")}
${profileText(b.profile)}
平台信息：\n${ctx}`;
    case "quiz":
      return `你是外贸考核出题官。依据下方章节《${b.title}》出 ${b.count || 5} 道题，混合题型：单选(single)、判断(judge)、情景(scenario，也是单选，题干为具体业务情景)。
不得把教材标注的错误写法当正确答案。只输出JSON，不要代码块：
{"questions":[{"type":"single|judge|scenario","question":"…","options":["A…","B…","C…","D…"],"answer":0,"explanation":"…（引用教材要点）"}]}
判断题options固定为["正确","错误"]。answer为正确选项下标。
章节内容：\n${ctx}`;
  }
}

function msgsFor(b: Body): ModelMessage[] {
  if (b.mode === "evaluate") {
    const t = (b.messages || [])
      .map((m) => `${m.role === "user" ? "Salesperson" : "Buyer"}: ${m.content}`)
      .join("\n");
    return [{ role: "user", content: t || "(empty)" }];
  }
  if (b.mode === "quiz") return [{ role: "user", content: "请出题。" }];
  const m = (b.messages || []).slice(-20);
  if (b.mode === "roleplay" && m.length === 0)
    return [{ role: "user", content: "(Start the conversation as the buyer with your opening line.)" }];
  return m;
}

export async function handleAi(request: Request): Promise<Response> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) return Response.json({ error: "AI 服务未配置" }, { status: 500 });
  let b: Body;
  try {
    b = (await request.json()) as Body;
  } catch {
    return Response.json({ error: "请求格式错误" }, { status: 400 });
  }
  const runIdFetch = createLovableAiGatewayRunIdFetch(getLovableAiGatewayRunId(request));
  const provider = createOpenAI({
    baseURL: BASE,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });
  let failure: { status: number; message: string } | null = null;
  const result = streamText({
    model: provider.responses(MODEL),
    system: systemFor(b),
    messages: msgsFor(b),
    abortSignal: request.signal,
    providerOptions: {
      openai: {
        store: false,
        forceReasoning: true,
        reasoningEffort: "low",
        reasoningSummary: "auto",
        include: ["reasoning.encrypted_content"],
      },
    },
    onError: ({ error }) => {
      const e = error as { statusCode?: number; message?: string };
      failure = { status: e.statusCode || 500, message: e.message || "AI 调用失败" };
    },
  });

  if (b.mode === "quiz" || b.mode === "evaluate" || b.mode === "assistant") {
    let text = "";
    try {
      text = await result.text;
    } catch {
      /* handled below */
    }
    const f = failure as { status: number; message: string } | null;
    if (f || !text) {
      const status = f?.status ?? 502;
      const msg =
        status === 429 ? "请求太频繁，请稍后再试" : status === 402 ? "AI 额度不足，请在工作区充值" : "AI 暂时不可用，请稍后再试";
      return Response.json({ error: msg }, { status });
    }
    const m = text.match(/\{[\s\S]*\}/);
    try {
      return Response.json(JSON.parse(m ? m[0] : text));
    } catch {
      return Response.json({ error: "AI 返回格式异常，请重试" }, { status: 502 });
    }
  }
  return result.toTextStreamResponse();
}
