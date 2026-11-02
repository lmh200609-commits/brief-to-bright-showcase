import raw from "@/content/textbook.md?raw";

export type Chapter = { id: number; title: string; part: number; body: string };
export type Part = { id: number; title: string; chapters: Chapter[] };

const PART_TITLES: Part[] = [];
const CHAPTERS: Chapter[] = [];
let intro = "";

(() => {
  const lines = raw.split("\n");
  let part = 0;
  let cur: Chapter | null = null;
  const buf: string[] = [];
  const flush = () => {
    if (cur) {
      cur.body = buf.join("\n").trim();
      CHAPTERS.push(cur);
    } else if (part === 0) intro = buf.join("\n");
    buf.length = 0;
  };
  for (const line of lines) {
    const pm = line.match(/^# 第(.)篇\s*(.+)$/);
    const cm = line.match(/^## 第(\d+)章\s*(.+)$/);
    if (pm) {
      flush();
      cur = null;
      part += 1;
      PART_TITLES.push({ id: part, title: pm[2]!.trim(), chapters: [] });
      continue;
    }
    if (cm) {
      flush();
      cur = { id: Number(cm[1]!), title: cm[2]!.trim(), part, body: "" };
      continue;
    }
    if (/^## (结语|附录)/.test(line)) {
      flush();
      cur = null;
      continue;
    }
    buf.push(line);
  }
  flush();
  for (const c of CHAPTERS) PART_TITLES[c.part - 1]?.chapters.push(c);
})();

export const parts = PART_TITLES;
export const chapters = CHAPTERS;
export const introText = intro;
export const getChapter = (id: number) => CHAPTERS.find((c) => c.id === id);

export type CheckGroup = { title: string; items: string[] };
export const checklist: CheckGroup[] = (() => {
  const body = getChapter(41)?.body ?? "";
  const groups: CheckGroup[] = [];
  for (const line of body.split("\n")) {
    const h = line.match(/^###\s+(.+)/);
    if (h) groups.push({ title: h[1]!, items: [] });
    const it = line.match(/^- \[ \]\s*(.+?)[；;。]?$/);
    if (it && groups.length) groups[groups.length - 1]!.items.push(it[1]!);
  }
  return groups;
})();

export type Milestone = { title: string; tasks: string[] };
export const milestones: Milestone[] = (() => {
  const body = getChapter(38)?.body ?? "";
  const ms: Milestone[] = [];
  for (const line of body.split("\n")) {
    const h = line.match(/^###\s+(.+)/);
    if (h) ms.push({ title: h[1]!, tasks: [] });
    const t = line.match(/^- (.+?)[；;。]?$/);
    if (t && ms.length) ms[ms.length - 1]!.tasks.push(t[1]!);
  }
  return ms.slice(0, 6);
})();

export type Template = { title: string; body: string };
export const templates: Template[] = (() => {
  const body = getChapter(40)?.body ?? "";
  return body
    .split(/^### /m)
    .slice(1)
    .map((s) => {
      const [first, ...rest] = s.split("\n");
      return { title: (first ?? "").trim(), body: rest.join("\n").trim() };
    });
})();

/** Errata flagged in the textbook — shown as warnings in the reader. */
export const errata: { chapter: number; wrong: string; right: string }[] = [
  { chapter: 34, wrong: "COMMERCIA INVOICE", right: "COMMERCIAL INVOICE" },
  { chapter: 34, wrong: "美元表头配 CNY 大写金额", right: "币种前后一致：USD 表头 → USD 大写金额" },
  { chapter: 26, wrong: "国庆通知「4个示例」", right: "实际只有 3 个，且中英文日期需核对" },
];

export const roadmap15: string[] = (getChapter(1)?.body ?? "")
  .split("\n")
  .map((l) => l.match(/^### 第\d+步[：:]\s*(.+)/)?.[1]?.trim())
  .filter((x): x is string => !!x);

export const controlLines = [
  { name: "价值线", desc: "产品价值→方案→报价是否被客户认可" },
  { name: "沟通线", desc: "每次沟通有记录、有下一步、有负责人" },
  { name: "履约线", desc: "生产、验货、装运、单证按节点闭环" },
  { name: "资金线", desc: "付款方式、账期、风险与回款可控" },
];
