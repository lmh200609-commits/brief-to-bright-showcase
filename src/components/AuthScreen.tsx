import { useState, type FormEvent } from "react";
import { Anchor, BookOpen, Mic, Award } from "lucide-react";
import harbor from "@/assets/login-harbor.jpg";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizePhone, phoneToLogin, validPassword, validPhone } from "@/lib/auth-phone";

export function AuthScreen() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [phone, setPhone] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setErr("");
    if (!validPhone(phone)) return setErr("请输入11位中国大陆手机号");
    if (!validPassword(pw)) return setErr("密码至少8位");
    if (mode === "signup" && pw !== pw2) return setErr("两次输入的密码不一致");
    setBusy(true);
    const email = phoneToLogin(phone);
    const res = mode === "login"
      ? await supabase.auth.signInWithPassword({ email, password: pw })
      : await supabase.auth.signUp({ email, password: pw, options: { data: { phone: normalizePhone(phone) }, emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (res.error) {
      const m = res.error.message;
      setErr(/Invalid login/i.test(m) ? "手机号或密码错误" : /already registered|exists/i.test(m) ? "该手机号已注册，请直接登录" : /pwned|weak|leaked/i.test(m) ? "密码过于常见，请换一个更安全的密码" : "操作失败，请稍后重试");
    }
  }
  return (
    <div className="relative grid min-h-screen lg:grid-cols-[1.3fr_1fr]">
      <div className="absolute inset-0">
        <img src={harbor} alt="黄昏中的集装箱港口" width={1920} height={1088} className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-sidebar/90 via-sidebar/30 to-transparent lg:bg-gradient-to-r lg:from-sidebar/80 lg:via-sidebar/20 lg:to-sidebar/50" />
        <div className="absolute bottom-0 left-0 hidden max-w-[56%] p-12 text-sidebar-foreground lg:block">
          <div className="text-xs font-semibold tracking-[0.3em] text-sidebar-primary">TRADE ACADEMY</div>
          <h1 className="mt-3 font-display text-4xl font-bold leading-tight">从 0 到 1，<br />系统掌握外贸全流程</h1>
          <p className="mt-3 max-w-md text-sm opacity-80">8 篇 41 章教材，AI 导师、英文客户陪练与能力认证，陪你接住第一笔订单。</p>
          <div className="mt-6 flex gap-6 text-sm opacity-90">
            <span className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-sidebar-primary" />体系教材</span>
            <span className="flex items-center gap-2"><Mic className="h-4 w-4 text-sidebar-primary" />语音陪练</span>
            <span className="flex items-center gap-2"><Award className="h-4 w-4 text-sidebar-primary" />能力认证</span>
          </div>
        </div>
      </div>
      <div className="relative flex items-center justify-center px-4 py-10 lg:col-start-2">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-lg border bg-card/15 p-7 text-sidebar-foreground shadow-2xl backdrop-blur-md [&_.text-muted-foreground]:text-sidebar-foreground/75 [&_input]:bg-sidebar/30 [&_input]:text-sidebar-foreground [&_input]:placeholder:text-sidebar-foreground/50 border-sidebar-foreground/25">
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded bg-primary text-primary-foreground"><Anchor className="h-5 w-5" /></span>
          <div><div className="font-display text-xl font-bold">外贸学院</div><div className="text-xs text-muted-foreground">{mode === "login" ? "手机号登录" : "手机号注册"}</div></div>
        </div>
        <div className="space-y-1.5"><Label htmlFor="phone">手机号</Label><Input id="phone" inputMode="numeric" autoComplete="tel" maxLength={16} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="13800000000" /></div>
        <div className="space-y-1.5"><Label htmlFor="pw">密码</Label><Input id="pw" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        {mode === "signup" && <div className="space-y-1.5"><Label htmlFor="pw2">确认密码</Label><Input id="pw2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></div>}
        {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "请稍候…" : mode === "login" ? "登录" : "注册并登录"}</Button>
        <button type="button" className="w-full text-center text-sm text-muted-foreground hover:text-foreground" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setErr(""); }}>
          {mode === "login" ? "还没有账号？手机号注册" : "已有账号？去登录"}
        </button>
      </form>
      </div>
    </div>
  );
}
