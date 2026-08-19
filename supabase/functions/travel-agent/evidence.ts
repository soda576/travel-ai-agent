import type { EvidenceItem } from "./contracts.ts";

type SearchArticle = {
  id?: unknown;
  title?: unknown;
  sourceUrl?: unknown;
  summary?: unknown;
  placeNames?: unknown;
};

const asText = (value: unknown, max = 500) => typeof value === "string" ? value.trim().slice(0, max) : "";
const isHttpUrl = (value: string) => /^https?:\/\//i.test(value);

export const isLowValueEvidence = (title: string, sourceUrl: string) =>
  /wikipedia\.org$|baike\.baidu\.com$|zdic\.net$|dict\.youdao\.com$|edu\.cn$|mooc|quizlet/i.test(sourceUrl)
  || /百科|词典|维基|语言学习|英语学习|课程|教程|教育平台/i.test(title);

export const articlesToEvidence = (articles: unknown[], provider: EvidenceItem["provider"], placeName: string): EvidenceItem[] => {
  const seen = new Set<string>();
  return articles.flatMap((raw, index) => {
    if (!raw || typeof raw !== "object") return [];
    const article = raw as SearchArticle;
    const title = asText(article.title, 160);
    const sourceUrl = asText(article.sourceUrl, 500);
    if (!title || !isHttpUrl(sourceUrl) || isLowValueEvidence(title, sourceUrl)) return [];
    const key = sourceUrl.toLowerCase();
    if (seen.has(key)) return [];
    seen.add(key);
    const related = Array.isArray(article.placeNames) ? article.placeNames.filter((name): name is string => typeof name === "string").slice(0, 5) : [placeName];
    return [{
      id: `evidence-${provider}-${index}-${key}`,
      provider,
      sourceType: /gov\.cn|beijing\.gov\.cn|museum|official/i.test(sourceUrl) ? "official" : "guide",
      title,
      summary: asText(article.summary, 500),
      sourceUrl,
      retrievedAt: new Date().toISOString(),
      claims: asText(article.summary, 500) ? [asText(article.summary, 500)] : [],
      relatedPlaceNames: related.length ? related : [placeName],
    } satisfies EvidenceItem];
  });
};
