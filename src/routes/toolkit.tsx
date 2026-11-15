import { createFileRoute, Link } from "@tanstack/react-router";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/AppShell";
import { Markdown } from "@/components/Markdown";
import { checklist, milestones, templates } from "@/lib/textbook";
import { useAppState } from "@/lib/store";

export const Route = createFileRoute("/toolkit")({
  head: () => ({
    meta: [
      { title: "模板与检查表 · 外贸学院" },
      { name: "description", content: "6个关键外贸模板、一单到底总检查表与90天学习路线任务清单。" },
      { property: "og:title", content: "模板与检查表 · 外贸学院" },
      { property: "og:description", content: "外贸关键模板与一单到底检查表。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Toolkit,
});

function Toolkit() {
  const { state, update } = useAppState();
  const total = checklist.reduce((a, g) => a + g.items.length, 0);
  const done = Object.values(state.checklist).filter(Boolean).length;
  return (
    <div>
      <PageHeader kicker="TOOLKIT" title="模板与检查表" desc="第38、40、41章的可执行工具" />
      <div className="p-6 md:px-10">
        <div className="mb-5 flex flex-wrap gap-2 border-b pb-4"><Button variant="outline" size="sm" asChild><Link to="/quote-check">检查报价与合同</Link></Button><Button variant="outline" size="sm" asChild><Link to="/document-check">核对单据</Link></Button><Button variant="outline" size="sm" asChild><Link to="/english-coach">润色商务英语</Link></Button><Button variant="outline" size="sm" asChild><Link to="/certs">提交认证产出物</Link></Button></div>
        <Tabs defaultValue="check">
          <TabsList className="h-auto flex-wrap justify-start">
            <TabsTrigger value="check">一单到底检查表</TabsTrigger>
            <TabsTrigger value="tpl">关键模板</TabsTrigger>
            <TabsTrigger value="90">90天路线</TabsTrigger>
          </TabsList>
          <TabsContent value="check" className="mt-4">
            <div className="mb-4 flex items-center gap-4 rounded-lg border bg-card p-4 shadow-card">
              <div className="font-display text-2xl font-bold">{done}/{total}</div>
              <Progress value={(done / Math.max(total, 1)) * 100} className="h-2 flex-1" />
              <Button variant="ghost" size="sm" onClick={() => update((s) => ({ ...s, checklist: {} }))}>清空</Button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {checklist.map((g) => (
                <section key={g.title} className="rounded-lg border bg-card p-4 shadow-card">
                  <h3 className="font-bold">{g.title}</h3>
                  <ul className="mt-2 space-y-2">
                    {g.items.map((it) => {
                      const k = `${g.title}|${it}`;
                      return (
                        <li key={k} className="flex gap-2 text-sm">
                          <Checkbox id={k} checked={!!state.checklist[k]} onCheckedChange={(v) => update((s) => ({ ...s, checklist: { ...s.checklist, [k]: !!v } }))} className="mt-0.5" />
                          <label htmlFor={k} className={state.checklist[k] ? "text-muted-foreground line-through" : ""}>{it}</label>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          </TabsContent>
          <TabsContent value="tpl" className="mt-4 grid gap-4 md:grid-cols-2">
            {templates.map((t) => (
              <section key={t.title} className="rounded-lg border bg-card p-5 shadow-card">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold">{t.title}</h3>
                  <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(t.body); toast.success("已复制模板"); }}>
                    <Copy className="h-3.5 w-3.5" /> 复制
                  </Button>
                </div>
                <Markdown>{t.body}</Markdown>
              </section>
            ))}
          </TabsContent>
          <TabsContent value="90" className="mt-4 grid gap-4 md:grid-cols-3">
            {milestones.map((m, i) => (
              <section key={m.title} className="rounded-lg border bg-card p-4 shadow-card">
                <div className="font-mono text-xs text-primary">MILESTONE {i + 1}</div>
                <h3 className="font-bold">{m.title}</h3>
                <ul className="mt-2 space-y-2">
                  {m.tasks.map((t, j) => {
                    const k = `${i}-${j}`;
                    return (
                      <li key={k} className="flex gap-2 text-sm">
                        <Checkbox id={`m${k}`} checked={!!state.milestonesDone[k]} onCheckedChange={(v) => update((s) => ({ ...s, milestonesDone: { ...s.milestonesDone, [k]: !!v } }))} className="mt-0.5" />
                        <label htmlFor={`m${k}`}>{t}</label>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
