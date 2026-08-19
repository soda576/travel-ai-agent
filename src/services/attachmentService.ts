import type { ConversationAttachment } from "../types/conversation";

const ALLOWED_MIME_TYPES = [
  "text/plain",
  "text/markdown",
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
];

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const STORAGE_KEY = "qunawan.conversation_attachments";

let memoryStore: Record<string, string> = {};

const getStorage = () => {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return {
    getItem: (key: string) => memoryStore[key] ?? null,
    setItem: (key: string, val: string) => {
      memoryStore[key] = val;
    },
    removeItem: (key: string) => {
      delete memoryStore[key];
    },
  };
};

const readStorage = <T>(key: string, fallback: T): T => {
  try {
    const raw = getStorage().getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const writeStorage = <T>(key: string, value: T): void => {
  try {
    getStorage().setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors
  }
};

export const attachmentService = {
  validateFile(file: File): { ok: boolean; error?: string } {
    if (file.size > MAX_FILE_SIZE) {
      return { ok: false, error: "文件大小超过 5MB 限制。" };
    }

    const type = file.type.toLowerCase();
    const ext = file.name.split(".").pop()?.toLowerCase();
    const isAllowedExt = ["txt", "md", "pdf", "png", "jpg", "jpeg", "webp"].includes(ext || "");

    if (!ALLOWED_MIME_TYPES.includes(type) && !isAllowedExt) {
      return { ok: false, error: "不支持的文件格式，仅支持 txt, md, pdf, png, jpg, webp。" };
    }

    return { ok: true };
  },

  async processFile(file: File, conversationId: string): Promise<ConversationAttachment> {
    const validation = this.validateFile(file);
    if (!validation.ok) {
      throw new Error(validation.error || "文件校验未通过");
    }

    const id = `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const isText = file.type.startsWith("text/") || file.name.endsWith(".txt") || file.name.endsWith(".md");

    let extractedText: string | undefined;
    let summary: string | undefined;

    if (isText) {
      try {
        extractedText = await file.text();
        summary = extractedText.slice(0, 100);
      } catch {
        extractedText = undefined;
      }
    } else {
      summary = "将作为用户资料保存，未自动识别正文";
    }

    const attachment: ConversationAttachment = {
      id,
      conversationId,
      name: file.name,
      mimeType: file.type || "application/octet-stream",
      size: file.size,
      sourceType: "file",
      extractedText,
      summary,
      status: "ready",
    };

    const list = readStorage<ConversationAttachment[]>(STORAGE_KEY, []);
    list.push(attachment);
    writeStorage(STORAGE_KEY, list);

    return attachment;
  },

  async processLink(url: string, conversationId: string): Promise<ConversationAttachment> {
    const cleanUrl = url.trim();
    const isXhs = /xiaohongshu\.com|xhslink\.com/i.test(cleanUrl);

    const id = `att-link-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const summary = isXhs
      ? "已保存链接；对于小红书等链接，若需精细解析推荐粘贴分享文本或上传截图"
      : `已保存参考网页链接: ${cleanUrl}`;

    const attachment: ConversationAttachment = {
      id,
      conversationId,
      name: isXhs ? "小红书攻略链接" : "参考网页链接",
      mimeType: "text/html",
      size: cleanUrl.length,
      sourceType: "link",
      sourceUrl: cleanUrl,
      summary,
      status: "ready",
    };

    const list = readStorage<ConversationAttachment[]>(STORAGE_KEY, []);
    list.push(attachment);
    writeStorage(STORAGE_KEY, list);

    return attachment;
  },

  listForConversation(conversationId: string): ConversationAttachment[] {
    const list = readStorage<ConversationAttachment[]>(STORAGE_KEY, []);
    return list.filter((a) => a.conversationId === conversationId);
  },

  async remove(attachmentId: string): Promise<void> {
    let list = readStorage<ConversationAttachment[]>(STORAGE_KEY, []);
    list = list.filter((a) => a.id !== attachmentId);
    writeStorage(STORAGE_KEY, list);
  },

  _resetMemoryStore(): void {
    memoryStore = {};
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  },
};
