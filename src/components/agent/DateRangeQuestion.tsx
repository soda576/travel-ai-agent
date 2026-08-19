import { useMemo, useState } from "react";
import type { AgentQuestion } from "../../types/agent";
import { calendarDays, isPastDate, todayLocalDate } from "../../services/dateRangeService";

type DateRangeQuestionProps = {
  question: AgentQuestion;
  disabled?: boolean;
  onSelect: (startDate: string, endDate: string) => void;
};

export default function DateRangeQuestion({ question, disabled = false, onSelect }: DateRangeQuestionProps) {
  const today = todayLocalDate();
  const initial = new Date(`${today}T12:00:00`);
  const [monthCursor, setMonthCursor] = useState(new Date(initial.getFullYear(), initial.getMonth(), 1));
  const [startDate, setStartDate] = useState<string>();
  const [endDate, setEndDate] = useState<string>();
  const days = useMemo(() => calendarDays(monthCursor.getFullYear(), monthCursor.getMonth() + 1), [monthCursor]);
  const leadingBlanks = days[0]?.weekday ?? 0;

  const selectDate = (date: string) => {
    if (disabled || isPastDate(date, today)) return;
    if (!startDate || endDate || date < startDate) {
      setStartDate(date);
      setEndDate(undefined);
      return;
    }
    setEndDate(date);
  };

  const moveMonth = (delta: number) => {
    setMonthCursor((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  };

  const confirm = () => {
    if (!startDate) return;
    onSelect(startDate, endDate ?? startDate);
  };

  return (
    <div className="space-y-3" data-testid="agent-question-dateRange">
      <p className="qn-question-prompt">{question.prompt}</p>
      <div className="rounded-xl border border-[var(--qn-line)] bg-[var(--qn-surface)] p-3">
        <div className="flex items-center justify-between gap-2">
          <button type="button" disabled={disabled} onClick={() => moveMonth(-1)} className="qn-composer-action" aria-label="上个月">‹</button>
          <div className="text-sm font-bold text-[var(--qn-ink)]">{monthCursor.getFullYear()} 年 {monthCursor.getMonth() + 1} 月</div>
          <button type="button" disabled={disabled} onClick={() => moveMonth(1)} className="qn-composer-action" aria-label="下个月">›</button>
        </div>
        <div className="mt-3">
          <div className="qn-date-grid">
            {['日', '一', '二', '三', '四', '五', '六'].map((label) => <span key={label} className="qn-date-weekday">{label}</span>)}
            {Array.from({ length: leadingBlanks }, (_, index) => <span key={`blank-${index}`} />)}
            {days.map(({ date, day }) => {
              const past = isPastDate(date, today);
              const selected = date === startDate || date === endDate;
              const inRange = Boolean(startDate && endDate && date > startDate && date < endDate);
              return (
                <button
                  key={date}
                  type="button"
                  disabled={disabled || past}
                  onClick={() => selectDate(date)}
                  aria-label={`选择日期 ${date}`}
                  data-testid={`agent-date-${date}`}
                  className={`qn-date-cell ${selected ? "qn-date-cell-selected" : inRange ? "qn-date-cell-range" : ""}`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--qn-muted)]">
        <span>{startDate ? `${startDate}${endDate ? ` 至 ${endDate}` : "（仅当天）"}` : "请选择开始日期"}</span>
        <button type="button" disabled={!startDate || disabled} onClick={confirm} className="ui-button ui-button-primary" style={{ minHeight: 36 }}>
          确认日期
        </button>
      </div>
    </div>
  );
}
