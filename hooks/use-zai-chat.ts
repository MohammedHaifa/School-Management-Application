"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useIsCompanySession } from "@/hooks/use-is-company-session";
import { useAuthStore } from "@/stores/auth-store";
import { useZaiSurfaceStore } from "@/stores/zai-surface-store";
import { toast } from "sonner";

interface ZaiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  queryUsed?: any;
  resultData?: any;
  resultCount?: number;
  error?: string;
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
  createdAt: string;
}

interface ZaiChat {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  _count?: { messages: number };
}

interface UseZaiChatReturn {
  chats: ZaiChat[];
  activeChatId: string | null;
  messages: ZaiMessage[];
  isLoading: boolean;
  isGenerating: boolean;
  error: string | null;
  setActiveChat: (chatId: string) => void;
  createNewChat: () => void;
  sendMessage: (content: string, studentIdOverride?: string | null) => Promise<void>;
  deleteChat: (chatId: string) => Promise<void>;
  refreshChats: () => Promise<void>;
  selectedStudentId: string | null;
  setSelectedStudentId: (id: string | null) => void;
}

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "/api";

export function useZaiChat(): UseZaiChatReturn {
  const token = useAuthStore((s) => s.token);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const skip = useIsCompanySession();
  const surface = useZaiSurfaceStore((s) => s.surface);
  const [chats, setChats] = useState<ZaiChat[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ZaiMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const getAuthHeaders = useCallback(() => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    // Optional in-memory Bearer; cookie is primary after refresh.
    // School tenant comes from JWT/cookie (#11), not x-tenant-id.
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    return headers;
  }, [token]);

  const refreshChats = useCallback(async () => {
    if (skip || !isAuthenticated) return;
    try {
      const res = await fetch(`${API_BASE}/query-bot`, {
        headers: getAuthHeaders(),
        credentials: "include",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Unable to load conversations");
      }

      setChats(data?.chats || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load conversations");
    }
  }, [getAuthHeaders, isAuthenticated, skip]);

  const fetchMessages = useCallback(async (chatId: string) => {
    if (skip || !isAuthenticated) return;
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/query-bot?chatId=${chatId}`, {
        headers: getAuthHeaders(),
        credentials: "include",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Failed to load messages");
      }

      setMessages(data?.messages || []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load messages");
    } finally {
      setIsLoading(false);
    }
  }, [getAuthHeaders, isAuthenticated, skip]);

  const setActiveChat = useCallback((chatId: string) => {
    setActiveChatId(chatId);
    setError(null);
    fetchMessages(chatId);
  }, [fetchMessages]);

  const createNewChat = useCallback(() => {
    setActiveChatId(null);
    setMessages([]);
    setError(null);
  }, []);

  const sendMessage = useCallback(async (content: string, studentIdOverride?: string | null) => {
    if (skip) return;
    if (!isAuthenticated) {
      toast.error("Please log in to use ZAI");
      return;
    }
    const studentId = studentIdOverride || selectedStudentId || undefined;

    // Add user message optimistically
    const tempUserMsg: ZaiMessage = {
      id: `temp-${Date.now()}`,
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);
    setIsGenerating(true);
    setError(null);

    try {
      const endpoint = surface === "academics" ? `${API_BASE}/learn/ask` : `${API_BASE}/query-bot`
      const res = await fetch(endpoint, {
        method: "POST",
        headers: getAuthHeaders(),
        credentials: "include",
        body: JSON.stringify({
          question: content,
          chatId: activeChatId || undefined,
          surface,
          studentId,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || data.summary || "Failed to get a response");
      }

      // Add assistant response
      const assistantMsg: ZaiMessage = {
        id: `resp-${Date.now()}`,
        role: "assistant",
        content: data.summary || "",
        resultData: data.data,
        resultCount: data.rowCount,
        queryUsed: data.queryUsed,
        error: data.error || undefined,
        action: data.action,
        needsDisambiguation: !!data.needsDisambiguation || data.action === "ask_user",
        citations: data.citations,
        figures: data.figures,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);

      // Set active chat ID if this was a new chat
      if (!activeChatId && data.chatId) {
        setActiveChatId(data.chatId);
      }

      // Refresh chat list
      refreshChats();
    } catch (err: any) {
      const errorMsg = err.message || "Something went wrong";
      setError(errorMsg);
      const errorAssistantMsg: ZaiMessage = {
        id: `err-${Date.now()}`,
        role: "assistant",
        content: `I couldn't complete that request. ${errorMsg}`,
        error: errorMsg,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorAssistantMsg]);
    } finally {
      setIsGenerating(false);
    }
  }, [skip, isAuthenticated, activeChatId, getAuthHeaders, refreshChats, surface, selectedStudentId]);

  const deleteChat = useCallback(async (chatId: string) => {
    if (skip || !isAuthenticated) return;
    try {
      const res = await fetch(`${API_BASE}/query-bot?chatId=${chatId}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
        credentials: "include",
      });
      if (res.ok) {
        if (activeChatId === chatId) {
          setActiveChatId(null);
          setMessages([]);
        }
        refreshChats();
        toast.success("Chat deleted");
      }
    } catch {
      toast.error("Failed to delete chat");
    }
  }, [skip, isAuthenticated, activeChatId, getAuthHeaders, refreshChats]);

  // Load chats on mount / when session becomes available
  useEffect(() => {
    if (!skip && isAuthenticated) {
      refreshChats();
    }
  }, [skip, isAuthenticated, refreshChats]);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return {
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
    refreshChats,
    selectedStudentId,
    setSelectedStudentId,
  };
}
