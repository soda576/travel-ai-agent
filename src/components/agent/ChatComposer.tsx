import { useState, type ChangeEvent, type KeyboardEvent } from "react";
import { ArrowUp, Link2, Paperclip, Square, X } from "lucide-react";
import type { ConversationAttachment } from "../../types/conversation";
import { attachmentService } from "../../services/attachmentService";
import AttachmentBar from "./AttachmentBar";

type ChatComposerProps = {
  onSend: (text: string, attachmentIds: string[]) => void;
  onStop?: () => void;
  isRunning?: boolean;
  conversationId?: string;
  placeholder?: string;
};

const quickChips = ["北京", "上海", "南京", "苏州", "广州", "咖啡", "展览", "公园", "亲子", "雨天"];

export default function ChatComposer({
  onSend,
  onStop,
  isRunning = false,
  conversationId = "conv-default",
  placeholder = "告诉去哪玩 Agent 你想去哪、几个人、什么心情或预算…",
}: ChatComposerProps) {
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<ConversationAttachment[]>([]);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSend = () => {
    const clean = text.trim();
    if (!clean && attachments.length === 0) return;
    if (isRunning) return;

    onSend(clean || "基于以下附件资料进行探索与规划", attachments.map((a) => a.id));
    setText("");
    setAttachments([]);
    setErrorMsg("");
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setErrorMsg("");

    const file = files[0];
    const validation = attachmentService.validateFile(file);
    if (!validation.ok) {
      setErrorMsg(validation.error || "文件上传失败");
      return;
    }

    try {
      const attachment = await attachmentService.processFile(file, conversationId);
      setAttachments((prev) => [...prev, attachment]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "处理文件失败");
    } finally {
      e.target.value = "";
    }
  };

  const removeAttachment = async (id: string) => {
    await attachmentService.remove(id);
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const applyChip = (chip: string) => {
    setText((prev) => (prev ? `${prev} ${chip}` : chip));
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasteText = e.clipboardData.getData("text")?.trim();
    if (pasteText && (pasteText.startsWith("http://") || pasteText.startsWith("https://"))) {
      try {
        const linkAtt = await attachmentService.processLink(pasteText, conversationId);
        setAttachments((prev) => [...prev, linkAtt]);
      } catch {
        // Ignore paste link error
      }
    }
  };

  const handleAddLink = async () => {
    const inputUrl = window.prompt("请输入参考网页或攻略链接:");
    if (!inputUrl || !inputUrl.trim()) return;
    try {
      const linkAtt = await attachmentService.processLink(inputUrl.trim(), conversationId);
      setAttachments((prev) => [...prev, linkAtt]);
    } catch {
      setErrorMsg("链接添加失败");
    }
  };

  return (
    <div className="qn-composer">
      {/* Error Banner */}
      {errorMsg && (
        <div className="px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--qn-error)_10%,var(--qn-surface))] text-[var(--qn-error)] text-xs font-medium flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg("")} className="p-0.5 hover:opacity-70 rounded">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Uploaded Attachments Bar */}
      <AttachmentBar attachments={attachments} onRemove={removeAttachment} />

      {/* Text Area */}
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (errorMsg) setErrorMsg("");
        }}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        placeholder={placeholder}
        rows={2}
        aria-label="对话输入"
      />

      {/* Quick Chips & Actions */}
      <div className="qn-composer-toolbar">
        <div className="qn-composer-chips no-scrollbar">
          {quickChips.map((chip) => (
            <button
              key={chip}
              onClick={() => applyChip(chip)}
              type="button"
              className="chip"
            >
              {chip}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleAddLink}
            title="添加网页或攻略链接"
            aria-label="添加网页或攻略链接"
            className="qn-composer-action"
          >
            <Link2 className="w-4 h-4" />
          </button>

          <label
            title="添加图片或文档附件 (txt, md, pdf, png, jpg)"
            aria-label="添加图片或文档附件"
            className="qn-composer-action cursor-pointer"
          >
            <Paperclip className="w-4 h-4" />
            <input
              type="file"
              onChange={handleFileUpload}
              accept=".txt,.md,.pdf,.png,.jpg,.jpeg,.webp"
              className="sr-only"
            />
          </label>

          {isRunning ? (
            <button
              onClick={onStop}
              type="button"
              title="停止生成"
              aria-label="停止生成"
              className="qn-composer-stop"
            >
              <Square className="w-4 h-4 fill-current" />
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={!text.trim() && attachments.length === 0}
              type="button"
              title="发送"
              aria-label="发送"
              className="qn-composer-send"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
