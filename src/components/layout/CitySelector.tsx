import { X } from "lucide-react";
import type { SupportedCity } from "../../types/city";

type CitySelectorProps = {
  open: boolean;
  cities: SupportedCity[];
  onClose: () => void;
  onSelect: (cityId: string) => void;
};

export default function CitySelector({ open, cities, onClose, onSelect }: CitySelectorProps) {
  if (!open) return null;
  return (
    <div className="ui-modal-backdrop" onClick={onClose}>
      <section
        className="ui-modal max-w-lg"
        role="dialog"
        aria-modal="true"
        aria-label="切换城市"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between px-6 pt-5">
          <div>
            <h2 className="text-xl font-bold text-[var(--qn-ink)]">切换城市</h2>
            <p className="text-sm text-[var(--qn-muted)]">MVP 先开放北京，更多城市正在路上。</p>
          </div>
          <button onClick={onClose} className="ui-modal-close" aria-label="关闭城市选择">
            <X size={18} />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 px-6 pb-6 sm:grid-cols-3">
          {cities.map((city) => (
            <button
              key={city.id}
              onClick={() => onSelect(city.id)}
              className={`qn-confirm-row ${city.isEnabled ? "" : "opacity-55"}`}
            >
              <span>
                <span className="block font-bold text-[var(--qn-ink)]">{city.name}</span>
                <span className="block text-[11px] text-[var(--qn-muted)]">{city.isEnabled ? "已开放" : "即将支持"}</span>
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
