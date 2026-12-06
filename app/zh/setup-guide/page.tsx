import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SetupGuide } from "@/components/setup-guide";

export const metadata: Metadata = {
  title: "卡丁车调校指南 | Kart Data",
  description: "根据入弯、弯中、出弯的车手反馈和赛道条件，选择下一次卡丁车调校测试。",
};

export default function ChineseSetupGuidePage() {
  return (
    <main className="app-shell" lang="zh-CN">
      <div className="phone-shell">
        <header className="topbar">
          <Link className="icon-button" href="/" aria-label="返回 Kart Data 首页"><ArrowLeft aria-hidden="true" /></Link>
          <div className="topbar-copy"><strong>Kart Data</strong></div>
        </header>
        <SetupGuide fixedLanguage="zh" />
      </div>
    </main>
  );
}
