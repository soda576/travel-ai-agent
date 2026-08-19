import { Calendar, ChevronRight, Clock } from "lucide-react";
import type { Trip } from "../../types/trip";

type TripCardProps = {
  trip: Trip;
  completionRate: number;
  onClick: () => void;
};

export default function TripCard({ trip, completionRate, onClick }: TripCardProps) {
  const isCompleted = trip.status === "completed";

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick();
        }
      }}
      className="qn-history-item w-full !min-h-[64px] cursor-pointer"
      aria-label={`打开行程单 ${trip.title}`}
    >
      <span className="flex items-center gap-3 min-w-0 flex-1">
        <Calendar size={16} className="text-[var(--qn-muted)] shrink-0" />
        <span className="flex-1 min-w-0">
          <span className="block font-bold text-sm text-[var(--qn-ink)] truncate">{trip.title}</span>
          <span className="block text-[11px] text-[var(--qn-muted)]">{trip.startDate || "近期出行"}</span>
        </span>
        <span className={`ui-badge ${isCompleted ? "ui-badge-success" : ""}`}>{isCompleted ? "已完成" : "进行中"}</span>
        <span className="flex items-center gap-1 text-[11px] text-[var(--qn-muted)] shrink-0">
          <Clock size={12} />
          {completionRate}%
        </span>
        <ChevronRight size={14} className="text-[var(--qn-muted)] shrink-0" />
      </span>
    </div>
  );
}
