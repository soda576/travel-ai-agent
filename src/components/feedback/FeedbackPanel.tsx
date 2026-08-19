import { SendHorizonal } from "lucide-react";
import { useState, type FormEvent } from "react";
import { feedbackService } from "../../services/feedbackService";
import type { FeedbackTargetType, FeedbackType } from "../../types/feedback";

type FeedbackPanelProps = {
  targetType: FeedbackTargetType;
  targetId?: string;
  compact?: boolean;
};

const typeOptions: Array<{ value: FeedbackType; label: string }> = [
  { value: "place-info", label: "地点信息有误" },
  { value: "route", label: "路线不合理" },
  { value: "weather", label: "天气建议不准" },
  { value: "image-rights", label: "图片授权问题" },
  { value: "plan-quality", label: "计划质量问题" },
  { value: "service-config", label: "服务配置问题" },
];

export default function FeedbackPanel({ targetType, targetId, compact = false }: FeedbackPanelProps) {
  const [type, setType] = useState<FeedbackType>(targetType === "settings" ? "service-config" : "plan-quality");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const feedback_items = feedbackService.getFeedbackItems();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const text = message.trim();
    if (!text) {
      setStatus("请先写下需要纠错的内容。");
      return;
    }
    const next = await feedbackService.submitFeedback({ type, targetType, targetId, message: text });
    setMessage("");
    setStatus(`已本地保存反馈，共 ${next.length} 条。登录并配置 Supabase 后可同步到 feedback_items。`);
  };

  return (
    <section className={`feedback-panel ${compact ? "feedback-panel-compact" : ""}`}>
      <div className="feedback-heading">
        <span>反馈 / 纠错</span>
        <strong>{feedback_items.length} 条本地记录</strong>
      </div>
      <form onSubmit={submit}>
        <label>
          <span>类型</span>
          <select value={type} onChange={(event) => setType(event.target.value as FeedbackType)}>
            {typeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label>
          <span>说明</span>
          <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={compact ? 3 : 4} placeholder="比如：这条路线绕路、地点营业状态需要复核、图片来源不清楚..." />
        </label>
        <button type="submit" className="ui-button ui-button-primary">
          <SendHorizonal size={16} />提交反馈
        </button>
      </form>
      {status && <p className="feedback-status" role="status">{status}</p>}
    </section>
  );
}
