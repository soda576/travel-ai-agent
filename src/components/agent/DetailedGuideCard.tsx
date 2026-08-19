import { useState } from "react";
import type { DetailedGuide } from "../../types/detailedGuide";
import { partySizeLabel, transportModeLabel } from "../../services/planningLabelService";

type DetailedGuideCardProps = { guide: DetailedGuide };

const WeatherSummary = ({ weather }: { weather: DetailedGuide["days"][number]["weather"] }) => {
  const verifiedWeather = weather.weather;
  const description = weather.description ?? verifiedWeather?.description;
  const minTemperatureC = weather.minTemperatureC ?? verifiedWeather?.minTemperatureC;
  const maxTemperatureC = weather.maxTemperatureC ?? verifiedWeather?.maxTemperatureC;
  const hasTemperatureRange = Number.isFinite(minTemperatureC) && Number.isFinite(maxTemperatureC);

  if (weather.status !== "available" || !description) {
    return (
      <div
        className="rounded-lg border border-[color-mix(in_srgb,var(--qn-warning)_45%,transparent)] bg-[color-mix(in_srgb,var(--qn-warning)_8%,var(--qn-surface))] p-3 text-xs"
        data-testid="guide-weather-unavailable"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="text-[var(--qn-warning)]">暂未覆盖该日期</strong>
          <span className="rounded-md px-2 py-1 text-[11px] font-bold text-[var(--qn-warning)]">未使用当前天气替代</span>
        </div>
        <p className="mt-1.5 leading-5 text-[var(--qn-body)]">{weather.advice}</p>
      </div>
    );
  }

  return (
    <div
      className="rounded-lg border border-[var(--qn-line)] bg-[var(--qn-surface-muted)] p-3 text-xs"
      data-testid="guide-weather-available"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <strong className="text-sm text-[var(--qn-ink)]">{description}</strong>
          {hasTemperatureRange && <span className="font-bold text-[var(--qn-info)]">{minTemperatureC}–{maxTemperatureC}°C</span>}
        </div>
        <span className="ui-badge ui-badge-info">{weather.source === "amap" ? "高德天气" : "规则建议"}</span>
      </div>
      <p className="mt-1.5 leading-5 text-[var(--qn-body)]">{weather.advice}</p>
    </div>
  );
};

export default function DetailedGuideCard({ guide }: DetailedGuideCardProps) {
  const [openDay, setOpenDay] = useState(0);
  return (
    <div className="qn-guide-doc" data-testid="detailed-guide-card">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--qn-muted)]">详细攻略 · {guide.schemaVersion}</p>
        <p className="mt-2 text-sm leading-6 text-[var(--qn-body)]">{guide.overview}</p>
      </div>

      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
        <div className="qn-confirm-row" style={{ cursor: "default" }}><span className="text-[var(--qn-muted)]">日期</span><strong className="ml-auto">{guide.confirmedInputs.startDate} 至 {guide.confirmedInputs.endDate}</strong></div>
        <div className="qn-confirm-row" style={{ cursor: "default" }}><span className="text-[var(--qn-muted)]">出发</span><strong className="ml-auto">{guide.confirmedInputs.origin}</strong></div>
        <div className="qn-confirm-row" style={{ cursor: "default" }}><span className="text-[var(--qn-muted)]">人数</span><strong className="ml-auto">{partySizeLabel(guide.confirmedInputs.partySize)}</strong></div>
        <div className="qn-confirm-row" style={{ cursor: "default" }}><span className="text-[var(--qn-muted)]">交通</span><strong className="ml-auto">{transportModeLabel(guide.confirmedInputs.transportMode)}</strong></div>
      </div>

      <section className="qn-guide-section">
        <h4>出发前预约清单</h4>
        <ul>{guide.reservationChecklist.map((item) => <li key={item}>{item}</li>)}</ul>
      </section>

      <section className="qn-guide-section">
        <h4>分日时间轴</h4>
        <div className="space-y-2">
          {guide.days.map((day, index) => (
            <div key={day.date} className="qn-guide-day">
              <button
                type="button"
                onClick={() => setOpenDay(openDay === index ? -1 : index)}
                className="qn-guide-day-toggle"
                aria-expanded={openDay === index}
              >
                <span>{day.date} · {day.title}</span>
                <span className="text-[var(--qn-muted)] font-normal">{openDay === index ? "收起" : "展开"}</span>
              </button>
              {openDay === index && (
                <div className="qn-guide-day-body">
                  <WeatherSummary weather={day.weather} />
                  <div className="space-y-3">
                    {day.segments.map((segment) => (
                      <div key={`${day.date}-${segment.startTime}-${segment.title}`} className="qn-guide-segment">
                        <strong>{segment.startTime} · {segment.title}</strong>
                        <p>{segment.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
        <section className="qn-guide-section"><h4>预算拆分</h4><ul>{guide.budgetBreakdown.map((item) => <li key={item.label}>{item.label}：{item.amountText}</li>)}</ul></section>
        <section className="qn-guide-section"><h4>天气 / 拥挤备选</h4><ul>{guide.alternatives.map((item) => <li key={item}>• {item}</li>)}</ul></section>
      </div>

      <section className="qn-guide-section"><h4>避坑提醒</h4><ul>{guide.pitfalls.map((item) => <li key={item}>• {item}</li>)}</ul></section>

      <p className="text-[11px] text-[var(--qn-muted)]">地图状态：{guide.map.state === "live" ? "高德实时路线" : guide.map.state === "estimated" ? "部分可核验" : "暂无可核验路线"} · {guide.map.note}</p>
    </div>
  );
}
