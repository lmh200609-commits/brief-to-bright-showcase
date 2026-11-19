import { createOpenAI } from "@ai-sdk/openai";
import { streamText, zodSchema, type ModelMessage } from "ai";
import type { z } from "zod";

export const DEEPSEEK_BASE = "https://api.deepseek.com/v1";
export const DEEPSEEK_MODEL = "deepseek-chat";

export function deepseekKey() {
  return process.env["DEEPSEEK_API_KEY"];
}

export function deepseekErrorMessage(status: number) {
  if (status === 401) return "DeepSeek 密钥无效，请检查后重新填写";
  if (status === 402) return "DeepSeek 账户余额不足，请到 DeepSeek 平台充值";
  if (status === 429) return "请求太频繁，请稍后再试";
  return "AI 暂时不可用，请稍后再试";
}

function textOf(m: ModelMessage) {
  return typeof m.content === "string" ? m.content : JSON.stringify(m.content);
}

/** JSON modes: DeepSeek json_object output, then validated with the same zod contract. */
export async function deepseekJson(apiKey: string, system: string, messages: ModelMessage[], schema: z.ZodType<unknown>, signal: AbortSignal) {
  const jsonSchema = JSON.stringify(zodSchema(schema).jsonSchema);
  const sys = `${system}\n\n输出要求（优先于上文任何格式示例）：只输出一个 json 对象，严格符合以下 JSON Schema，所有字段都必须出现，不适用的可为 null 的字段填 null：\n${jsonSchema}`;
  let lastStatus = 502;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(`${DEEPSEEK_BASE}/chat/completions`, {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        response_format: { type: "json_object" },
        max_tokens: 8000,
        messages: [{ role: "system", content: sys }, ...messages.map((m) => ({ role: m.role, content: textOf(m) }))],
      }),
    });
    if (!res.ok) return { ok: false as const, status: res.status };
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    try {
      const parsed = schema.safeParse(JSON.parse(data.choices?.[0]?.message?.content || ""));
      if (parsed.success) return { ok: true as const, value: parsed.data };
    } catch {
      /* retry */
    }
    lastStatus = 502;
  }
  return { ok: false as const, status: lastStatus };
}

/** Text modes (tutor, roleplay): streamed chat completion. */
export function deepseekStream(apiKey: string, system: string, messages: ModelMessage[], signal: AbortSignal) {
  const provider = createOpenAI({ baseURL: DEEPSEEK_BASE, apiKey, name: "deepseek" });
  return streamText({ model: provider.chat(DEEPSEEK_MODEL), system, messages, maxRetries: 0, abortSignal: signal }).toTextStreamResponse();
}
