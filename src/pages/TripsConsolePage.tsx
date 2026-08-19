import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { BookmarkPlus } from "lucide-react";
import type { Trip, TripItem } from "../types/trip";
import { tripService } from "../services/tripService";
import TripCard from "../components/trip/TripCard";
import TripDetailView from "../components/trip/TripDetailView";
import PageHeader from "../components/ui/PageHeader";

type FilterStatus = "all" | "planning" | "completed";

export default function TripsConsolePage() {
  const { id: routeId } = useParams();
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTrip, setSelectedTrip] = useState<Trip | undefined>();
  const [selectedItems, setSelectedItems] = useState<TripItem[]>([]);

  const loadData = () => {
    const list = tripService.list();
    setTrips(list);

    if (routeId || selectedTrip) {
      const targetId = routeId || selectedTrip?.id;
      const found = list.find((t) => t.id === targetId);
      if (found) {
        setSelectedTrip(found);
        setSelectedItems(tripService.getItems(found.id));
      }
    }
  };

  useEffect(() => {
    loadData();
    void import("../services/cloudSyncService").then(({ cloudSyncService }) => {
      void cloudSyncService.pullAndMergeWorkspace().then((res) => {
        if (res.mergedTripsCount > 0) {
          loadData();
        }
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeId]);

  const handleSelectTrip = (trip: Trip) => {
    setSelectedTrip(trip);
    setSelectedItems(tripService.getItems(trip.id));
  };

  const filteredTrips = trips.filter((trip) => {
    if (filter === "planning") return trip.status !== "completed";
    if (filter === "completed") return trip.status === "completed";
    return true;
  });

  if (selectedTrip) {
    return (
      <TripDetailView
        trip={selectedTrip}
        items={selectedItems}
        onBack={() => {
          setSelectedTrip(undefined);
          loadData();
        }}
        onUpdate={loadData}
      />
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="我的行程单"
        description="查看与管理从 Agent 对话中保存的可执行行程单，打卡节点并追踪完成度"
        action={
          <div className="ui-segmented" role="group" aria-label="行程筛选">
            {(["all", "planning", "completed"] as const).map((status) => {
              const labels: Record<FilterStatus, string> = {
                all: "全部",
                planning: "进行中",
                completed: "已完成",
              };
              return (
                <button
                  key={status}
                  onClick={() => setFilter(status)}
                  aria-pressed={filter === status}
                  className={filter === status ? "active" : ""}
                >
                  {labels[status]}
                </button>
              );
            })}
          </div>
        }
      />

      {filteredTrips.length === 0 ? (
        <div className="py-16 text-center text-xs text-[var(--qn-muted)] space-y-2 bg-[var(--qn-surface)] rounded-xl border border-[var(--qn-line)]">
          <BookmarkPlus className="w-8 h-8 text-[var(--qn-muted)] mx-auto" />
          <p className="font-bold text-sm text-[var(--qn-ink)]">暂无对应的行程单</p>
          <p>去 Agent 对话页开启第一次对话，并将满意方案保存至行程单</p>
        </div>
      ) : (
        <div className="bg-[var(--qn-surface)] rounded-xl border border-[var(--qn-line)] divide-y divide-[var(--qn-line)]">
          {filteredTrips.map((trip) => {
            const items = tripService.getItems(trip.id);
            const completionRate = tripService.calculateProgress(items);

            return (
              <TripCard
                key={trip.id}
                trip={trip}
                completionRate={completionRate}
                onClick={() => handleSelectTrip(trip)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
