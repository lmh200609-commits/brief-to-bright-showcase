import { createFileRoute } from "@tanstack/react-router";
import { TradeTool } from "@/components/TradeTool";
export const Route = createFileRoute("/quote-check")({
  head: () => ({ meta: [
    { title: "报价与合同检查员 · 外贸学院" }, { name: "description", content: "对照外贸教材检查报价邮件、PI与合同的缺项、金额、付款及履约风险。" },
    { property: "og:title", content: "报价与合同检查员 · 外贸学院" }, { property: "og:description", content: "报价缺项检查、合同风险提示与修订参考。" },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: QuoteCheck,
});
function QuoteCheck() { return <TradeTool kind="quote" />; }