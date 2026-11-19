import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { AuthScreen } from "@/components/AuthScreen";
import { useAuth } from "@/hooks/use-auth";
import { bindUser } from "@/lib/store";
import { supabase } from "@/integrations/supabase/client";
import { VoiceAssistant } from "@/components/VoiceAssistant";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger, SheetDescription } from "@/components/ui/sheet";
import { Anchor, BookOpen, ClipboardCheck, GraduationCap, LayoutDashboard, Mic, MessagesSquare, Award, FileCheck2, Files, Languages, Menu, LogOut, ShieldCheck } from "lucide-react";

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
  const [menuOpen, setMenuOpen] = useState(false);
  const { session, loading, isAdmin, phone, userId } = useAuth();
  useEffect(() => { if (!loading) void bindUser(userId); }, [loading, userId]);
  if (loading) return <div className="grid min-h-screen place-items-center text-sm text-muted-foreground">加载中…</div>;
  if (!session) return <AuthScreen />;
  const nav = isAdmin ? [...NAV, { to: "/admin", label: "学员管理", icon: ShieldCheck } as const] : NAV;
  const signOut = async () => { await bindUser(null); await supabase.auth.signOut(); };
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
          {nav.map((n) => {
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
        <div className="flex items-center justify-between gap-2 border-t border-sidebar-border px-4 py-3 text-xs">
          <span className="truncate">{phone || "已登录"}{isAdmin ? " · 管理员" : ""}</span>
          <Button size="sm" variant="ghost" onClick={signOut} className="h-7 px-2 hover:bg-sidebar-accent hover:text-sidebar-foreground"><LogOut className="h-3.5 w-3.5" />退出</Button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b bg-sidebar px-4 py-3 text-sidebar-foreground md:hidden">
          <Link to="/" className="flex items-center gap-2 font-display text-base font-bold"><Anchor className="h-5 w-5 text-sidebar-primary" />外贸学院</Link>
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild><Button size="icon" variant="ghost" aria-label="打开全部页面" className="hover:bg-sidebar-accent hover:text-sidebar-foreground"><Menu /></Button></SheetTrigger>
            <SheetContent side="right" className="w-[min(320px,85vw)] overflow-y-auto bg-background">
              <SheetTitle>外贸学院</SheetTitle><SheetDescription className="sr-only">全部学习与实务页面</SheetDescription>
              <nav className="mt-6 space-y-1">{nav.map((n) => <Button asChild variant="ghost" key={n.to} className={`w-full justify-start ${n.to === "/" ? path === "/" ? "bg-accent" : "" : path.startsWith(n.to) ? "bg-accent" : ""}`}><Link to={n.to} onClick={() => setMenuOpen(false)}><n.icon />{n.label}</Link></Button>)}
                <Button variant="ghost" className="w-full justify-start" onClick={signOut}><LogOut />退出登录（{phone}）</Button></nav>
            </SheetContent>
          </Sheet>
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
