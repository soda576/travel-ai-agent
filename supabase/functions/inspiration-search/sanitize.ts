export const MAX_INSPIRATION_SUMMARY_LENGTH = 500;

type SearchResult = {
  title?: unknown;
  link?: unknown;
  snippet?: unknown;
  url?: unknown;
  content?: unknown;
};

const tones = ["mint", "water", "paper", "peach", "sky"];

const text = (value: unknown) => typeof value === "string" ? value.trim() : "";

const isHttpUrl = (value: string) => {
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
};

export const isLowValueInspirationResult = (title: string, sourceUrl: string) => {
  const normalizedTitle = title.toLowerCase();
  let hostname = "";
  try {
    hostname = new URL(sourceUrl).hostname.toLowerCase();
  } catch {
    return true;
  }
  return /wikipedia\.org$|baike\.baidu\.com$|zdic\.net$|dict\.youdao\.com$|edu\.cn$|mooc|quizlet/.test(hostname)
    || /百科|词典|维基|语言学习|英语学习|课程|教程|教育平台/.test(normalizedTitle);
};

export const sanitizeSearchResults = (results: unknown, placeName?: string) => {
  if (!Array.isArray(results)) return [];

  return results.flatMap((raw, index) => {
    if (!raw || typeof raw !== "object") return [];
    const item = raw as SearchResult;
    const title = text(item.title) || text(placeName) || "公开攻略";
    const sourceUrl = text(item.link) || text(item.url);
    if (!title || !isHttpUrl(sourceUrl)) return [];
    if (isLowValueInspirationResult(title, sourceUrl)) return [];

    return [{
      id: `search-${index}-${sourceUrl}`,
      title: title.slice(0, 160),
      source: "网页",
      sourceUrl,
      summary: (text(item.snippet) || text(item.content)).slice(0, MAX_INSPIRATION_SUMMARY_LENGTH),
      placeNames: placeName ? [placeName] : [],
      tags: [],
      imageTone: tones[index % tones.length],
      rightsNote: "来自公开网页摘要",
    }];
  });
};

export const dedupeArticles = <T extends { sourceUrl: string }>(articles: T[]) => {
  const seen = new Set<string>();
  return articles.filter((article) => {
    const key = article.sourceUrl.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

export const sanitizeTavilyResults = (results: unknown, placeName?: string) =>
  sanitizeSearchResults(results, placeName);
