import { createFileRoute } from "@tanstack/react-router";
import { TradeTool } from "@/components/TradeTool";
export const Route = createFileRoute("/document-check")({
  head: () => ({ meta: [
    { title: "单据核对员 · 外贸学院" }, { name: "description", content: "核对商业发票、箱单、报关信息与提单草稿的品名、数量、金额、件重与体积。" },
    { property: "og:title", content: "单据核对员 · 外贸学院" }, { property: "og:description", content: "同一票货单据的字段交叉核对与专业复核提示。" },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: DocumentCheck,
});
function DocumentCheck() { return <TradeTool kind="documents" />; }