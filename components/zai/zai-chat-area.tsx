"use client";

import { useRef, useEffect, useState, type ComponentProps } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send,
  Sparkles,
  BookOpen,
  Table,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Loader2,
  ArrowLeft,
  Rows3,
  Clock,
  AlertCircle,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";
import { ZaiWelcome } from "./zai-welcome";
import {
  ZaiSurfaceSwitch,
  zaiSurfacePlaceholder,
  zaiSurfaceStatus,
} from "@/components/zai/zai-surface-switch";
import { ZaiChildPicker } from "@/components/zai/zai-child-picker";
import type { ParentStudent } from "@/lib/api/parents";
import { useZaiSurfaceStore } from "@/stores/zai-surface-store";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  resultData?: any;
  resultCount?: number;
  queryUsed?: any;
  error?: string;
  /** ask_user | answer | deny — from pipeline */
  action?: string;
  needsDisambiguation?: boolean;
  citations?: Array<{
    grade?: number
    subject?: string
    chapterNumber?: number
    chapterTitle?: string
    bookTitle?: string
    pageStart?: number
    pageEnd?: number
  }>;
  figures?: Array<{
    id: string
    page?: number
    width?: number
    height?: number
  }>;
}

interface ZaiChatAreaProps {
  messages: Message[];
  isLoading: boolean;
  isGenerating: boolean;
  error: string | null;
  onSend: (content: string) => Promise<void>;
  hasActiveChat: boolean;
  /** Optional back button for mobile view — shown at the top on mobile only */
  onBack?: () => void;
  /** Optional title to show in the mobile header */
  title?: string;
  /** Hide built-in header (parent provides chrome, e.g. floating widget) */
  hideHeader?: boolean;
  /** Stretch to fill parent height (floating panel / mobile full-screen) */
  fillHeight?: boolean;
  /** Tighter composer for widget panels */
  compactComposer?: boolean;
  /** Called when the user flips School / Learn With Zai (parent may start a new thread). */
  onSurfaceChange?: () => void;
  isParent?: boolean
  childName?: string | null
  parentChildren?: ParentStudent[]
  selectedStudentId?: string | null
  onSelectStudent?: (id: string) => void
}

