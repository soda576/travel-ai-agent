import { Camera, Coffee, MapPin, Route, Sparkles, Utensils } from "lucide-react";
import type { TimelineItem } from "../../types/route";

const icons = { MapPin, Sparkles, Camera, Coffee, Route, Utensils };

export default function RouteTimeline({ items }: { items: TimelineItem[] }) {
  return (
    <div className="space-y-3">
      {items.map((item) => {
        const Icon = icons[item.icon as keyof typeof icons] ?? Sparkles;
        return (
          <div key={`${item.time}-${item.title}`} className="grid grid-cols-[4.5rem_1fr] gap-3">
            <div className="pt-3 text-sm font-bold text-[var(--qn-muted)]">{item.time}</div>
            <div className="relative border-l-2 border-[var(--qn-line-strong)] bg-[var(--qn-surface)] p-4 rounded-r-lg">
              <div className="absolute -left-5 top-4 grid h-8 w-8 place-items-center bg-[var(--qn-ink)] text-[var(--qn-canvas)] rounded-lg">
                <Icon size={16} />
              </div>
              <p className="font-bold text-[var(--qn-ink)]">{item.title}</p>
              <p className="mt-1 text-sm leading-6 text-[var(--qn-body)]">{item.description}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
