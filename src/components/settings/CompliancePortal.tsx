import { useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileText, Lock, ShieldCheck, Trash2 } from "lucide-react";
import { storageService } from "../../services/storageService";

export default function CompliancePortal() {
  const [cleared, setCleared] = useState(false);

  const handleExportData = () => {
    const dump = storageService.exportUserData();
    const blob = new Blob([dump], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `qunawan-user-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearData = () => {
    if (window.confirm("确定要清除本地缓存的所有对话、行程单和偏好数据吗？云端同步不受影响。")) {
      storageService.clearAllUserData();
      setCleared(true);
      setTimeout(() => setCleared(false), 3000);
    }
  };

  return (
    <div className="compliance-portal bg-[var(--qn-surface)] rounded-xl p-5 border border-[var(--qn-line)] space-y-5">
      <div className="flex items-center justify-between border-b border-[var(--qn-line)] pb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--qn-body)]" />
          <h2 className="font-bold text-base text-[var(--qn-ink)]">合规条款与算法说明</h2>
        </div>
        <span className="text-xs text-[var(--qn-muted)]">透明度与隐私承诺</span>
      </div>

      {/* Compliance Links */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link to="/privacy" className="qn-confirm-row">
          <Lock className="w-4 h-4 shrink-0" />
          <span>隐私政策</span>
        </Link>
        <Link to="/terms" className="qn-confirm-row">
          <FileText className="w-4 h-4 shrink-0" />
          <span>用户协议</span>
        </Link>
        <Link to="/sources" className="qn-confirm-row">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>开放数据与署名</span>
        </Link>
      </div>

      {/* Algorithm Transparency & User Data Rights */}
      <div className="p-4 rounded-lg bg-[var(--qn-surface-muted)] border border-[var(--qn-line)] text-xs text-[var(--qn-body)] space-y-2">
        <h3 className="font-bold text-[var(--qn-ink)]">算法透明度承诺</h3>
        <p className="leading-relaxed">
          「去哪玩」推荐引擎基于地点人工复核标记、OpenStreetMap 开放数据、天气状况和用户自主筛选条件进行排序，不包含任何商业竞价或隐藏广告推介。OpenStreetMap 候选在复核前绝不伪装成精选推荐。
        </p>
      </div>

      {/* Data Export & Clear Actions */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-[var(--qn-line)]">
        <div className="text-xs text-[var(--qn-muted)]">
          <span className="font-bold text-[var(--qn-ink)]">数据自主权</span>：你可以随时导出个人所有数据或清除本地缓存
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button onClick={handleExportData} className="ui-button ui-button-secondary">
            <Download className="w-3.5 h-3.5" />
            <span>导出个人数据 JSON</span>
          </button>

          <button
            onClick={handleClearData}
            className="ui-button ui-button-destructive"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{cleared ? "已清除本地缓存" : "清除本地数据"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
