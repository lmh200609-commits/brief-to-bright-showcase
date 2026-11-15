import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { VoiceAssistant } from "@/components/VoiceAssistant";
import { Anchor, BookOpen, ClipboardCheck, GraduationCap, LayoutDashboard, Mic, MessagesSquare, Award, FileCheck2, Files, Languages } from "lucide-react";

const NAV = [
  { to: "/", label: "学习驾驶舱", icon: LayoutDashboard },
  { to: "/learn", label: "教材阅读", icon: BookOpen },
  { to: "/tutor", label: "苏格拉底导师", icon: MessagesSquare },
  { to: "/roleplay", label: "客户陪练", icon: Mic },
  { to: "/quiz", label: "章节测验", icon: GraduationCap },
  { to: "/toolkit", label: "模板与检查表", icon: ClipboardCheck },
  { to: "/quote-check", label: "报价与合同检查", icon: FileCheck2 },
  { to: "/document-check", label: "单据核对", icon: Files },
  { to: "/english-coach", label: "商务英语教练", icon: Languages },
  { to: "/certs", label: "能力认证", icon: Award },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex">
        <div className="container-stripes border-b border-sidebar-border px-5 py-6">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded bg-sidebar-primary text-sidebar-primary-foreground">
              <Anchor className="h-5 w-5" />
            </span>
            <div>
              <div className="font-display text-lg font-bold leading-tight">外贸学院</div>
              <div className="text-[11px] tracking-widest opacity-60">TRADE ACADEMY</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {NAV.map((n) => {
            const active = n.to === "/" ? path === "/" : path.startsWith(n.to);
            return (
              <Link
                key={n.to}
                to={n.to}
                className={`flex items-center gap-3 rounded px-3 py-2.5 text-sm transition-colors ${
                  active ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground" : "opacity-80 hover:bg-sidebar-accent/60 hover:opacity-100"
                }`}
              >
                <n.icon className={`h-4 w-4 ${active ? "text-sidebar-primary" : ""}`} />
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-sidebar-border p-4 text-[11px] leading-relaxed opacity-60">
          教材：《外贸从0到1：全流程体系化笔记》8篇41章
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 overflow-x-auto border-b bg-sidebar px-3 py-2 text-sidebar-foreground md:hidden">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className="whitespace-nowrap rounded px-2 py-1 text-xs" activeProps={{ className: "bg-sidebar-accent" }}>
              {n.label}
            </Link>
          ))}
        </header>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
      <VoiceAssistant />
    </div>
  );
}

export function PageHeader({ kicker, title, desc, children }: { kicker: string; title: string; desc?: string; children?: ReactNode }) {
  return (
    <div className="border-b bg-card px-6 py-6 md:px-10">
      <div className="text-xs font-semibold tracking-[0.2em] text-primary">{kicker}</div>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
          {desc && <p className="mt-1 text-sm text-muted-foreground">{desc}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
