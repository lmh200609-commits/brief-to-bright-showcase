import { describe, expect, it } from "vitest";
import { preserveCurrentRoleplay, type RoleplaySnapshot } from "@/lib/roleplay-session";
const snapshot: RoleplaySnapshot = { scenario: "price", persona: "careful", cert: undefined, phase: "talking", busy: false, messages: [{ role: "user", content: "Our quotation includes inspection." }] };
describe("roleplay continuity", () => {
  it("keeps the existing customer when continuing the same conversation", () => {
    expect(preserveCurrentRoleplay(snapshot, "price", "careful", "我们继续当前陪练")).toBe(true);
  });
  it("does not restart a completed certification when reading its feedback", () => {
    expect(preserveCurrentRoleplay({ ...snapshot, cert: "nego", phase: "finished" }, "price", undefined, "讲讲我的点评")).toBe(true);
  });
  it("allows an explicit restart or changed customer", () => {
    expect(preserveCurrentRoleplay(snapshot, "price", "careful", "重新开始陪练")).toBe(false);
    expect(preserveCurrentRoleplay(snapshot, "price", "busy", "换成忙碌客户")).toBe(false);
  });
  it("recognizes the instruction not to restart", () => {
    expect(preserveCurrentRoleplay(snapshot, "price", "careful", "继续，不要重新开始陪练")).toBe(true);
  });
});