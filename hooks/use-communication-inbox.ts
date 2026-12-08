"use client";

import { useState, useCallback } from "react";
import type { CommunicationRecipient } from "@/lib/api/communication";
import * as communicationApi from "@/lib/api/communication";
import { useIsCompanySession } from "@/hooks/use-is-company-session";

export function useCommunicationInbox(params?: { isRead?: boolean; limit?: number; offset?: number }) {
  const skip = useIsCompanySession();
  const [items, setItems] = useState<CommunicationRecipient[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    if (skip) {
      setItems([]);
      setTotal(0);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await communicationApi.getInbox(params);
      setItems(result.items);
      setTotal(result.total);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [JSON.stringify(params), skip]);

  return { items, total, loading, error, refetch: fetch };
}

export function useAcknowledgeCommunication() {
  const skip = useIsCompanySession();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const acknowledge = useCallback(async (communicationId: string, action?: "viewed" | "acknowledged"): Promise<CommunicationRecipient | null> => {
    if (skip) return null;
    setLoading(true);
    setError(null);
    try {
      return await communicationApi.acknowledgeCommunication(communicationId, action);
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [skip]);

  const markAllRead = useCallback(async (): Promise<number> => {
    if (skip) return 0;
    setLoading(true);
    setError(null);
    try {
      const result = await communicationApi.markAllInboxRead();
      return result?.updated ?? 0;
    } catch (err: any) {
      setError(err.message);
      return 0;
    } finally {
      setLoading(false);
    }
  }, [skip]);

  return { acknowledge, markAllRead, loading, error };
}
