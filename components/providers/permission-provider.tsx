"use client";

import { useEffect } from "react";
import { usePermissionStore } from "@/stores/permission-store";
import { useAuthStore } from "@/stores/auth-store";

/**
 * PermissionProvider loads the user's authorization context (roles, permissions,
 * scopes) from GET /api/auth/permissions once the user is authenticated.
 *
 * Session is cookie-based: loads when isAuthenticated becomes true (login or
 * rehydrate), resets on logout. API auth uses the httpOnly cookie.
 *
 * Wrap this around your authenticated route tree. It must sit inside AuthGuard.
 */
function sessionUserId(user: { id?: string; userId?: string } | null | undefined) {
  return user?.id || user?.userId || null;
}

export function PermissionProvider({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userId = useAuthStore((s) => sessionUserId(s.user));

  useEffect(() => {
    const { load, reset, loadedUserId, isLoaded, isLoading } = usePermissionStore.getState();
    if (!isAuthenticated) {
      if (isLoaded || isLoading || loadedUserId) reset();
      return;
    }
    // Same signed-in user: do not reset. Resetting flips isLoaded off and
    // PagePermissionGate unmounts the route (including any nested provider),
    // which remounts, resets again, and spins forever.
    if (userId && loadedUserId === userId && isLoaded) return;
    if (isLoading && (!loadedUserId || loadedUserId === userId)) return;
    reset();
    void load();
  }, [isAuthenticated, userId]);

  return <>{children}</>;
}