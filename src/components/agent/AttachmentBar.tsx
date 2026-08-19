import { FileText, Link2, X } from "lucide-react";
import type { ConversationAttachment } from "../../types/conversation";

type AttachmentBarProps = {
  attachments: ConversationAttachment[];
  onRemove: (id: string) => void;
};

export default function AttachmentBar({ attachments, onRemove }: AttachmentBarProps) {
  if (attachments.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 pb-1">
      {attachments.map((att) => {
        const isLink = att.sourceType === "link";

        return (
          <div key={att.id} className="qn-attachment group">
            {isLink ? (
              <Link2 className="w-3.5 h-3.5 text-[var(--qn-info)] shrink-0" />
            ) : (
              <FileText className="w-3.5 h-3.5 text-[var(--qn-body)] shrink-0" />
            )}
            <span className="qn-attachment-name font-medium">{att.name}</span>
            <button
              type="button"
              onClick={() => onRemove(att.id)}
              className="p-0.5 rounded-md hover:bg-[var(--qn-surface-strong)] text-[var(--qn-muted)] ml-0.5"
              title="移除附件"
              aria-label={`移除附件 ${att.name}`}
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
