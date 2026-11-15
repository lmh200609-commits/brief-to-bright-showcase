import { describe, it, expect } from "vitest";
import { navTargetFor, checklistKey } from "@/lib/assistant-actions";

describe("assistant actions", () => {
  it("opens chapter 23", () => {
    expect(navTargetFor({ type: "openChapter", id: 23 })).toEqual({ to: "/learn/$id", params: { id: "23" } });
  });
  it("rejects chapter outside 1-41", () => {
    expect(navTargetFor({ type: "openChapter", id: 42 })).toBeNull();
  });
  it("starts a price-objection roleplay with persona", () => {
    expect(navTargetFor({ type: "startRoleplay", scenario: "price", persona: "bargain" }, 5)).toEqual({ to: "/roleplay", search: { sc: "price", pe: "bargain", go: 5 } });
  });
  it("starts chapter 8 quiz", () => {
    expect(navTargetFor({ type: "startQuiz", chapter: 8 }, 7)).toEqual({ to: "/quiz", search: { ch: 8, go: 7 } });
  });
  it("ignores unknown pages", () => {
    expect(navTargetFor({ type: "navigate", path: "/admin" })).toBeNull();
  });
  it("maps checklist group/item to key", () => {
    expect(checklistKey([{ title: "D", items: ["a", "b"] }], 1, 2)).toBe("D|b");
    expect(checklistKey([{ title: "D", items: ["a"] }], 1, 3)).toBeNull();
  });
});
