export type AssistantAction =
  | { type: "navigate"; path: string }
  | { type: "openChapter"; id: number }
  | { type: "startRoleplay"; scenario?: string; persona?: string }
  | { type: "startQuiz"; chapter: number }
  | { type: "toggleChecklist"; group: number; item: number; checked?: boolean };

const PATHS = ["/", "/learn", "/tutor", "/roleplay", "/quiz", "/toolkit", "/certs"];

export type NavTarget = { to: string; params?: Record<string, string>; search?: Record<string, unknown> };

/** Map an assistant action to a router navigation target (null = no navigation). */
export function navTargetFor(a: AssistantAction, now = Date.now()): NavTarget | null {
  switch (a.type) {
    case "navigate":
      return PATHS.includes(a.path) ? { to: a.path } : null;
    case "openChapter":
      return a.id >= 1 && a.id <= 41 ? { to: "/learn/$id", params: { id: String(a.id) } } : null;
    case "startRoleplay":
      return { to: "/roleplay", search: { sc: a.scenario, pe: a.persona, go: now } };
    case "startQuiz":
      return a.chapter >= 1 && a.chapter <= 41 ? { to: "/quiz", search: { ch: a.chapter, go: now } } : null;
    case "toggleChecklist":
      return { to: "/toolkit" };
  }
}

/** Resolve a 1-based checklist group/item into the storage key used by the toolkit page. */
export function checklistKey(groups: { title: string; items: string[] }[], g: number, i: number): string | null {
  const grp = groups[g - 1];
  const it = grp?.items[i - 1];
  return grp && it ? `${grp.title}|${it}` : null;
}
