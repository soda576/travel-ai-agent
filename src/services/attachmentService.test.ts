import { beforeEach, describe, expect, it } from "vitest";
import { attachmentService } from "./attachmentService";

describe("attachmentService", () => {
  beforeEach(() => {
    attachmentService._resetMemoryStore();
  });

  it("validates files by MIME type and size limit (max 5MB)", () => {
    const validTxt = new File(["sample travel guide text"], "guide.txt", { type: "text/plain" });
    expect(attachmentService.validateFile(validTxt).ok).toBe(true);

    const validJpg = new File(["fake image content"], "photo.jpg", { type: "image/jpeg" });
    expect(attachmentService.validateFile(validJpg).ok).toBe(true);

    const invalidType = new File(["bin"], "script.sh", { type: "application/x-sh" });
    expect(attachmentService.validateFile(invalidType).ok).toBe(false);
    expect(attachmentService.validateFile(invalidType).error).toContain("不支持");

    const hugeFile = new File([new ArrayBuffer(6 * 1024 * 1024)], "large.pdf", { type: "application/pdf" });
    expect(attachmentService.validateFile(hugeFile).ok).toBe(false);
    expect(attachmentService.validateFile(hugeFile).error).toContain("超过");
  });

  it("processes general links and Xiaohongshu links compliantly without full text scraping claims", async () => {
    const general = await attachmentService.processLink("https://example.com/travel/beijing", "conv-1");
    expect(general.sourceType).toBe("link");
    expect(general.status).toBe("ready");

    const xhs = await attachmentService.processLink("https://www.xiaohongshu.com/discovery/item/12345", "conv-1");
    expect(xhs.sourceType).toBe("link");
    expect(xhs.summary).toContain("保存链接");
    expect(xhs.summary).not.toContain("全篇抓取");
  });

  it("processes files into ConversationAttachment and removes them", async () => {
    const file = new File(["故宫路线：午门 -> 太和殿 -> 景山"], "route.txt", { type: "text/plain" });
    const attachment = await attachmentService.processFile(file, "conv-1");

    expect(attachment.id).toBeTruthy();
    expect(attachment.extractedText).toContain("午门");

    const list = attachmentService.listForConversation("conv-1");
    expect(list.length).toBe(1);

    await attachmentService.remove(attachment.id);
    expect(attachmentService.listForConversation("conv-1").length).toBe(0);
  });
});
