import { useCallback, useEffect, useState } from "react";
import { useSearchParams, useOutletContext } from "react-router-dom";
import { History } from "lucide-react";
import type { AppContextValue } from "../appContext";
import type { Conversation, ConversationMessage } from "../types/conversation";
import { conversationService } from "../services/conversationService";
import TravelChat from "../components/agent/TravelChat";

type ConsoleShellContext = AppContextValue & {
  onOpenMobileHistory?: () => void;
};

export default function ConsoleHomePage() {
  const context = useOutletContext<ConsoleShellContext>() || {};
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedConversationId = searchParams.get("conversation") || "";
  const destinationParam = searchParams.get("destination") || "";

  const [activeConv, setActiveConv] = useState<Conversation | undefined>();
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [initialDestination, setInitialDestination] = useState("");

  const refreshActive = useCallback(
    (selectId?: string) => {
      const list = conversationService.list();

      if (list.length === 0) {
        const created = conversationService.create(context.city?.id || "beijing", "新建旅行对话");
        setActiveConv(created);
        setMessages([]);
        setSearchParams({ conversation: created.id }, { replace: true });
        return;
      }

      const targetId = selectId || requestedConversationId || list[0].id;
      const target = list.find((c) => c.id === targetId) || list[0];
      setActiveConv(target);
      setMessages(conversationService.getMessages(target.id));
      if (requestedConversationId !== target.id) {
        setSearchParams({ conversation: target.id }, { replace: true });
      }
    },
    [context.city?.id, requestedConversationId, setSearchParams],
  );

  // Mount: honor ?destination= by creating a fresh conversation, then load
  // cloud-synced workspace in the background.
  useEffect(() => {
    if (destinationParam && !requestedConversationId) {
      const created = conversationService.create(context.city?.id || "beijing", destinationParam);
      setInitialDestination(destinationParam);
      setActiveConv(created);
      setMessages([]);
      setSearchParams({ conversation: created.id }, { replace: true });
      return;
    }
    refreshActive();
    void import("../services/cloudSyncService").then(({ cloudSyncService }) => {
      void cloudSyncService.pullAndMergeWorkspace().then((res) => {
        if (res.mergedConversationsCount > 0 || res.mergedMessagesCount > 0) {
          refreshActive();
        }
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // URL conversation id changes (sidebar selection, new, delete, refresh).
  useEffect(() => {
    refreshActive(requestedConversationId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedConversationId]);

  return (
    <div className="h-full min-h-0" data-testid="travel-chat">
      {/* Mobile/tablet-only: open the history drawer (slides in from the left). */}
      {context.onOpenMobileHistory && (
        <div className="mb-3 lg:hidden">
          <button
            onClick={context.onOpenMobileHistory}
            className="dashboard-city-button"
            aria-label="历史对话"
          >
            <History size={16} />
            <span>历史对话</span>
          </button>
        </div>
      )}
      {activeConv ? (
        <TravelChat
          key={activeConv.id}
          conversation={activeConv}
          messages={messages}
          onMessageAdded={() => {
            setInitialDestination("");
            refreshActive(activeConv.id);
          }}
          initialQuery={initialDestination}
        />
      ) : (
        <div className="route-loading">正在加载对话…</div>
      )}
    </div>
  );
}
