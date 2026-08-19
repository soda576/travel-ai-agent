export type InspirationArticle = {
  id: string;
  title: string;
  source: "小红书" | "公众号" | "网页" | "用户导入" | "本地规划";
  sourceUrl?: string;
  author?: string;
  summary: string;
  placeNames: string[];
  tags: string[];
  imageUrl?: string;
  imageTone: "mint" | "water" | "paper" | "peach" | "sky";
  rightsNote: string;
};
