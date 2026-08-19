import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import type { InspirationArticle } from "../../types/inspirationSearch";
import { inspirationSearchService } from "../../services/inspirationSearchService";
import { placeService } from "../../services/placeService";
import InspirationCard from "./InspirationCard";
import ExploreMapWorkbench from "./ExploreMapWorkbench";
import { cities } from "../../data/cities";

type InspirationFeedProps = {
  cityId: string;
};

const filterCategories = ["全部", "Citywalk", "咖啡", "展览", "雨天", "胡同街区", "亲子", "小众"];

export default function InspirationFeed({ cityId }: InspirationFeedProps) {
  const cityName = cities.find((city) => city.id === cityId)?.name || cityId;
  const defaultQuery = `${cityName} 周末游玩攻略`;
  const [query, setQuery] = useState(defaultQuery);
  const [activeCategory, setActiveCategory] = useState("全部");
  const [articles, setArticles] = useState<InspirationArticle[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchInspirations = async (searchTerm: string, category: string) => {
    setLoading(true);
    try {
      const fullQuery = category === "全部"
        ? (searchTerm.trim() || defaultQuery)
        : `${searchTerm.trim() || defaultQuery} ${category}`.trim();
      const results = await inspirationSearchService.search({ query: fullQuery, cityId });
      setArticles(results);
    } catch {
      setArticles([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setQuery(defaultQuery);
    void fetchInspirations(defaultQuery, activeCategory);
  }, [cityId, activeCategory, defaultQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchInspirations(query, activeCategory);
  };

  return (
    <div className="space-y-6">
      {/* Search & Filter Bar */}
      <div className="space-y-3">
        <form onSubmit={handleSearchSubmit} className="relative">
          <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-[var(--qn-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索灵感主题、景点、咖啡馆或城市…"
            aria-label="灵感搜索"
            className="ui-input w-full pl-12 pr-24"
          />
          <button
            type="submit"
            className="ui-button ui-button-primary absolute right-2 top-1/2 -translate-y-1/2"
            style={{ minHeight: 36 }}
          >
            搜索
          </button>
        </form>

        {/* Category Chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {filterCategories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              aria-pressed={activeCategory === cat}
              className={`chip ${activeCategory === cat ? "chip-active" : ""}`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Inspiration Cards Grid */}
      {loading ? (
        <div className="py-12 text-center text-xs text-[var(--qn-muted)] space-y-2">
          <p>正在拉取最新合规灵感推荐…</p>
        </div>
      ) : articles.length === 0 ? (
        <div className="py-12 text-center text-xs text-[var(--qn-muted)] space-y-1 bg-[var(--qn-surface)] rounded-xl border border-[var(--qn-line)]">
          <p className="font-bold text-sm text-[var(--qn-ink)]">未找到匹配的灵感</p>
          <p>尝试更换搜索词或选择其他分类偏好</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {articles.map((article) => (
              <InspirationCard key={article.id} article={article} />
            ))}
          </div>

          <ExploreMapWorkbench places={placeService.searchPlaces(query === defaultQuery ? (activeCategory === "全部" ? "" : activeCategory) : query, cityId).slice(0, 15)} />
        </div>
      )}
    </div>
  );
}