export function ZaiChatArea({
  messages,
  isLoading,
  isGenerating,
  error,
  onSend,
  hasActiveChat,
  onBack,
  title,
  hideHeader = false,
  fillHeight = false,
  compactComposer = false,
  onSurfaceChange,
  isParent = false,
  childName = null,
  parentChildren = [],
  selectedStudentId = null,
  onSelectStudent,
}: ZaiChatAreaProps) {
  const surface = useZaiSurfaceStore((s) => s.surface);
  const [input, setInput] = useState("");
  const [showScrollButton, setShowScrollButton] = useState(false);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Keep the last message in view when the keyboard resizes the visual viewport
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      const container = messagesContainerRef.current;
      if (!container) return;
      const nearBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight < 160;
      if (nearBottom) scrollToBottom();
    };
    vv.addEventListener("resize", onResize);
    return () => vv.removeEventListener("resize", onResize);
  }, []);

  // Grow/shrink the composer with content without stretching the page
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    const max = compactComposer ? 100 : 120;
    el.style.height = `${Math.min(el.scrollHeight, max)}px`;
  }, [input, compactComposer]);

  const handleScroll = () => {
    const container = messagesContainerRef.current;
    if (!container) return;
    const { scrollTop, scrollHeight, clientHeight } = container;
    setShowScrollButton(scrollHeight - scrollTop - clientHeight > 200);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isGenerating) return;

    setInput("");
    await onSend(trimmed);

    // Focus back on input
    setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div
      className={cn(
        "relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden overscroll-none bg-gradient-to-br from-background via-background to-primary/[0.035]",
        fillHeight && "h-full"
      )}
    >
      {!hideHeader && (
        <>
        <header className="relative z-10 flex min-h-16 flex-shrink-0 items-center gap-3 border-b border-border/60 bg-card/85 px-3 py-2.5 shadow-sm backdrop-blur-xl sm:px-4">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="-ml-1 rounded-full p-2 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary xl:hidden"
              aria-label="Back to conversations"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-violet-500/10 text-primary ring-1 ring-primary/15">
            <Sparkles className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">
              {title || "AI Assistant"}
            </p>
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  surface === "academics" ? "bg-teal-500" : "bg-success",
                )}
              />
              {zaiSurfaceStatus(surface)}
            </p>
          </div>
          <ZaiSurfaceSwitch
            disabled={isGenerating}
            onChange={() => onSurfaceChange?.()}
          />
        </header>
        {isParent && parentChildren.length > 1 && onSelectStudent && (
          <div className="relative z-10 border-b border-border/50 bg-card/70 px-3 py-2 sm:px-4">
            <ZaiChildPicker
              children={parentChildren}
              selectedId={selectedStudentId}
              onSelect={onSelectStudent}
            />
          </div>
        )}
        </>
      )}

      {/* Ambient background orb */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-40 left-1/2 -translate-x-1/2 w-[500px] h-[500px] rounded-full
            bg-[radial-gradient(circle,oklch(0.55_0.2_260_/_0.08),oklch(0.5_0.22_280_/_0.04),transparent_70%)]
            blur-3xl animate-pulse"
          style={{ animationDuration: "8s" }}
        />
      </div>

      {/* Messages area */}
      <div
        ref={messagesContainerRef}
        data-zai-scroll
        onScroll={handleScroll}
        className="relative min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain scrollbar-thin"
      >
        {isLoading && messages.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}

        {!hasActiveChat && !isLoading && messages.length === 0 && (
          <ZaiWelcome
            compact={hideHeader || compactComposer}
            surface={surface}
            isParent={isParent}
            childName={childName}
            onQuestionClick={(q) => {
              setInput(q);
              setTimeout(() => inputRef.current?.focus(), 100);
            }}
          />
        )}

        {error && messages.length === 0 && (
          <div className="pointer-events-none absolute inset-x-3 top-3 z-10 mx-auto max-w-xl rounded-xl border border-destructive/15 bg-destructive/[0.06] px-4 py-2.5 text-center text-xs text-destructive shadow-sm backdrop-blur sm:inset-x-5">
            {error}
          </div>
        )}

        {messages.length > 0 && (
          <div className="mx-auto w-full max-w-4xl px-3 py-5 sm:px-5 sm:py-6">
            {messages.map((msg, i) => (
              <ZaiMessageBubble
                key={msg.id}
                message={msg}
                isLast={i === messages.length - 1}
                onPickOption={
                  !isGenerating
                    ? (value) => {
                        void onSend(value);
                      }
                    : undefined
                }
              />
            ))}

            {/* Thinking indicator */}
            {isGenerating && (
              <div className="mb-5 flex min-w-0 items-start gap-2.5 sm:gap-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center flex-shrink-0">
                  <Sparkles className="h-4 w-4 text-primary" />
                </div>
                <div className="rounded-2xl rounded-tl-md border border-border/60 bg-card/80 px-4 py-3 shadow-sm backdrop-blur">
                  <div className="flex items-center gap-1.5 py-1">
                    {[0, 1, 2].map((i) => (
                      <motion.div
                        key={i}
                        className="w-2 h-2 rounded-full bg-primary/60"
                        animate={{ y: [0, -6, 0] }}
                        transition={{
                          duration: 0.6,
                          repeat: Infinity,
                          delay: i * 0.15,
                          ease: "easeInOut",
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}

      </div>

      {/* Scroll to bottom FAB */}
      <AnimatePresence>
        {showScrollButton && (
          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            onClick={scrollToBottom}
            className="absolute bottom-24 right-4 z-10 rounded-full border border-border bg-card p-2
              shadow-lg hover:shadow-xl transition-all"
          >
            <ChevronDown className="h-4 w-4" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Input area — docked composer; 16px text prevents iOS focus-zoom */}
      <div
        className={cn(
          "shrink-0 border-t border-border/60 bg-card",
          compactComposer
            ? "px-2.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
            : "px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5"
        )}
      >
        <form onSubmit={handleSubmit} className="mx-auto w-full max-w-4xl min-w-0">
          <div
            className={cn(
              "relative flex min-w-0 items-end gap-1 overflow-hidden border border-border bg-background shadow-sm",
              "focus-within:border-primary/35 focus-within:shadow-md focus-within:shadow-[0_0_30px_-8px_var(--primary)]",
              compactComposer ? "rounded-[1.25rem]" : "rounded-2xl"
            )}
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => {
                // iOS tries to scroll the focused field into view; snap back
                // so the visual-viewport-locked frame stays put.
                requestAnimationFrame(() => window.scrollTo(0, 0));
              }}
              placeholder={zaiSurfacePlaceholder(surface, compactComposer)}
              rows={1}
              enterKeyHint="send"
              autoComplete="off"
              autoCorrect="on"
              className={cn(
                "min-w-0 w-full flex-1 resize-none bg-transparent text-[16px] leading-snug placeholder:text-muted-foreground/50 focus:outline-none",
                "[touch-action:manipulation]",
                compactComposer
                  ? "min-h-[44px] max-h-[100px] px-3.5 py-2.5"
                  : "min-h-[46px] max-h-[120px] px-4 py-3"
              )}
              style={{
                scrollbarWidth: "thin",
                fontSize: "16px",
                WebkitTextSizeAdjust: "100%",
              }}
              disabled={isGenerating}
            />
            <button
              type="submit"
              disabled={!input.trim() || isGenerating}
              className={cn(
                "m-1.5 flex flex-shrink-0 items-center justify-center transition-all duration-200",
                compactComposer ? "h-9 w-9 rounded-full" : "h-9 w-9 rounded-xl",
                input.trim() && !isGenerating
                  ? "bg-primary text-primary-foreground hover:opacity-90 active:scale-95 shadow-sm"
                  : "bg-muted text-muted-foreground cursor-not-allowed"
              )}
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </div>
          {!compactComposer && (
            <p className="mt-1.5 px-2 text-center text-[9px] leading-snug text-muted-foreground/50 sm:text-[10px]">
              Read-only school data · Try: students in section A · fees this month · attendance today
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

// ── Individual Message Bubble ──────────────────────────────────

function extractDisambiguationOptions(message: Message): { value: string; label: string }[] {
  const rows = Array.isArray(message.resultData) ? message.resultData : [];
  if (rows.length && rows.every((r: any) => r && (r.option != null || r.name))) {
    return rows.map((r: any, i: number) => {
      const n = r.option ?? i + 1;
      const label =
        r.name ||
        [r.firstName, r.lastName].filter(Boolean).join(" ") ||
        r.label ||
        `Option ${n}`;
      return { value: String(n), label: `${n}. ${label}` };
    });
  }

  // Fallback: numbered lines in markdown content "1. Name · …"
  const lines = String(message.content || "").split("\n");
  const opts: { value: string; label: string }[] = [];
  for (const line of lines) {
    const m = line.trim().match(/^(\d+)\.\s+(.+)/);
    if (m) opts.push({ value: m[1], label: `${m[1]}. ${m[2].slice(0, 80)}` });
  }
  return opts.slice(0, 12);
}

type Citation = NonNullable<Message["citations"]>[number]
type TextbookFigure = NonNullable<Message["figures"]>[number]

const LEARN_API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "/api"

function stripInlineSources(content: string): { answer: string; fallback: string[] } {
  const match = String(content || "").match(/\n+#{1,3}\s+Sources\s*\n([\s\S]*)$/i)
  if (!match || match.index == null) return { answer: content, fallback: [] }
  const fallback = match[1]
    .split("\n")
    .map((line) => line.replace(/^[-*]\s*/, "").trim())
    .filter(Boolean)
  return { answer: content.slice(0, match.index).trimEnd(), fallback }
}

function TextbookFigureImage({ figure }: { figure: TextbookFigure }) {
  const [failed, setFailed] = useState(false)
  if (!figure.id) return null
  const label = figure.page ? `Textbook figure, page ${figure.page}` : "Textbook figure"
  if (failed) {
    return (
      <div className="flex min-h-24 items-center justify-center rounded-md border border-border/50 bg-muted/40 px-3 py-4 text-center text-[11px] text-muted-foreground">
        {figure.page ? `Page ${figure.page} image could not be loaded.` : "Image could not be loaded."}
      </div>
    )
  }
  return (
    <figure className="min-w-0">
      <img
        src={`${LEARN_API_BASE}/learn/figures/${figure.id}`}
        alt={label}
        onError={() => setFailed(true)}
        className="max-h-72 w-full rounded-md border border-border/50 bg-white object-contain"
      />
      {figure.page ? (
        <figcaption className="mt-1 text-[11px] text-muted-foreground">Page {figure.page}</figcaption>
      ) : null}
    </figure>
  )
}

function figureMarker(): RegExp {
  return /\[\[figure:([0-9a-fA-F-]{36})\]\]/g
}

function stripFigureMarkers(text: string): string {
  return text.replace(figureMarker(), "").replace(/\n{3,}/g, "\n\n").trim()
}

function answerParts(text: string, figures: TextbookFigure[]) {
  const byId = new Map(figures.filter((figure) => figure.id).map((figure) => [figure.id, figure]))
  const parts: Array<{ kind: "md"; text: string } | { kind: "figure"; figure: TextbookFigure }> = []
  const used = new Set<string>()
  let last = 0
  for (const match of text.matchAll(figureMarker())) {
    const before = text.slice(last, match.index).trim()
    if (before) parts.push({ kind: "md", text: before })
    const id = match[1]
    const figure = byId.get(id)
    if (figure && !used.has(id)) {
      parts.push({ kind: "figure", figure })
      used.add(id)
    }
    last = (match.index ?? 0) + match[0].length
  }
  const rest = text.slice(last).trim()
  if (rest) parts.push({ kind: "md", text: rest })
  const unused = figures.filter((figure) => figure.id && !used.has(figure.id))
  return { parts, unused }
}

function formatCitation(cite: Citation): string {
  const pages =
    cite.pageStart && cite.pageEnd
      ? `pp. ${cite.pageStart}–${cite.pageEnd}`
      : cite.pageStart
        ? `p. ${cite.pageStart}`
        : ""
  const chapter = [cite.chapterNumber != null ? `Ch. ${cite.chapterNumber}` : "", cite.chapterTitle]
    .filter(Boolean)
    .join(" ")
  return [cite.grade != null ? `Grade ${cite.grade}` : "", cite.subject, chapter || cite.bookTitle, pages]
    .filter(Boolean)
    .join(" · ")
}

function ZaiMessageBubble({
  message,
  isLast,
  onPickOption,
}: {
  message: Message;
  isLast: boolean;
  onPickOption?: (value: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [showSources, setShowSources] = useState(false);
  const rowCount = message.resultCount ?? (Array.isArray(message.resultData) ? message.resultData.length : 0);
  // Expand data tables by default when there is structured data (not disambiguation picks)
  const [showDataTable, setShowDataTable] = useState(rowCount > 0 && rowCount <= 40);
  const { answer, fallback } = stripInlineSources(message.content || "");
  const storedCitations: Citation[] =
    message.citations && message.citations.length > 0
      ? message.citations
      : Array.isArray(message.queryUsed?.learnCitations)
        ? message.queryUsed.learnCitations
        : [];
  const sourceLines = storedCitations.length ? storedCitations.map(formatCitation) : fallback;
  const figures: TextbookFigure[] =
    message.figures && message.figures.length > 0
      ? message.figures
      : Array.isArray(message.queryUsed?.learnFigures)
        ? message.queryUsed.learnFigures
        : [];
  const isUser = message.role === "user";
  const hasData = Array.isArray(message.resultData) && message.resultData.length > 0;
  const isError = !!message.error;
  const pickOptions =
    !isUser &&
    (message.needsDisambiguation ||
      message.action === "ask_user" ||
      /which one did you mean/i.test(message.content || ""))
      ? extractDisambiguationOptions(message)
      : [];

  const placed = !isUser && !isError ? answerParts(answer, figures) : { parts: [], unused: [] }
  const handleCopy = () => {
    navigator.clipboard.writeText(stripFigureMarkers(answer));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const columnKeys =
    hasData && typeof message.resultData[0] === "object"
      ? Object.keys(message.resultData[0]).slice(0, 8)
      : [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className={cn(
        "group mb-6 flex min-w-0 gap-2.5 sm:gap-3",
        isUser ? "flex-row-reverse" : "flex-row"
      )}
    >
      {/* Avatar */}
      <div className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full">
        {isUser ? (
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/12 ring-1 ring-primary/15">
            <span className="text-[11px] font-semibold text-primary">You</span>
          </div>
        ) : (
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-violet-500/25 via-primary/20 to-indigo-500/15 ring-1 ring-primary/20 shadow-sm">
            <Sparkles className="h-4 w-4 text-primary" />
          </div>
        )}
      </div>

      {/* Bubble */}
      <div
        className={cn(
          "flex min-w-0 max-w-[92%] flex-col sm:max-w-[82%]",
          isUser ? "items-end" : "items-start"
        )}
      >
        <div
          className={cn(
            "min-w-0 max-w-full overflow-hidden rounded-2xl shadow-sm sm:px-5 sm:py-4",
            isUser
              ? "rounded-tr-md bg-gradient-to-br from-primary via-violet-600 to-indigo-700 px-3.5 py-2.5 text-sm leading-relaxed text-primary-foreground shadow-primary/15"
              : isError
                ? "rounded-tl-xl border border-destructive/20 bg-gradient-to-br from-destructive/[0.08] to-destructive/[0.03] px-4 py-3.5 text-sm text-destructive"
                : "rounded-tl-xl border border-border/50 bg-gradient-to-br from-card via-card to-primary/[0.03] px-4 py-3.5 text-sm leading-relaxed"
          )}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          ) : (
            <div className="zai-md min-w-0">
              {isError && (
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-destructive/90">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Something went wrong
                </div>
              )}
              {placed.parts.map((part, index) =>
                part.kind === "md" ? (
                  <ReactMarkdown
                    key={`md-${index}`}
                    remarkPlugins={[remarkGfm]}
                    components={markdownComponents}
                  >
                    {part.text}
                  </ReactMarkdown>
                ) : (
                  <div key={part.figure.id} className="my-3">
                    <TextbookFigureImage figure={part.figure} />
                  </div>
                )
              )}
              {placed.unused.length > 0 && (
                <div className={cn("mt-3 grid gap-2", placed.unused.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
                  {placed.unused.map((figure) => (
                    <TextbookFigureImage key={figure.id} figure={figure} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Meta chips for assistant answers */}
        {!isUser && !isError && (rowCount > 0 || message.queryUsed?.tool) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 px-0.5">
            {rowCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <Rows3 className="h-3 w-3" />
                {rowCount} row{rowCount !== 1 ? "s" : ""}
              </span>
            )}
            {message.queryUsed?.tool && (
              <span className="inline-flex items-center gap-1 rounded-full border border-violet-500/20 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-medium text-violet-700 dark:text-violet-300">
                <Sparkles className="h-3 w-3" />
                {String(message.queryUsed.tool).replace(/_/g, " ")}
              </span>
            )}
            {typeof message.queryUsed?.queryTimeMs === "number" && (
              <span className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-muted/40 px-2.5 py-0.5 text-[11px] text-muted-foreground">
                <Clock className="h-3 w-3" />
                {message.queryUsed.queryTimeMs}ms
              </span>
            )}
          </div>
        )}

        {!isUser && !isError && sourceLines.length > 0 && (
          <div className="mt-2 w-full overflow-hidden rounded-xl border border-border/60 bg-card/80 shadow-sm">
            <button
              type="button"
              onClick={() => setShowSources((open) => !open)}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-muted/40"
            >
              <BookOpen className="h-3.5 w-3.5 text-sky-700 dark:text-sky-300" />
              <span className="min-w-0 flex-1 font-medium text-foreground">
                Sources
                <span className="ml-1.5 font-normal text-muted-foreground">
                  {sourceLines.length}
                </span>
              </span>
              {showSources ? (
                <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              )}
            </button>
            <AnimatePresence initial={false}>
              {showSources && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-2 border-t border-border/40 px-3 py-2.5"
                >
                  {sourceLines.length > 0 && (
                    <ul className="space-y-1.5 text-[12px] leading-snug text-muted-foreground">
                      {sourceLines.map((line, i) => (
                        <li key={`${line}-${i}`} className="break-words">
                          {line}
                        </li>
                      ))}
                    </ul>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Disambiguation quick picks */}
        {pickOptions.length > 0 && onPickOption && (
          <div className="mt-2.5 flex max-w-full flex-col gap-2">
            <p className="px-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Tap to select
            </p>
            <div className="flex max-w-full flex-wrap gap-2">
              {pickOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onPickOption(opt.value)}
                  className="max-w-full truncate rounded-xl border border-primary/25 bg-gradient-to-r from-primary/10 to-violet-500/10 px-3.5 py-2 text-left text-xs font-semibold text-primary shadow-sm transition-all hover:border-primary/40 hover:from-primary/15 hover:to-violet-500/15 hover:shadow-md active:scale-[0.98]"
                  title={opt.label}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Source rows — API only includes resultData when ZAI_DEBUGGING=true */}
        {hasData && pickOptions.length === 0 && (
          <div className="mt-2.5 w-full max-w-[min(560px,calc(100vw-5rem))] overflow-hidden rounded-xl border border-border/60 bg-card/80 shadow-sm backdrop-blur-sm">
            <button
              type="button"
              onClick={() => setShowDataTable(!showDataTable)}
              className="flex w-full items-center gap-2 border-b border-border/40 bg-gradient-to-r from-primary/[0.06] via-violet-500/[0.04] to-transparent px-3 py-2.5 text-left text-xs transition-colors hover:from-primary/10"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Table className="h-3.5 w-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-foreground">
                  Data table
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {message.resultCount ?? message.resultData.length} record
                  {(message.resultCount ?? message.resultData.length) !== 1 ? "s" : ""}
                  {columnKeys.length ? ` · ${columnKeys.length} columns` : ""}
                </span>
              </span>
              {showDataTable ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </button>
            <AnimatePresence initial={false}>
              {showDataTable && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="max-h-[340px] overflow-auto scrollbar-thin">
                    <table className="w-full min-w-[280px] text-xs">
                      <thead className="sticky top-0 z-[1]">
                        <tr className="border-b border-border/50 bg-muted/80 backdrop-blur">
                          {columnKeys.map((key) => (
                            <th
                              key={key}
                              className="whitespace-nowrap px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                            >
                              {humanizeColumnHeader(key)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {message.resultData.slice(0, 50).map((row: any, i: number) => (
                          <tr
                            key={i}
                            className={cn(
                              "border-b border-border/25 transition-colors hover:bg-primary/[0.04]",
                              i % 2 === 0 ? "bg-background/40" : "bg-muted/20"
                            )}
                          >
                            {columnKeys.map((key) => (
                              <td
                                key={key}
                                className="whitespace-nowrap px-3 py-2 text-foreground/85"
                              >
                                <CellValue value={row[key]} columnKey={key} />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {(message.resultData.length > 50 ||
                    (message.resultCount ?? 0) > message.resultData.length) && (
                    <p className="border-t border-border/40 px-3 py-2 text-[11px] text-muted-foreground">
                      Showing {Math.min(50, message.resultData.length)} of{" "}
                      {message.resultCount ?? message.resultData.length} rows
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Query info */}
        {message.queryUsed?.filterSummary && (
          <p className="mt-1.5 px-1 text-[10px] text-muted-foreground/55">
            Filter: {message.queryUsed.filterSummary}
          </p>
        )}
      </div>

      {/* Copy button */}
      <button
        type="button"
        onClick={handleCopy}
        className={cn(
          "h-7 w-7 flex-shrink-0 rounded-md p-1 opacity-50 transition-opacity hover:bg-muted hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100",
          isLast && "opacity-100"
        )}
        title="Copy"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-success" />
        ) : (
          <Copy className="h-3.5 w-3.5 text-muted-foreground/50" />
        )}
      </button>
    </motion.div>
  );
}

/** Rich markdown render map for assistant messages */
const markdownComponents: ComponentProps<typeof ReactMarkdown>["components"] = {
  h1({ children }) {
    return (
      <h1 className="mb-2.5 mt-1 bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-base font-bold tracking-tight text-transparent sm:text-lg first:mt-0">
        {children}
      </h1>
    );
  },
  h2({ children }) {
    return (
      <h2 className="mb-2 mt-3 flex items-center gap-1.5 text-[15px] font-bold tracking-tight text-foreground first:mt-0 sm:text-base">
        {children}
      </h2>
    );
  },
  h3({ children }) {
    return (
      <h3 className="mb-1.5 mt-3 text-xs font-semibold uppercase tracking-wider text-primary/90 first:mt-0">
        {children}
      </h3>
    );
  },
  p({ children }) {
    return <p className="mb-2 text-[13px] leading-relaxed text-foreground/90 last:mb-0 sm:text-sm">{children}</p>;
  },
  strong({ children }) {
    return <strong className="font-semibold text-foreground">{children}</strong>;
  },
  em({ children }) {
    return <em className="text-foreground/75">{children}</em>;
  },
  ul({ children }) {
    return (
      <ul className="my-2 space-y-1.5 border-l-2 border-primary/25 pl-3 text-[13px] sm:text-sm">
        {children}
      </ul>
    );
  },
  ol({ children }) {
    return (
      <ol className="my-2 list-decimal space-y-1.5 pl-5 text-[13px] marker:font-semibold marker:text-primary sm:text-sm">
        {children}
      </ol>
    );
  },
  li({ children }) {
    return <li className="leading-relaxed text-foreground/90 pl-0.5">{children}</li>;
  },
  blockquote({ children }) {
    return (
      <blockquote className="my-2.5 rounded-r-lg border-l-4 border-amber-400/70 bg-amber-500/[0.08] px-3 py-2 text-[13px] text-foreground/85 sm:text-sm">
        {children}
      </blockquote>
    );
  },
  a({ children, ...props }) {
    return (
      <a
        className="font-medium text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary"
        target="_blank"
        rel="noopener noreferrer"
        {...props}
      >
        {children}
      </a>
    );
  },
  code({ className, children, ...props }) {
    const isInline = !className;
    if (isInline) {
      return (
        <code
          className="rounded-md border border-primary/15 bg-primary/[0.08] px-1.5 py-0.5 text-[12px] font-medium text-primary"
          {...props}
        >
          {children}
        </code>
      );
    }
    return (
      <pre className="my-2 overflow-x-auto rounded-xl border border-border/50 bg-muted/60 p-3 text-xs">
        <code className={className} {...props}>
          {children}
        </code>
      </pre>
    );
  },
  table({ children }) {
    return (
      <div className="my-3 overflow-hidden rounded-xl border border-border/50 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[220px] text-xs">{children}</table>
        </div>
      </div>
    );
  },
  thead({ children }) {
    return <thead className="bg-gradient-to-r from-primary/10 via-violet-500/8 to-transparent">{children}</thead>;
  },
  th({ children }) {
    return (
      <th className="whitespace-nowrap border-b border-border/40 px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {children}
      </th>
    );
  },
  td({ children }) {
    return (
      <td className="whitespace-nowrap border-b border-border/20 px-3 py-1.5 text-foreground/85">
        {children}
      </td>
    );
  },
  hr() {
    return <hr className="my-3 border-border/50" />;
  },
};

function humanizeColumnHeader(key: string): string {
  return key.split('.').pop()!
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, c => c.toUpperCase())
    .replace(/ Id$/i, ' ID')
    .trim();
}

function formatCellValue(val: any): string {
  if (val === null || val === undefined) return "—";
  if (typeof val === "boolean") return val ? "Yes" : "No";
  if (val instanceof Date || (typeof val === "string" && /^\d{4}-\d{2}-\d{2}T/.test(val))) {
    return new Date(val).toLocaleDateString();
  }
  if (typeof val === "number") {
    // Likely currency if large-ish integer-ish amount fields handled by CellValue
    return Number.isInteger(val) ? val.toLocaleString() : val.toLocaleString(undefined, { maximumFractionDigits: 2 });
  }
  if (typeof val === "object") return JSON.stringify(val).substring(0, 30);
  return String(val);
}

/** Colorful cell rendering for status / money / booleans */
function CellValue({ value, columnKey }: { value: any; columnKey: string }) {
  const key = columnKey.toLowerCase();

  if (value === null || value === undefined) {
    return <span className="text-muted-foreground/50">—</span>;
  }

  if (typeof value === "boolean") {
    return (
      <span
        className={cn(
          "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
          value
            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
            : "bg-muted text-muted-foreground"
        )}
      >
        {value ? "Yes" : "No"}
      </span>
    );
  }

  if (
    typeof value === "string" &&
    /status|state/.test(key) &&
    value.length < 24
  ) {
    const s = value.toLowerCase();
    const tone =
      /present|paid|active|approved|success/.test(s)
        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
        : /absent|reject|cancel|fail|inactive/.test(s)
          ? "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/20"
          : /pending|partial|late|draft/.test(s)
            ? "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/20"
            : "bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/20";
    return (
      <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize", tone)}>
        {value.replace(/_/g, " ")}
      </span>
    );
  }

  if (
    typeof value === "number" &&
    /amount|fee|paid|pending|total|price|salary/.test(key)
  ) {
    return (
      <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
        ₹{value.toLocaleString()}
      </span>
    );
  }

  if (typeof value === "number" && /percent|%|pct/.test(key)) {
    const good = value >= 75;
    const mid = value >= 50;
    return (
      <span
        className={cn(
          "inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
          good
            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
            : mid
              ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
              : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
        )}
      >
        {value}%
      </span>
    );
  }

  return <span>{formatCellValue(value)}</span>;
}
