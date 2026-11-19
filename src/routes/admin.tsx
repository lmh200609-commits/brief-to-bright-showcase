import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/AppShell";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [
    { title: "学员管理 · 外贸学院" },
    { name: "description", content: "管理员查看全部学员的学习进度与认证情况。" },
    { property: "og:title", content: "学员管理 · 外贸学院" },
    { property: "og:description", content: "管理员查看全部学员的学习进度与认证情况。" },
  ] }),
  component: AdminPage,
});

type Row = { id: string; phone: string; created_at: string; data: Record<string, unknown> | null; updated_at: string | null };

function AdminPage() {
  const { isAdmin, userId } = useAuth();
  const [checked, setChecked] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    if (!userId) return;
    void (async () => {
      const { data: admin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
      if (admin) {
        const [{ data: profiles }, { data: recs }] = await Promise.all([
          supabase.from("profiles").select("id, phone, created_at").order("created_at"),
          supabase.from("learning_records").select("user_id, data, updated_at"),
        ]);
        setRows((profiles ?? []).map((p) => { const r = recs?.find((x) => x.user_id === p.id); return { ...p, data: (r?.data as Record<string, unknown>) ?? null, updated_at: r?.updated_at ?? null }; }));
      }
      setChecked(true);
    })();
  }, [userId]);
  if (!checked) return <div className="p-10 text-sm text-muted-foreground">加载中…</div>;
  if (!isAdmin) return <div className="p-10"><h1 className="text-xl font-bold">无权访问</h1><p className="mt-2 text-sm text-muted-foreground">只有管理员可以查看学员管理。</p></div>;
  const count = (v: unknown) => Array.isArray(v) ? v.length : v && typeof v === "object" ? Object.keys(v).length : 0;
  return (
    <div>
      <PageHeader kicker="ADMIN" title="学员管理" desc={`共 ${rows.length} 位学员`} />
      <div className="overflow-x-auto p-6 md:p-10">
        <table className="w-full text-sm">
          <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2">手机号</th><th>注册时间</th><th>已读章节</th><th>测验章节</th><th>陪练场景</th><th>最近学习</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} className="border-b">
              <td className="py-2 font-mono">{r.phone}</td>
              <td>{new Date(r.created_at).toLocaleDateString("zh-CN")}</td>
              <td>{count(r.data?.["readChapters"])}</td>
              <td>{count(r.data?.["quizScores"])}</td>
              <td>{count(r.data?.["roleplayScores"])}</td>
              <td>{r.updated_at ? new Date(r.updated_at).toLocaleString("zh-CN") : "—"}</td>
            </tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
