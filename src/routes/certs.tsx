import { createFileRoute } from "@tanstack/react-router";
import { Award, Lock } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { CERTS, useAppState } from "@/lib/store";
import { checklist } from "@/lib/textbook";

export const Route = createFileRoute("/certs")({
  head: () => ({
    meta: [
      { title: "能力认证 · 外贸学院" },
      { name: "description", content: "6项外贸能力认证：流程、产品、客户开发、谈判、单证与一单到底。" },
      { property: "og:title", content: "能力认证 · 外贸学院" },
      { property: "og:description", content: "通过测验和陪练解锁外贸能力徽章。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Certs,
});

function Certs() {
  const { state } = useAppState();
  const total = checklist.reduce((a, g) => a + g.items.length, 0);
  return (
    <div>
      <PageHeader kicker="CERTIFICATION" title="能力认证" desc="对应教材结语的“六件事”，通过测验与陪练解锁。" />
      <div className="grid gap-5 p-6 sm:grid-cols-2 md:px-10 lg:grid-cols-3">
        {CERTS.map((c, i) => {
          const ok = c.check(state, total);
          return (
            <div key={c.id} className={`relative overflow-hidden rounded-lg border p-6 shadow-card ${ok ? "bg-hero container-stripes text-navy-foreground" : "bg-card"}`}>
              <div className="font-mono text-xs opacity-60">CERT · {String(i + 1).padStart(2, "0")}</div>
              <div className={`mt-4 grid h-16 w-16 place-items-center rounded-full ${ok ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                {ok ? <Award className="h-8 w-8" /> : <Lock className="h-6 w-6" />}
              </div>
              <h3 className="mt-4 text-xl font-bold">{c.name}</h3>
              <p className={`mt-1 text-sm ${ok ? "opacity-80" : "text-muted-foreground"}`}>{c.desc}</p>
              <div className={`mt-4 text-xs font-semibold ${ok ? "text-primary" : "text-muted-foreground"}`}>{ok ? "✓ 已认证" : "未解锁"}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
