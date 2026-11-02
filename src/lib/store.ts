import { useCallback, useEffect, useState } from "react";

export type Profile = { product: string; market: string; english: string; stage: string };
export type AppState = {
  profile: Profile | null;
  readChapters: number[];
  quizScores: Record<number, number>; // chapter -> best %
  roleplayScores: Record<string, number>; // scenario -> best
  checklist: Record<string, boolean>;
  milestonesDone: Record<string, boolean>;
};

const KEY = "ft-academy-v1";
const empty: AppState = {
  profile: null,
  readChapters: [],
  quizScores: {},
  roleplayScores: {},
  checklist: {},
  milestonesDone: {},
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
  return memo!;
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

export const CERTS = [
  { id: "flow", name: "流程通关", desc: "第1–2章测验 ≥ 80 分", check: (s: AppState) => (s.quizScores[1] ?? 0) >= 80 || (s.quizScores[2] ?? 0) >= 80 },
  { id: "product", name: "产品素材官", desc: "第4章测验 ≥ 80 分", check: (s: AppState) => (s.quizScores[4] ?? 0) >= 80 },
  { id: "dev", name: "客户开发手", desc: "开发信/Cold Call 陪练 ≥ 75 分", check: (s: AppState) => Math.max(s.roleplayScores["coldcall"] ?? 0, s.roleplayScores["inquiry"] ?? 0) >= 75 },
  { id: "nego", name: "谈判攻防", desc: "价格异议陪练 ≥ 75 分", check: (s: AppState) => (s.roleplayScores["price"] ?? 0) >= 75 },
  { id: "doc", name: "单证核对员", desc: "第34–35章测验 ≥ 80 分", check: (s: AppState) => (s.quizScores[34] ?? 0) >= 80 || (s.quizScores[35] ?? 0) >= 80 },
  { id: "full", name: "一单到底", desc: "总检查表完成 ≥ 80%", check: (s: AppState, total = 43) => Object.values(s.checklist).filter(Boolean).length >= Math.round(total * 0.8) },
];
