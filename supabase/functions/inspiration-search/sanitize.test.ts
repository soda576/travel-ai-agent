import { describe, expect, it } from "vitest";
import { MAX_INSPIRATION_SUMMARY_LENGTH, dedupeArticles, isLowValueInspirationResult, sanitizeSearchResults, sanitizeTavilyResults } from "./sanitize";

it("keeps only safe, unique search articles", () => {
  const articles = sanitizeSearchResults([
    null,
    "not-a-result",
    { title: "南锣鼓巷攻略", link: "https://example.com/a", snippet: "路线" },
    { title: "重复", link: "https://example.com/a", snippet: "重复" },
    { title: "unsafe", link: "javascript:alert(1)", snippet: "x" },
  ]);

  expect(dedupeArticles(articles)).toHaveLength(1);
});

it("normalizes Tavily records through the shared sanitizer", () => {
  const articles = sanitizeSearchResults([
    { title: "南锣鼓巷游玩攻略", url: "https://example.com/nanluo", content: "路线" },
  ], "南锣鼓巷");

  expect(articles[0]).toMatchObject({
    sourceUrl: "https://example.com/nanluo",
    placeNames: ["南锣鼓巷"],
  });
});

describe("sanitizeTavilyResults", () => {
  it("only returns safe HTTP(S) sources and caps public summaries", () => {
    const articles = sanitizeTavilyResults([
      { title: "  南锣鼓巷游玩攻略  ", url: "https://example.com/nanluo", content: "旅".repeat(MAX_INSPIRATION_SUMMARY_LENGTH + 40) },
      { title: "Bad link", url: "javascript:alert(1)", content: "unsafe" },
      { title: "Missing link", content: "ignored" },
    ], "南锣鼓巷");

    expect(articles).toHaveLength(1);
    expect(articles[0]).toMatchObject({
      title: "南锣鼓巷游玩攻略",
      sourceUrl: "https://example.com/nanluo",
      placeNames: ["南锣鼓巷"],
    });
    expect(articles[0]?.summary).toHaveLength(MAX_INSPIRATION_SUMMARY_LENGTH);
  });
});

it("filters encyclopedias, dictionaries, and education results from exploration", () => {
  const articles = sanitizeSearchResults([
    { title: "故宫百科", link: "https://baike.baidu.com/item/故宫", snippet: "百科" },
    { title: "故宫周末游玩攻略", link: "https://travel.example.test/forbidden-city", snippet: "路线" },
  ]);

  expect(articles).toHaveLength(1);
  expect(isLowValueInspirationResult("北京词典", "https://dict.youdao.com/result")).toBe(true);
  expect(articles[0]?.sourceUrl).toBe("https://travel.example.test/forbidden-city");
});
