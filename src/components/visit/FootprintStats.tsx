import { CalendarDays, Heart, MapPinned, Sparkles } from "lucide-react";
import type { Place } from "../../types/place";
import type { UserVisitRecord, WishlistItem } from "../../types/user";

export default function FootprintStats({ visits, wishlist, places }: { visits: UserVisitRecord[]; wishlist: WishlistItem[]; places: Place[] }) {
  const visitedPlaces = visits.map((visit) => places.find((place) => place.id === visit.placeId)).filter(Boolean) as Place[];
  const districts = new Set(visitedPlaces.map((place) => place.district));
  const topCategory = visitedPlaces.flatMap((place) => place.categories)[0] ?? "还没开始";
  const stats = [
    { label: "已去过", value: visits.length, icon: MapPinned },
    { label: "想去清单", value: wishlist.length, icon: Heart },
    { label: "去过城区", value: districts.size, icon: Sparkles },
    { label: "本月出门", value: visits.filter((visit) => visit.visitedAt.slice(0, 7) === new Date().toISOString().slice(0, 7)).length, icon: CalendarDays },
  ];
  return (
    <section className="footprint-stats">
      {stats.map(({ label, value, icon: Icon }) => (
        <div key={label} className="footprint-stat">
          <Icon size={20} />
          <div>
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        </div>
      ))}
      <div className="footprint-preference">
        <span>最常去的玩法</span>
        <strong>{topCategory}</strong>
      </div>
    </section>
  );
}
