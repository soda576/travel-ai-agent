import { useState } from "react";
import { Edit2, Trash2, Check, X } from "lucide-react";
import type { Conversation } from "../../types/conversation";

type ConversationHistoryProps = {
  conversations: Conversation[];
  activeId?: string;
  collapsed?: boolean;
  onSelect: (id: string) => void;
  onRename: (id: string, newTitle: string) => void;
  onDelete: (id: string) => void;
};

const groupLabel = (updatedAt: string): string => {
  const date = new Date(updatedAt);
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const startOfWeek = startOfToday - 6 * 24 * 60 * 60 * 1000;
  const time = date.getTime();
  if (time >= startOfToday) return "今天";
  if (time >= startOfWeek) return "近 7 天";
  return "更早";
};

export default function ConversationHistory({
  conversations,
  activeId,
  collapsed = false,
  onSelect,
  onRename,
  onDelete,
}: ConversationHistoryProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const startRename = (conv: Conversation) => {
    setEditingId(conv.id);
    setEditTitle(conv.title);
  };

  const saveRename = (id: string) => {
    if (editTitle.trim()) {
      onRename(id, editTitle.trim());
    }
    setEditingId(null);
  };

  const confirmDelete = (id: string) => {
    onDelete(id);
    setDeleteConfirmId(null);
  };

  if (collapsed) {
    // The collapsed rail keeps only the sidebar's own "new conversation"
    // action; per-conversation icon buttons are intentionally hidden.
    return null;
  }

  const groups = ["今天", "近 7 天", "更早"]
    .map((label) => ({
      label,
      items: conversations.filter((conv) => groupLabel(conv.updatedAt) === label),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="flex flex-col gap-1" data-testid="conversation-history">
      <span className="qn-sidebar-label">历史规划 ({conversations.length})</span>

      {conversations.length === 0 ? (
        <div className="qn-history-empty">
          <p>暂无历史对话</p>
          <p>输入任意灵感开启第一次规划吧</p>
        </div>
      ) : (
        groups.map((group) => (
          <div key={group.label} className="flex flex-col gap-0.5">
            <span className="qn-sidebar-label">{group.label}</span>
            {group.items.map((conv) => {
              const isActive = conv.id === activeId;
              const isEditing = conv.id === editingId;
              const isDeleting = conv.id === deleteConfirmId;

              return (
                <div
                  key={conv.id}
                  className={`qn-history-item ${isActive ? "qn-history-item-active" : ""}`}
                  onClick={() => !isEditing && !isDeleting && onSelect(conv.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if ((event.key === "Enter" || event.key === " ") && !isEditing && !isDeleting) {
                      event.preventDefault();
                      onSelect(conv.id);
                    }
                  }}
                >
                  {isEditing ? (
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && saveRename(conv.id)}
                      onClick={(e) => e.stopPropagation()}
                      autoFocus
                      aria-label="重命名对话标题"
                      className="ui-input"
                      style={{ minHeight: 30, padding: "4px 8px", fontSize: 13 }}
                    />
                  ) : (
                    <span className="qn-history-title">{conv.title}</span>
                  )}

                  <span className="qn-history-actions" onClick={(e) => e.stopPropagation()}>
                    {isEditing ? (
                      <>
                        <button onClick={() => saveRename(conv.id)} className="qn-history-action" title="保存标题" aria-label="保存标题">
                          <Check size={13} />
                        </button>
                        <button onClick={() => setEditingId(null)} className="qn-history-action" title="取消" aria-label="取消">
                          <X size={13} />
                        </button>
                      </>
                    ) : isDeleting ? (
                      <>
                        <button onClick={() => confirmDelete(conv.id)} className="qn-history-action" title="确认删除" aria-label="确认删除">
                          <Check size={13} />
                        </button>
                        <button onClick={() => setDeleteConfirmId(null)} className="qn-history-action" title="取消删除" aria-label="取消删除">
                          <X size={13} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button onClick={() => startRename(conv)} className="qn-history-action" title="重命名对话" aria-label="重命名对话">
                          <Edit2 size={13} />
                        </button>
                        <button onClick={() => setDeleteConfirmId(conv.id)} className="qn-history-action" title="删除对话" aria-label="删除对话">
                          <Trash2 size={13} />
                        </button>
                      </>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        ))
      )}
    </div>
  );
}
