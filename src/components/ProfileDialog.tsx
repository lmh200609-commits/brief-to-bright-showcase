import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppState, type Profile } from "@/lib/store";

const ENGLISH = ["入门", "日常沟通", "商务流利"];
const STAGES = ["零基础", "已入职<3个月", "已在跟单", "独立开发客户"];

export function ProfileDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { state, update } = useAppState();
  const [p, setP] = useState<Profile>({ product: "", market: "", english: ENGLISH[1]!, stage: STAGES[0]! });
  useEffect(() => {
    if (state.profile) setP(state.profile);
  }, [state.profile]);

  const pill = (val: string, cur: string, set: (v: string) => void) => (
    <button
      key={val}
      type="button"
      onClick={() => set(val)}
      className={`rounded-full border px-3 py-1 text-xs ${cur === val ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary"}`}
    >
      {val}
    </button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display">建立你的学习画像</DialogTitle>
          <DialogDescription>导师和陪练客户会根据画像给出贴合你业务的例子。</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>你的产品</Label>
            <Input placeholder="例：LED 工矿灯、不锈钢水槽" value={p.product} onChange={(e) => setP({ ...p, product: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>目标市场</Label>
            <Input placeholder="例：德国、中东、北美" value={p.market} onChange={(e) => setP({ ...p, market: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>英语水平</Label>
            <div className="flex flex-wrap gap-2">{ENGLISH.map((v) => pill(v, p.english, (x) => setP({ ...p, english: x })))}</div>
          </div>
          <div className="space-y-1.5">
            <Label>当前阶段</Label>
            <div className="flex flex-wrap gap-2">{STAGES.map((v) => pill(v, p.stage, (x) => setP({ ...p, stage: x })))}</div>
          </div>
          <Button
            className="w-full"
            onClick={() => {
              update((s) => ({ ...s, profile: { ...p, product: p.product || "LED 工矿灯", market: p.market || "德国" } }));
              onOpenChange(false);
            }}
          >
            保存画像
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
