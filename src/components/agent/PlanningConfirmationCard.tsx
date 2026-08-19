import type { PlanningField, PlanningState } from "../../types/planningState";

type PlanningConfirmationCardProps = {
  planningState: PlanningState;
  disabled?: boolean;
  onConfirm: () => void;
  onEdit: (field: PlanningField) => void;
};

const labels = {
  solo: "1 人",
  twoToThree: "2–3 人",
  fourToFive: "4–5 人",
  sixPlus: "6 人以上",
  transit: "公共交通",
  driving: "驾车",
  taxi: "打车",
  walking: "步行优先",
  under100: "100 元内",
  "100to300": "100–300 元",
  "300to500": "300–500 元",
  unlimited: "不限预算",
  relaxed: "轻松留白",
  balanced: "均衡安排",
  packed: "尽量多逛",
} as Record<string, string>;

export default function PlanningConfirmationCard({ planningState, disabled = false, onConfirm, onEdit }: PlanningConfirmationCardProps) {
  const rows: Array<{ field: PlanningField; label: string; value: string }> = [
    { field: "destination", label: "目的地", value: planningState.destination ?? "未填写" },
    { field: "partySize", label: "人数", value: labels[planningState.partySize ?? ""] ?? "未填写" },
    { field: "dateRange", label: "日期", value: planningState.startDate === planningState.endDate ? planningState.startDate ?? "未填写" : `${planningState.startDate ?? ""} 至 ${planningState.endDate ?? ""}` },
    { field: "origin", label: "出发地", value: planningState.origin ?? "未填写" },
    { field: "transportMode", label: "交通", value: labels[planningState.transportMode ?? ""] ?? "未填写" },
    { field: "budgetLevel", label: "预算", value: labels[planningState.budgetLevel ?? "unlimited"] ?? "不限预算" },
    { field: "pace", label: "节奏", value: labels[planningState.pace ?? "balanced"] ?? "均衡安排" },
    { field: "preferences", label: "偏好", value: planningState.preferences.length > 0 ? planningState.preferences.join("、") : "不限" },
  ];
  return (
    <div className="space-y-3" data-testid="planning-confirmation-card">
      <p className="qn-question-prompt">请确认这次周末规划</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {rows.map((row) => (
          <button key={row.field} type="button" disabled={disabled} onClick={() => onEdit(row.field)} className="qn-confirm-row">
            <span className="min-w-0">
              <span className="block text-[11px] text-[var(--qn-muted)]">{row.label}</span>
              <span className="mt-0.5 block truncate text-sm font-bold text-[var(--qn-ink)]">{row.value}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" disabled={disabled} onClick={() => onEdit("preferences")} className="ui-button ui-button-secondary">修改</button>
        <button type="button" disabled={disabled} onClick={onConfirm} className="ui-button ui-button-primary">确认并生成攻略</button>
      </div>
    </div>
  );
}
