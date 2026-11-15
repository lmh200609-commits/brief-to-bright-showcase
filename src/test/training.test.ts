import { describe, expect, it } from "vitest";
import { weightedScore, rubricScore, certificationPassed } from "@/lib/training";
import { certScores, type AppState } from "@/lib/store";

describe("certification scoring", () => {
  it("weights knowledge at 30 percent", () => expect(weightedScore(100, 0, 0)).toBe(30));
  it("weights scenario roleplay at 40 percent", () => expect(weightedScore(0, 100, 0)).toBe(40));
  it("weights submitted artifacts at 30 percent", () => expect(weightedScore(0, 0, 100)).toBe(30));
  it("weights accuracy at 40 percent within the rubric", () => expect(rubricScore({ accuracy: 100, completeness: 0, professionalism: 0, language: 0 })).toBe(40));
  it("weights completeness at 30 percent within the rubric", () => expect(rubricScore({ accuracy: 0, completeness: 100, professionalism: 0, language: 0 })).toBe(30));
  it("weights business appropriateness at 20 percent", () => expect(rubricScore({ accuracy: 0, completeness: 0, professionalism: 100, language: 0 })).toBe(20));
  it("weights language at 10 percent", () => expect(rubricScore({ accuracy: 0, completeness: 0, professionalism: 0, language: 100 })).toBe(10));
  it("requires all three assessments before certifying", () => expect(certificationPassed({ knowledge: 100, roleplay: 100, artifact: 100, complete: false })).toBe(false));
  it("uses the demo pass threshold of 80", () => {
    expect(certificationPassed({ knowledge: 80, roleplay: 80, artifact: 80, complete: true })).toBe(true);
    expect(certificationPassed({ knowledge: 79, roleplay: 79, artifact: 79, complete: true })).toBe(false);
  });
  it("does not unlock certification using unrelated practice scores", () => {
    const state: AppState = { profile: null, readChapters: [], quizScores: { 22: 100 }, roleplayScores: { price: 100 }, checklist: {}, milestonesDone: {}, assessmentScores: {}, artifacts: {}, artifactDrafts: {}, toolDrafts: {} };
    expect(certScores(state, "nego")).toMatchObject({ complete: false, knowledge: 0, roleplay: 0, artifact: 0 });
  });
});