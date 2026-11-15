import type { ChatMsg } from "./ai-client";

export type RoleplaySnapshot = {
  scenario: string; persona: string; cert: string | undefined;
  phase: "idle" | "talking" | "evaluating" | "finished";
  busy: boolean; messages: ChatMsg[];
};
let current: RoleplaySnapshot | null = null;
export function publishRoleplaySession(snapshot: RoleplaySnapshot | null) { current = snapshot; }
export function readRoleplaySession() { return current; }
export function preserveCurrentRoleplay(snapshot: RoleplaySnapshot | null, scenario: string | undefined, persona: string | undefined, request: string) {
  if (!snapshot || snapshot.phase === "idle" || (scenario && scenario !== snapshot.scenario) || (persona && persona !== snapshot.persona)) return false;
  const affirmative = request.replace(/(?:不要|不用|别|无需|不需要|不想|不必|不能)\s*(?:重新|再次|再|重来|换|新).{0,8}(?:开始|陪练|练习|场景|客户|对话|一轮)/g, "");
  return !/(重新|再次|再|重来|换|新).{0,8}(开始|陪练|练习|场景|客户|对话|一轮)|从头来/i.test(affirmative);
}
export function roleplaySessionContext(snapshot: RoleplaySnapshot | null) {
  if (!snapshot) return "当前未打开客户陪练。";
  return `当前实际陪练：场景=${snapshot.scenario}，客户性格=${snapshot.persona}，认证=${snapshot.cert ?? "日常练习"}，状态=${snapshot.phase}，买家回答生成中=${snapshot.busy}。
最近对话：${JSON.stringify(snapshot.messages.slice(-8))}。
继续当前对话、等待买家回复、查看已完成点评时不得startRoleplay或重开陪练。只有明确要求重新开始或更换场景/客户性格时才启动新会话。场景认证已经结束时保留已完成评分，不重启认证。`;
}