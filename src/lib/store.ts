import { useCallback, useEffect, useState } from "react";
import { CERT_DEFINITIONS, certificationPassed, getCert, weightedScore, type ArtifactSubmission } from "./training";
import type { ToolDraft, ToolKind } from "./trade-tools";

export type Profile = { product: string; market: string; english: string; stage: string };
export type AppState = {
  profile: Profile | null;
  readChapters: number[];
  quizScores: Record<number, number>; // chapter -> best %
  roleplayScores: Record<string, number>; // scenario -> best
  checklist: Record<string, boolean>;
  milestonesDone: Record<string, boolean>;
  assessmentScores: Record<string, { knowledge?: number; roleplay?: number }>;
  artifacts: Record<string, ArtifactSubmission>;
  artifactDrafts: Record<string, string>;
  toolDrafts: Partial<Record<ToolKind, ToolDraft>>;
};

const KEY = "ft-academy-v1";
const empty: AppState = {
  profile: null,
  readChapters: [],
  quizScores: {},
  roleplayScores: {},
  checklist: {},
  milestonesDone: {},
  assessmentScores: {},
  artifacts: {},
  artifactDrafts: {},
  toolDrafts: {},
};

const listeners = new Set<(s: AppState) => void>();
let memo: AppState | null = null;

function load(): AppState {
  if (memo) return memo;
  try {
    memo = { ...empty, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    memo = { ...empty };
  }
  return memo ?? empty;
}

export function useAppState() {
  const [state, setState] = useState<AppState>(empty);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setState(load());
    setReady(true);
    const l = (s: AppState) => setState(s);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  const update = useCallback((fn: (s: AppState) => AppState) => {
    const next = fn(load());
    memo = next;
    localStorage.setItem(KEY, JSON.stringify(next));
    listeners.forEach((l) => l(next));
  }, []);
  return { state, update, ready };
}

export function certScores(state: AppState, id: string) {
  const cert = getCert(id);
  const scores = state.assessmentScores[id] ?? {};
  const artifact = state.artifacts[id]?.result.score;
  const knowledge = scores.knowledge ?? 0;
  const roleplay = scores.roleplay ?? 0;
  return { knowledge, roleplay, artifact: artifact ?? 0, complete: Boolean(cert) && scores.knowledge !== undefined && scores.roleplay !== undefined && artifact !== undefined, total: weightedScore(knowledge, roleplay, artifact ?? 0) };
}
export const CERTS = CERT_DEFINITIONS.map((c) => ({ ...c, check: (s: AppState) => certificationPassed(certScores(s, c.id)) }));
