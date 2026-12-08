"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bot,
  Expand,
  Maximize2,
  MessageSquarePlus,
  Sparkles,
  X,
} from "lucide-react";
import { useIsCompanySession } from "@/hooks/use-is-company-session";
import { useZaiChat } from "@/hooks/use-zai-chat";
import { useParentProfile } from "@/hooks/use-parent-portal";
import { usePermission, usePermissionsLoaded } from "@/hooks/use-permission";
import { useSurfaceMode } from "@/hooks/use-surface-mode";
import { ZaiChildPicker } from "@/components/zai/zai-child-picker";
import { ZaiChatArea } from "@/components/zai/zai-chat-area";
import { ZaiMobileFrame } from "@/components/zai/zai-mobile-frame";
import {
  ZaiSurfaceSwitch,
  zaiSurfaceStatus,
} from "@/components/zai/zai-surface-switch";
import { useZaiSurfaceStore } from "@/stores/zai-surface-store";
import { useUIStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

/**
 * Global floating ZAI entry point.
 * - Desktop: FAB → floating panel (full /zai page remains available)
 * - Mobile: FAB → true full-screen chat with close only
 * Hidden on /zai to avoid double UI.
 */
export function ZaiFloatingWidget() {
  const pathname = usePathname();
  const isCompanySession = useIsCompanySession();
  const canAsk = usePermission("query-bot:ask");
  const { canParent } = useSurfaceMode();
  const permsLoaded = usePermissionsLoaded();
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  const {
    activeChatId,
    messages,
    isLoading,
    isGenerating,
    error,
    createNewChat,
    sendMessage,
    selectedStudentId,
    setSelectedStudentId,
  } = useZaiChat();
  const surface = useZaiSurfaceStore((s) => s.surface);
  const parentProfile = useParentProfile({ enabled: !isCompanySession && canParent });
  const parentChildren = canParent ? parentProfile.data?.students ?? [] : [];

  useEffect(() => {
    if (!parentChildren.length) return;
    if (selectedStudentId && parentChildren.some((c) => c.id === selectedStudentId)) {
      return;
    }
    setSelectedStudentId(parentChildren[0].id);
  }, [parentChildren, selectedStudentId, setSelectedStudentId]);

  const handleSend = (content: string) => {
    const childId = selectedStudentId || parentChildren[0]?.id || null;
    if (canParent && parentProfile.isLoading) {
      toast.error("Loading your children… try again in a moment.");
      return;
    }
    if (canParent && parentChildren.length && !childId) {
      toast.error("Select a child before asking about them.");
      return;
    }
    return sendMessage(content, childId);
  };

  const handleSurfaceChange = useCallback(() => {
    createNewChat();
  }, [createNewChat]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // Close the hamburger drawer so it cannot peek through the chat overlay
  useEffect(() => {
    if (!open || !isMobile) return;
    useUIStore.getState().setMobileSidebarOpen(false);
  }, [open, isMobile]);

  // Close widget when navigating to full ZAI page
  useEffect(() => {
    if (pathname?.startsWith("/zai")) {
      setOpen(false);
    }
  }, [pathname]);

  const handleClose = useCallback(() => setOpen(false), []);
  const handleOpen = useCallback(() => setOpen(true), []);
  const handleNewChat = useCallback(() => {
    createNewChat();
    setOpen(true);
  }, [createNewChat]);

  if (isCompanySession) return null;
  if (!permsLoaded || (!canAsk && !canParent)) return null;
  if (pathname?.startsWith("/zai")) return null;

  return (
    <>
      {/* FAB — always visible when closed (and on desktop when open as minimize target) */}
      <AnimatePresence>
        {(!open || !isMobile) && (
          <motion.button
            type="button"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            whileHover={{ scale: 1.05, opacity: 0.85 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => (open ? handleClose() : handleOpen())}
            className={cn(
              "fixed z-[90] flex h-14 w-14 items-center justify-center rounded-full",
              "bg-gradient-to-br from-indigo-500 via-violet-600 to-indigo-700",
              "text-white shadow-[0_10px_28px_rgba(99,102,241,0.45)]",
              "ring-2 ring-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary",
              "bottom-[max(1.25rem,env(safe-area-inset-bottom))] end-4 sm:bottom-6 sm:end-6",
              open && !isMobile && "opacity-90"
            )}
            aria-label={open ? "Close ZAI chat" : "Open ZAI chat"}
            title={open ? "Close ZAI" : "Ask ZAI"}
          >
            {open ? (
              <X className="h-6 w-6" />
            ) : (
              <>
                <Sparkles className="h-6 w-6" />
                <span className="absolute -end-1 -top-1 rounded-full bg-white px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-indigo-600 shadow">
                  ZAI
                </span>
              </>
            )}
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          isMobile ? (
            <ZaiMobileFrame
              key="zai-mobile-fs"
              role="dialog"
              aria-modal="true"
              aria-label="ZAI Assistant"
            >
              {/* Mobile full-screen header — close only (plus new chat) */}
              <header
                className="flex flex-shrink-0 flex-col gap-2 border-b border-border/60 bg-card px-3 pb-2.5 pt-[max(0.65rem,env(safe-area-inset-top))]"
              >
                <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-violet-500/15 text-primary ring-1 ring-primary/15">
                  <Sparkles className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">ZAI</p>
                  <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        surface === "academics" ? "bg-teal-500" : "bg-emerald-500",
                      )}
                    />
                    {zaiSurfaceStatus(surface)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="rounded-full p-2.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label="New chat"
                  title="New chat"
                >
                  <MessageSquarePlus className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="rounded-full bg-muted p-2.5 text-foreground transition-colors hover:bg-muted/80"
                  aria-label="Close chat"
                >
                  <X className="h-5 w-5" />
                </button>
                </div>
                <ZaiSurfaceSwitch compact onChange={handleSurfaceChange} />
                {canParent && (
                  <ZaiChildPicker
                    compact
                    children={parentChildren}
                    selectedId={selectedStudentId}
                    onSelect={setSelectedStudentId}
                  />
                )}
              </header>

              <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                <ZaiChatArea
                  messages={messages}
                  isLoading={isLoading}
                  isGenerating={isGenerating}
                  error={error}
                  onSend={handleSend}
                  hasActiveChat={!!activeChatId || messages.length > 0}
                  hideHeader
                  fillHeight
                  compactComposer
                  onSurfaceChange={handleSurfaceChange}
                  isParent={canParent}
                  childName={
                    parentChildren.find((c) => c.id === selectedStudentId)?.firstName ||
                    parentChildren[0]?.firstName
                  }
                />
              </div>
            </ZaiMobileFrame>
          ) : (
            <motion.div
              key="zai-desktop-panel"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
              className={cn(
                "fixed z-[95] flex flex-col overflow-hidden",
                "bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+4.5rem))] end-4 sm:end-6",
                "h-[min(640px,calc(100dvh-7.5rem))] w-[min(400px,calc(100vw-2rem))]",
                "rounded-2xl border border-border/70 bg-card shadow-2xl shadow-primary/15 ring-1 ring-black/5"
              )}
              role="dialog"
              aria-label="ZAI Assistant panel"
            >
              <header className="flex flex-shrink-0 flex-col gap-2 border-b border-border/60 bg-gradient-to-b from-card to-primary/[0.03] px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-violet-500/15 text-primary ring-1 ring-primary/15">
                  <Bot className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">ZAI Assistant</p>
                  <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        surface === "academics" ? "bg-teal-500" : "bg-emerald-500",
                      )}
                    />
                    {zaiSurfaceStatus(surface)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="New chat"
                  title="New chat"
                >
                  <MessageSquarePlus className="h-4 w-4" />
                </button>
                <Link
                  href="/zai"
                  onClick={handleClose}
                  className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                  title="Open full screen"
                  aria-label="Open full screen ZAI"
                >
                  <Maximize2 className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={handleClose}
                  className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
                </div>
                <ZaiSurfaceSwitch compact onChange={handleSurfaceChange} />
                {canParent && (
                  <ZaiChildPicker
                    compact
                    children={parentChildren}
                    selectedId={selectedStudentId}
                    onSelect={setSelectedStudentId}
                  />
                )}
              </header>

              <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                <ZaiChatArea
                  messages={messages}
                  isLoading={isLoading}
                  isGenerating={isGenerating}
                  error={error}
                  onSend={handleSend}
                  hasActiveChat={!!activeChatId || messages.length > 0}
                  hideHeader
                  fillHeight
                  compactComposer
                  onSurfaceChange={handleSurfaceChange}
                  isParent={canParent}
                  childName={
                    parentChildren.find((c) => c.id === selectedStudentId)?.firstName ||
                    parentChildren[0]?.firstName
                  }
                />
              </div>

              <div className="flex flex-shrink-0 items-center justify-between border-t border-border/50 bg-muted/20 px-3 py-1.5">
                <span className="text-[10px] text-muted-foreground">
                  {surface === "academics" ? "Published textbooks" : "Read-only insights"}
                </span>
                <Link
                  href="/zai"
                  onClick={handleClose}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary hover:underline"
                >
                  <Expand className="h-3 w-3" />
                  Full screen
                </Link>
              </div>
            </motion.div>
          )
        )}
      </AnimatePresence>
    </>
  );
}
