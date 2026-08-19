import { FormEvent, useState } from "react";
import { Database, Search, ShieldCheck } from "lucide-react";
import PlaceCard from "../components/cards/PlaceCard";
import { poiSearchService, type HybridPlaceSearchResult } from "../services/poiSearchService";
import { useAppContext } from "../appContext";

export default function AdminPlacesPage() {
  const { onWishlist, onVisited } = useAppContext();
  const [query, setQuery] = useState("手作");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<HybridPlaceSearchResult>({ curated: [], poiCandidates: [] });

  const search = async (event?: FormEvent) => {
    event?.preventDefault();
    setLoading(true);
    setResult(await poiSearchService.search(query));
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <section className="editorial-section p-6">
        <div className="editorial-kicker">DATA DESK</div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-[var(--qn-ink)]">地点数据工作台</h1>
        <p className="mt-4 max-w-3xl leading-8 text-[var(--qn-body)]">
          上线版不直接吞下所有 POI。先用高德搜索扩展候选，再人工审核标签、图片来源、营业信息和路线价值。
        </p>
      </section>

      <section className="editorial-section p-5">
        <form onSubmit={search} className="grid gap-3 md:grid-cols-[1fr_auto]">
          <label className="ui-field">
            <span>搜索地点/玩法</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="手作、商场、小众打卡、展览..."
              aria-label="搜索地点"
              className="ui-input"
            />
          </label>
          <button className="ui-button ui-button-primary self-end">
            <Search className="mr-1 inline" size={16} />
            {loading ? "搜索中" : "搜索高德 + 精选库"}
          </button>
        </form>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <Info icon={Database} title="精选库" text="正式推荐只从审核后的 places 读取，保证内容质量。" />
        <Info icon={Search} title="高德候选" text="POI 搜索结果进入 poi_cache，可补坐标、附近点、营业状态。" />
        <Info icon={ShieldCheck} title="人工审核" text="图片来源、版权说明、是否适合约会/雨天等仍需人工判断。" />
      </div>

      <section>
        <div className="mb-3 flex items-end justify-between border-b border-[var(--qn-line)] pb-2">
          <div>
            <h2 className="text-xl font-bold text-[var(--qn-ink)]">已审核精选</h2>
            <p className="text-sm text-[var(--qn-muted)]">来自本地 seed 或 Supabase places。</p>
          </div>
          <span className="text-sm font-bold text-[var(--qn-info)]">{result.curated.length} 个</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {result.curated.map((place) => (
            <PlaceCard key={place.id} place={place} onWishlist={onWishlist} onVisited={onVisited} />
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between border-b border-[var(--qn-line)] pb-2">
          <div>
            <h2 className="text-xl font-bold text-[var(--qn-ink)]">高德候选</h2>
            <p className="text-sm text-[var(--qn-muted)]">只作为候选展示，不直接进入推荐池。</p>
          </div>
          <span className="text-sm font-bold text-[var(--qn-info)]">{result.poiCandidates.length} 个</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {result.poiCandidates.map((place) => (
            <PlaceCard key={place.id} place={place} onWishlist={onWishlist} onVisited={onVisited} />
          ))}
        </div>
        {!result.curated.length && !result.poiCandidates.length && (
          <div className="border border-dashed border-[var(--qn-line-strong)] bg-[var(--qn-surface)] p-8 text-center text-[var(--qn-muted)]">
            输入关键词后，可以看到精选库和高德候选的混合结果。
          </div>
        )}
      </section>
    </div>
  );
}

function Info({ icon: Icon, title, text }: { icon: typeof Database; title: string; text: string }) {
  return (
    <div className="editorial-section p-4">
      <Icon className="mb-3 text-[var(--qn-body)]" size={20} />
      <p className="font-bold text-[var(--qn-ink)]">{title}</p>
      <p className="mt-2 text-sm leading-6 text-[var(--qn-muted)]">{text}</p>
    </div>
  );
}
