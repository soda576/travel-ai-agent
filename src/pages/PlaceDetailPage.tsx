import { Link, useParams } from "react-router-dom";
import { CalendarCheck, Clock, Heart, Image, MapPin, Navigation, ShieldCheck, WalletCards } from "lucide-react";
import PlaceCard from "../components/cards/PlaceCard";
import FeedbackPanel from "../components/feedback/FeedbackPanel";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import Panel from "../components/ui/Panel";
import { placeService } from "../services/placeService";
import { dataGovernanceService } from "../services/dataGovernanceService";
import { useAppContext } from "../appContext";

export default function PlaceDetailPage() {
  const { placeId } = useParams();
  const { wishlist, visits, onWishlist, onVisited } = useAppContext();
  const place = placeId ? placeService.getPlace(placeId) : undefined;

  if (!place) {
    return (
      <div className="content-container">
        <EmptyState
          icon={<MapPin size={24} />}
          title="没有找到这个地方"
          description="地点可能已下线，或链接已经失效。可以回到规划入口重新搜索。"
          action={<Link to="/plan" className="ui-button ui-button-primary">重新规划</Link>}
        />
      </div>
    );
  }

  const nearby = placeService.nearbyPlaces(place);
  const isWishlisted = wishlist.some((item) => item.placeId === place.id);
  const isVisited = visits.some((item) => item.placeId === place.id);
  const visitNotes = visits.filter((visit) => visit.placeId === place.id);
  const audit = dataGovernanceService.getAuditBadge(place);

  return (
    <div className="workspace-wide-page place-detail-page">
      <div className="place-detail-layout lg:grid lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-6 items-start">
        {/* Main column */}
        <div className="space-y-6 min-w-0">
          <header className="place-detail-hero">
            <span className="page-eyebrow">{place.district} · {place.categories.join(" / ")}</span>
            <h1 className="text-3xl font-bold text-[var(--qn-ink)] mt-2">{place.name}</h1>
            <p className="mt-2 text-sm leading-6 text-[var(--qn-body)]">{place.description}</p>
            <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-[var(--qn-muted)]">
              <span className="ui-badge">{place.address || "地址信息以现场为准"}</span>
              {Number.isFinite(place.lat) && Number.isFinite(place.lng) ? (
                <span className="ui-badge">真实坐标可用</span>
              ) : (
                <span className="ui-badge ui-badge-warning">暂无可核验坐标</span>
              )}
              <span className={`ui-badge ${place.curationStatus === "curated" ? "ui-badge-success" : "ui-badge-warning"}`}>{audit.badgeText}</span>
            </div>
          </header>

          <div className="place-detail-grid space-y-6">
            <Panel>
              <div className="section-heading"><MapPin size={18} /><h2>地点信息</h2></div>
              <div className="place-info-grid">
                <Info icon={MapPin} label="所属城市/区域" value={`北京 · ${place.district}`} />
                <Info icon={Clock} label="预计时长" value={`${place.estimatedDurationHours} 小时`} />
                <Info icon={WalletCards} label="预计花费" value={place.estimatedCostText} />
                <Info icon={CalendarCheck} label="开放/预约" value={`${place.openingHoursText} · ${place.reservationRequired ? "建议预约" : "不强制预约"}`} />
                <Info icon={ShieldCheck} label="复核状态" value={`${audit.badgeText}${place.lastVerifiedAt ? ` · ${place.lastVerifiedAt}` : ""}`} />
                <Info icon={Image} label="数据与署名" value={audit.attributionText} />
              </div>
              <div className="place-detail-tags">
                {[...place.tags, ...place.suitableWeather, ...place.suitableTime].slice(0, 12).map((tag) => (
                  <span key={tag} className="chip">{tag}</span>
                ))}
              </div>
            </Panel>

            <Panel>
              <div className="section-heading"><MapPin size={18} /><h2>为什么值得去</h2></div>
              <p className="place-recommendation">{place.recommendation}</p>
              <dl className="place-fit-list">
                <div><dt>适合天气</dt><dd>{place.suitableWeather.join(" / ")}</dd></div>
                <div><dt>适合人群</dt><dd>{place.bestFor.join(" / ")}</dd></div>
                <div><dt>第二站</dt><dd>{place.secondStopNote ?? "按当天路线和营业状态二次确认。"}</dd></div>
              </dl>
            </Panel>
          </div>

          <section className="place-nearby">
            <div className="section-heading"><MapPin size={18} /><h2>附近顺路点</h2></div>
            {nearby.length ? (
              <div className="place-grid">
                {nearby.map((item) => (
                  <PlaceCard
                    key={item.id}
                    place={item}
                    wishlisted={wishlist.some((wish) => wish.placeId === item.id)}
                    visited={visits.some((visit) => visit.placeId === item.id)}
                    onWishlist={onWishlist}
                    onVisited={onVisited}
                  />
                ))}
              </div>
            ) : (
              <EmptyState title="附近推荐正在整理" description="可以先生成攻略，系统会根据路线和当天营业状态补充第二站。" />
            )}
          </section>

          <Panel className="place-notes">
            <div className="section-heading"><Image size={18} /><h2>用户笔记与照片</h2></div>
            {visitNotes.length ? (
              visitNotes.map((visit) => (
                <article key={visit.id} className="place-note">
                  <strong>{visit.visitedAt} · {visit.rating ?? 5} 星</strong>
                  <p>{visit.note || "这次还没写文字记录。"}</p>
                  {!!visit.photoUrls?.length && (
                    <div className="footprint-photos">
                      {visit.photoUrls.map((url) => <img key={url} src={url} alt="足迹照片" />)}
                    </div>
                  )}
                </article>
              ))
            ) : (
              <p className="place-notes-empty">去过以后，你的照片和文字会在这里变成轻量旅行日记。</p>
            )}
          </Panel>

          <FeedbackPanel targetType="place" targetId={place.id} />
        </div>

        {/* Sticky actions column */}
        <aside className="place-detail-actions space-y-3 lg:sticky lg:top-24">
          <Panel className="p-4 space-y-3">
            <p className="text-sm font-bold text-[var(--qn-ink)]">{place.name}</p>
            <Button onClick={() => onWishlist(place)} variant={isWishlisted ? "destructive" : "primary"} icon={<Heart size={16} />} fullWidth>
              {isWishlisted ? "已在想去清单" : "加入想去"}
            </Button>
            <Button onClick={() => onVisited(place)} variant="secondary" icon={<Navigation size={16} />} fullWidth>
              {isVisited ? "补充记录" : "标记去过"}
            </Button>
            <Link to={`/planner?place=${place.id}`} className="ui-button ui-button-ghost w-full">生成攻略</Link>
            <div className="pt-2 border-t border-[var(--qn-line)] text-[11px] text-[var(--qn-muted)] space-y-1">
              <p>来源：{audit.attributionText}</p>
              <p>坐标：{Number.isFinite(place.lat) && Number.isFinite(place.lng) ? `${Number(place.lat).toFixed(4)}, ${Number(place.lng).toFixed(4)}` : "暂无可核验坐标"}</p>
            </div>
          </Panel>
        </aside>
      </div>
    </div>
  );
}

function Info({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  return (
    <div className="place-info">
      <Icon size={18} />
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
