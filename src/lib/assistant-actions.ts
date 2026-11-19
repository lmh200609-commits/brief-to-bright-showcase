import { getCert } from "./training";
import type { PageCommand } from "./assistant-page";
import type { ToolKind } from "./trade-tools";

export type AssistantAction =
  | PageCommand
  | { type: "markChapter"; id: number; checked: boolean }
  | { type: "setToolDraft"; tool: ToolKind; field: number; text: string }
  | { type: "runTool"; tool: ToolKind }
  | { type: "navigate"; path: string }
  | { type: "openChapter"; id: number }
  | { type: "startRoleplay"; scenario?: string; persona?: string }
  | { type: "startQuiz"; chapter: number }
  | { type: "toggleChecklist"; group: number; item: number; checked?: boolean }
  | { type: "openCertification"; cert: string };

const PATHS = ["/", "/learn", "/tutor", "/roleplay", "/quiz", "/toolkit", "/certs", "/quote-check", "/document-check", "/english-coach"] as const;

export type NavTarget =
  | { to: typeof PATHS[number] }
  | { to: "/learn/$id"; params: { id: string } }
  | { to: "/roleplay"; search: { sc?: string | undefined; pe?: string | undefined; go: number } }
  | { to: "/quiz"; search: { ch: number; go: number } }
  | { to: "/certs"; search: { cert: string } };

/** Map an assistant action to a router navigation target (null = no navigation). */
export function navTargetFor(a: AssistantAction, now = Date.now()): NavTarget | null {
  switch (a.type) {
    case "navigate": {
      const path = PATHS.find((path) => path === a.path);
      return path ? { to: path } : null;
    }
    case "openChapter":
      return a.id >= 1 && a.id <= 41 ? { to: "/learn/$id", params: { id: String(a.id) } } : null;
    case "startRoleplay":
      return { to: "/roleplay", search: { sc: a.scenario, pe: a.persona, go: now } };
    case "startQuiz":
      return a.chapter >= 1 && a.chapter <= 41 ? { to: "/quiz", search: { ch: a.chapter, go: now } } : null;
    case "toggleChecklist":
      return { to: "/toolkit" };
    case "openCertification":
      return getCert(a.cert) ? { to: "/certs", search: { cert: a.cert } } : null;
    default: return null;
  }
}

/** Resolve a 1-based checklist group/item into the storage key used by the toolkit page. */
export function checklistKey(groups: { title: string; items: string[] }[], g: number, i: number): string | null {
  const grp = groups[g - 1];
  const it = grp?.items[i - 1];
  return grp && it ? `${grp.title}|${it}` : null;
}
