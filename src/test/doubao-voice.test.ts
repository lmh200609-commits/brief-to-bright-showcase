import { describe, expect, it } from "vitest";
import { doubaoSession, pcm16, validVoiceOrigin } from "@/lib/voice/doubao-protocol";
import { bindDoubao, type VoiceSocket } from "@/lib/voice/doubao-relay.server";
function socket() {
  const sent: string[] = []; let receive = (_: string) => {}; let end = () => {};
  const transport: VoiceSocket = { send: (data) => { sent.push(data); }, close: () => {}, onMessage: (cb) => { receive = cb; }, onClose: (cb) => { end = cb; } };
  return { transport, sent, receive: (data: object) => receive(JSON.stringify(data)), end: () => end() };
}
describe("Doubao realtime speech", () => {
  it("uses the requested duplex model and 16k input / 24k output", () => {
    const session = doubaoSession("第34章测验已生成");
    expect(session.model).toBe("1.2.6.1");
    expect(session.audio.input.format.sample_rate).toBe(16000);
    expect(session.audio.output.format.sample_rate).toBe(24000);
  });
  it("encodes bounded little-endian microphone samples", () => {
    expect([...pcm16(new Float32Array([-2, 0, 2]))]).toEqual([0, 128, 0, 0, 255, 127]);
  });
  it("rejects other websites using the paid voice relay", () => {
    expect(validVoiceOrigin(new Request("https://academy.example/api/doubao-voice", { headers: { origin: "https://other.example" } }))).toBe(false);
    expect(validVoiceOrigin(new Request("https://academy.example/api/doubao-voice", { headers: { origin: "https://academy.example" } }))).toBe(true);
  });
  it("keeps the same session when context changes or start repeats", () => {
    const browser = socket(), upstream = socket(); bindDoubao(browser.transport, upstream.transport);
    browser.receive({ type: "start", context: "驾驶舱" }); browser.receive({ type: "context", context: "测验生成中" }); browser.receive({ type: "start", context: "收起后打开" });
    expect(upstream.sent.map((s) => JSON.parse(s).type)).toEqual(["session.create", "session.update"]);
  });
  it("executes each issued tool result once and ignores fabricated call ids", () => {
    const browser = socket(), upstream = socket(); bindDoubao(browser.transport, upstream.transport);
    browser.receive({ type: "start", context: "" });
    upstream.receive({ type: "response.function_call_arguments.done", items: [{ name: "platform", call_id: "one", arguments: '{"request":"继续现有测验"}' }] });
    browser.receive({ type: "tool.result", call_id: "fake", text: "" });
    browser.receive({ type: "tool.result", call_id: "one", text: "现有题目已保留" });
    browser.receive({ type: "tool.result", call_id: "one", text: "重复结果" });
    expect(upstream.sent.filter((s) => JSON.parse(s).type === "conversation.item.create")).toHaveLength(1);
  });
});