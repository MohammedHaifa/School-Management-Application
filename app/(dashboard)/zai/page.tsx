"use client";

import { useEffect, useState } from "react";
import { useIsCompanySession } from "@/hooks/use-is-company-session";
import { useZaiChat } from "@/hooks/use-zai-chat";
import { useParentProfile } from "@/hooks/use-parent-portal";
import { ZaiChatList } from "@/components/zai/zai-chat-list";
import { ZaiChatArea } from "@/components/zai/zai-chat-area";
import { ZaiMobileFrame } from "@/components/zai/zai-mobile-frame";
import { usePermissionStore } from "@/stores/permission-store";
import { useSurfaceMode } from "@/hooks/use-surface-mode";
import { ForbiddenPage } from "@/components/shared/forbidden-page";
import { toast } from "sonner";

/**
 * ZAI Page — WhatsApp-style on mobile, two-panel on desktop.
 *
 * Mobile: Single view at a time — chat list or chat detail. Back button
 * returns to the list. FAB on the list creates a new chat.
 *
 * Desktop: Side-by-side panels (unchanged).
 */

type MobileView = "list" | "chat";

export default function ZaiPage() {
  const isCompanySession = useIsCompanySession();
  const {
    chats,
    activeChatId,
    messages,
    isLoading,
    isGenerating,
    error,
    setActiveChat,
    createNewChat,
    sendMessage,
    deleteChat,
    selectedStudentId,
    setSelectedStudentId,
  } = useZaiChat();
  const { canParent: isParent } = useSurfaceMode();
  const parentProfile = useParentProfile({ enabled: !isCompanySession && isParent });
  const parentChildren = isParent ? parentProfile.data?.students ?? [] : [];

  useEffect(() => {
    if (!parentChildren.length) return;
    if (selectedStudentId && parentChildren.some((c) => c.id === selectedStudentId)) return;
    setSelectedStudentId(parentChildren[0].id);
  }, [parentChildren, selectedStudentId, setSelectedStudentId]);

  const handleSend = (content: string) => {
    const childId = selectedStudentId || parentChildren[0]?.id || null;
    if (isParent && parentProfile.isLoading) {
      toast.error("Loading your children… try again in a moment.");
      return;
    }
    if (isParent && parentChildren.length && !childId) {
      toast.error("Select a child before asking about them.");
      return;
    }
    return sendMessage(content, childId);
  };

  // Mobile: which view is shown
  const [mobileView, setMobileView] = useState<MobileView>("list");

  const hasPermission = usePermissionStore((s) => s.hasPermission);
  const isLoaded = usePermissionStore((s) => s.isLoaded);

  // When a chat is selected from the list on mobile, switch to chat view
  const handleSelectChat = (chatId: string) => {
    setActiveChat(chatId);
    setMobileView("chat");
  };

  // When "New Chat" is tapped (FAB or button), create a new chat and switch to chat view
  const handleNewChat = () => {
    createNewChat();
    setMobileView("chat");
  };

  // Back from chat view to list on mobile
  const handleBackToList = () => {
    setMobileView("list");
  };

  // Get active chat title for mobile header
  const activeChat = activeChatId
    ? chats.find((c) => c.id === activeChatId)
    : null;

  if (isCompanySession) {
    return <ForbiddenPage />;
  }

  // Show loading while permissions are being resolved
  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-pulse text-muted-foreground">Loading ZAI...</div>
      </div>
    );
  }

  // Check permission
  if (!hasPermission("query-bot:ask") && !hasPermission("parent-portal:access")) {
    return <ForbiddenPage />;
  }

  return (
    <div className="relative isolate flex h-full min-h-0 w-full min-w-0 overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl shadow-primary/10">
      {/* Wide screens: familiar two-panel messenger layout */}
      <div className="hidden h-full min-h-0 w-full xl:flex">
        {/* Left: Chat List (desktop sidebar) */}
        <aside className="relative w-[310px] 2xl:w-[340px] flex-shrink-0 border-r border-border/60">
          <ZaiChatList
            chats={chats}
            activeChatId={activeChatId}
            onSelectChat={(id) => {
              setActiveChat(id);
              setMobileView("chat");
            }}
            onNewChat={createNewChat}
            onDeleteChat={deleteChat}
          />
        </aside>

        {/* Right: Chat Area */}
        <section className="flex h-full min-w-0 flex-1 flex-col">
          <ZaiChatArea
            messages={messages}
            isLoading={isLoading}
            isGenerating={isGenerating}
            error={error}
            onSend={handleSend}
            hasActiveChat={!!activeChatId || messages.length > 0}
            title={activeChat?.title || "New conversation"}
            onSurfaceChange={createNewChat}
            isParent={isParent}
            parentChildren={parentChildren}
            selectedStudentId={selectedStudentId}
            onSelectStudent={setSelectedStudentId}
            childName={
              parentChildren.find((c) => c.id === selectedStudentId)?.firstName ||
              parentChildren[0]?.firstName
            }
          />
        </section>
      </div>

      {/* Tablet/mobile: render one stable pane, never an off-screen sliding pane. */}
      <div className="flex h-full min-h-0 w-full min-w-0 flex-col xl:hidden">
        {mobileView === "list" ? (
          <ZaiChatList
            chats={chats}
            activeChatId={activeChatId}
            onSelectChat={handleSelectChat}
            onNewChat={handleNewChat}
            onDeleteChat={deleteChat}
          />
        ) : (
          <ZaiMobileFrame
            role="dialog"
            aria-modal="true"
            aria-label="ZAI chat"
            lockBelow={1279}
          >
            <ZaiChatArea
              messages={messages}
              isLoading={isLoading}
              isGenerating={isGenerating}
              error={error}
              onSend={handleSend}
              hasActiveChat={!!activeChatId || messages.length > 0}
              onBack={handleBackToList}
              title={
                activeChat?.title ||
                (!activeChatId && messages.length === 0 ? "New Chat" : "Chat")
              }
              fillHeight
              compactComposer
              onSurfaceChange={createNewChat}
              isParent={isParent}
              parentChildren={parentChildren}
              selectedStudentId={selectedStudentId}
              onSelectStudent={setSelectedStudentId}
              childName={
                parentChildren.find((c) => c.id === selectedStudentId)?.firstName ||
                parentChildren[0]?.firstName
              }
            />
          </ZaiMobileFrame>
        )}
      </div>
    </div>
  );
}
