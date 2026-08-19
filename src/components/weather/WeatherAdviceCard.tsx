import { CloudRain, SunMedium, Umbrella } from "lucide-react";
import type { WeatherInfo } from "../../types/weather";

export default function WeatherAdviceCard({ weather, riskText }: { weather: WeatherInfo; riskText?: string }) {
  const Icon = weather.needUmbrella ? Umbrella : weather.isOutdoorFriendly ? SunMedium : CloudRain;
  return (
    <section className="ui-panel p-5">
      <div className="mb-4 flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-lg bg-[var(--qn-surface-muted)] text-[var(--qn-body)]">
          <Icon size={22} />
        </div>
        <div>
          <h3 className="text-base font-bold text-[var(--qn-ink)]">天气建议</h3>
          <p className="text-sm text-[var(--qn-muted)]">
            {weather.description} · {weather.minTemperatureC}-{weather.maxTemperatureC}°C · 空气{weather.airQuality}
          </p>
        </div>
      </div>
      <p className="leading-7 text-[var(--qn-body)]">{riskText ?? weather.advice}</p>
      {riskText && (
        <div className="mt-4 flex gap-2">
          <button className="ui-button ui-button-ghost">切换室内路线</button>
          <button className="ui-button ui-button-secondary">使用原路线</button>
        </div>
      )}
    </section>
  );
}
