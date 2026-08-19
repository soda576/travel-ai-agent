import { CalendarDays, ChevronLeft, ChevronRight, MapPin, Route, Search } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ExploreMapPanel from "../components/explore/ExploreMapPanel";
import FootprintStats from "../components/visit/FootprintStats";
import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import { useAppContext } from "../appContext";
import { buildMonthCalendar, filterVisitsForDate } from "../services/footprintCalendarService";
import { placeService } from "../services/placeService";
import type { Place } from "../types/place";

const weekdayLabels = ["一", "二", "三", "四", "五", "六", "日"];

export default function FootprintPage() {
  const { city, visits, wishlist } = useAppContext();
  const [query, setQuery] = useState("");
  const [selectedPlace, setSelectedPlace] = useState<Place>();
  const [selectedDate, setSelectedDate] = useState<string>();
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const places = useMemo(() => placeService.listPlaces(city.id), [city.id]);
  const visitedPlaces = useMemo(() => {
    const seen = new Set<string>();
    return visits
      .map((visit) => places.find((place) => place.id === visit.placeId))
      .filter((place): place is Place => Boolean(place))
      .filter((place) => {
        if (seen.has(place.id)) return false;
        seen.add(place.id);
        return true;
      });
  }, [places, visits]);
  const searchResults = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return visitedPlaces;
    return places
      .filter((place) => `${place.name}${place.district}${place.tags.join("")}`.toLowerCase().includes(keyword))
      .slice(0, 8);
  }, [places, query, visitedPlaces]);
  const calendarDays = useMemo(
    () => buildMonthCalendar(monthCursor.getFullYear(), monthCursor.getMonth()),
    [monthCursor],
  );
  const monthPrefix = `${monthCursor.getFullYear()}-${String(monthCursor.getMonth() + 1).padStart(2, "0")}`;
  const monthVisitDates = useMemo(
    () => new Set(visits.filter((visit) => visit.visitedAt.startsWith(monthPrefix)).map((visit) => visit.visitedAt.slice(0, 10))),
    [monthPrefix, visits],
  );
  const timelineVisits = useMemo(() => {
    const filtered = selectedDate ? filterVisitsForDate(visits, selectedDate) : visits;
    return [...filtered].sort((left, right) => right.visitedAt.localeCompare(left.visitedAt));
  }, [selectedDate, visits]);
  const monthLabel = new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "long" }).format(monthCursor);

  const moveMonth = (offset: number) => {
    setMonthCursor((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
    setSelectedDate(undefined);
  };
  const selectPlace = useCallback((place: Place) => setSelectedPlace(place), []);

  return (
    <div className="content-container">
      <PageHeader eyebrow="个人旅程" title="我的游玩足迹" />

      <FootprintStats visits={visits} wishlist={wishlist} places={places} />

      <Panel className="footprint-map-panel">
        <div className="footprint-map-toolbar">
          <div className="section-heading">
            <MapPin size={20} />
            <h2>游玩地图</h2>
          </div>
          <label className="footprint-search">
            <Search size={17} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索地点" />
          </label>
        </div>
        <ExploreMapPanel
          city={city}
          places={visitedPlaces}
          visits={visits}
          selectedPlace={selectedPlace}
          onSelectPlace={selectPlace}
        />
        <div className="footprint-search-results">
          {searchResults.length ? searchResults.map((place) => (
            <button key={place.id} type="button" onClick={() => selectPlace(place)} className="footprint-search-result-button">
              {place.name}
            </button>
          )) : <span className="text-sm text-[var(--qn-muted)]">没有找到匹配地点</span>}
        </div>
      </Panel>

      <div className="footprint-layout">
        <Panel className="footprint-timeline">
          <div className="section-heading">
            <Route size={20} />
            <h2>{selectedDate ? `${selectedDate} 的足迹` : "时间轴"}</h2>
          </div>
          {timelineVisits.length ? (
            <div className="footprint-entry-list">
              {timelineVisits.map((visit) => {
                const place = placeService.getPlace(visit.placeId);
                return (
                  <article key={visit.id} className="footprint-entry">
                    <time>{visit.visitedAt.slice(0, 10)}</time>
                    <div>
                      <p>{visit.companion ?? "周末出发"}</p>
                      <h3>{place?.name ?? "未知地点"}</h3>
                      {visit.note && <span>{visit.note}</span>}
                      {!!visit.photoUrls?.length && (
                        <div className="footprint-photos">
                          {visit.photoUrls.map((url) => <img key={url} src={url} alt={`${place?.name ?? "足迹"}照片`} />)}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="footprint-empty">
              <span className="empty-state-icon"><MapPin size={23} /></span>
              <div>
                <h3>{selectedDate ? "这一天还没有足迹" : "暂无足迹"}</h3>
                <p>{selectedDate ? "换一个日期，或完成一张行程单来记录出发。" : "完成行程后，地点会自动出现在这里。"}</p>
              </div>
              <div className="footprint-empty-actions">
                <Link to="/plan" className="ui-button ui-button-secondary">
                  开始规划
                </Link>
              </div>
            </div>
          )}
        </Panel>

        <aside className="footprint-aside">
          <Panel>
            <div className="section-heading footprint-calendar-heading">
              <div className="section-heading-title">
                <CalendarDays size={20} />
                <h2>日历视图</h2>
              </div>
              <div className="footprint-calendar-controls">
                <button type="button" onClick={() => moveMonth(-1)} aria-label="上个月"><ChevronLeft size={16} /></button>
                <strong>{monthLabel}</strong>
                <button type="button" onClick={() => moveMonth(1)} aria-label="下个月"><ChevronRight size={16} /></button>
              </div>
            </div>
            <div className="footprint-calendar-weekdays" aria-hidden="true">
              {weekdayLabels.map((label) => <span key={label}>{label}</span>)}
            </div>
            <div className="footprint-calendar" aria-label={`${monthLabel}足迹日历`}>
              {calendarDays.map((day, index) => day ? (
                <button
                  key={day.date}
                  type="button"
                  className={`${monthVisitDates.has(day.date) ? "active" : ""} ${selectedDate === day.date ? "selected" : ""}`.trim()}
                  onClick={() => setSelectedDate((current) => current === day.date ? undefined : day.date)}
                  aria-label={`筛选 ${day.date}`}
                  aria-pressed={selectedDate === day.date}
                >
                  {day.day}
                </button>
              ) : <span key={`empty-${index}`} aria-hidden="true" />)}
            </div>
            {selectedDate && (
              <button type="button" className="mt-3 text-xs font-bold text-[var(--qn-info)]" onClick={() => setSelectedDate(undefined)}>
                清除日期筛选
              </button>
            )}
          </Panel>
        </aside>
      </div>
    </div>
  );
}
