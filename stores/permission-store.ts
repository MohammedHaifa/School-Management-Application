import { create } from 'zustand';
import { apiClient } from '@/lib/api/client';
import type { ApiResponse } from '@/lib/api/types';
import { findModuleByRoute } from '@/lib/modules/product-modules.js';
import { mergeCorporateIdentity } from '@/lib/auth/corporate-session.js';
import { useAuthStore } from '@/stores/auth-store';

// ─────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────

interface RoleInfo {
  id: string;
  name: string;
}

interface AuthContextResponse {
  user: {
    userId: string;
    email: string;
    fullName: string | null;
    tenantId: string;
    userType: string;
    corporateAdminId?: string | null;
    corporateId?: string | null;
    corporateUserId?: string | null;
    corporateName?: string | null;
  };
  roles: RoleInfo[];
  groups: string[];
  permissions: string[];
  scopes: {
    sections: string[] | null;
    students: string[] | null;
    subjects: string[] | null;
    enrollments: string[] | null;
    transport: string[] | null;
  };
  entitlements?: {
    enabled: string[];
  };
}

interface PermissionState {
  roles: RoleInfo[];
  groups: string[];
  permissions: Set<string>;
  scopes: AuthContextResponse['scopes'] | null;
  enabledModules: Set<string>;
  entitlementsLoaded: boolean;
  isLoaded: boolean;
  isLoading: boolean;
  error: string | null;
  /** User whose /auth/permissions payload is currently in the store */
  loadedUserId: string | null;

  // Check methods
  hasPermission: (code: string) => boolean;
  hasExactPermission: (code: string) => boolean;
  hasAnyPermission: (codes: string[]) => boolean;
  hasAllPermissions: (codes: string[]) => boolean;
  isModuleEnabled: (key: string) => boolean;
  isHrefEntitled: (href: string) => boolean;

  // Scope checks
  canAccessSection: (sectionId: string) => boolean;
  canAccessStudent: (studentId: string) => boolean;
  canAccessSubject: (subjectId: string) => boolean;
  canAccessEnrollment: (enrollmentId: string) => boolean;
  canAccessTransport: (transportId: string) => boolean;

  // Lifecycle
  load: () => Promise<void>;
  reset: () => void;
}

// ─────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────

function hasPermissionImpl(permissions: Set<string>, code: string): boolean {
  if (!permissions || permissions.size === 0) return false;
  if (!code) return false;

  // Super admin bypass
  if (permissions.has('admin:super')) return true;

  // Exact match
  if (permissions.has(code)) return true;

  // Module wildcard: "students:*"
  const parts = code.split(':');
  const module = parts[0];
  if (permissions.has(`${module}:*`)) return true;

  // Scoped permission grants base: "attendance:mark:section" → "attendance:mark"
  const action = parts.length >= 2 ? parts[1] : null;
  if (action) {
    const basePrefix = `${module}:${action}:`;
    for (const perm of permissions) {
      if (perm.startsWith(basePrefix)) return true;
    }
  }

  return false;
}

/** Unscoped check: admin:super and module:* pass; :own does not satisfy the base code. */
function hasExactPermissionImpl(permissions: Set<string>, code: string): boolean {
  if (!permissions || permissions.size === 0) return false;
  if (!code) return false;
  if (permissions.has("admin:super")) return true;
  if (permissions.has(code)) return true;
  const module = code.split(":")[0];
  return permissions.has(`${module}:*`);
}

function canAccessImpl(resourceSet: string[] | null | undefined, id: string): boolean {
  if (resourceSet === null || resourceSet === undefined) return true; // unrestricted
  if (!Array.isArray(resourceSet)) return true;
  return resourceSet.includes(id);
}

// ─────────────────────────────────────────────────────────────────────
// Store
// ─────────────────────────────────────────────────────────────────────

let permissionLoadSeq = 0;

export const usePermissionStore = create<PermissionState>()((set, get) => ({
  roles: [],
  groups: [],
  permissions: new Set(),
  scopes: null,
  enabledModules: new Set(),
  entitlementsLoaded: false,
  isLoaded: false,
  isLoading: false,
  error: null,
  loadedUserId: null,

  hasPermission: (code: string) => {
    return hasPermissionImpl(get().permissions, code);
  },

  hasExactPermission: (code: string) => {
    return hasExactPermissionImpl(get().permissions, code);
  },

  hasAnyPermission: (codes: string[]) => {
    return codes.some((code) => hasPermissionImpl(get().permissions, code));
  },

  hasAllPermissions: (codes: string[]) => {
    return codes.every((code) => hasPermissionImpl(get().permissions, code));
  },

  isModuleEnabled: (key: string) => {
    const state = get();
    if (!state.entitlementsLoaded) return true;
    return state.enabledModules.has(key);
  },

  isHrefEntitled: (href: string) => {
    const state = get();
    if (!state.entitlementsLoaded) return true;
    const mod = findModuleByRoute(href);
    if (!mod) return true;
    return state.enabledModules.has(mod.key);
  },

  canAccessSection: (sectionId: string) => {
    const scopes = get().scopes;
    return canAccessImpl(scopes?.sections, sectionId);
  },

  canAccessStudent: (studentId: string) => {
    const scopes = get().scopes;
    return canAccessImpl(scopes?.students, studentId);
  },

  canAccessSubject: (subjectId: string) => {
    const scopes = get().scopes;
    return canAccessImpl(scopes?.subjects, subjectId);
  },

  canAccessEnrollment: (enrollmentId: string) => {
    const scopes = get().scopes;
    return canAccessImpl(scopes?.enrollments, enrollmentId);
  },

  canAccessTransport: (transportId: string) => {
    const scopes = get().scopes;
    return canAccessImpl(scopes?.transport, transportId);
  },

  load: async () => {
    const requestId = ++permissionLoadSeq;
    set({ isLoading: true, error: null });

    try {
      const response = await apiClient.get<ApiResponse<AuthContextResponse>>('/auth/permissions');
      if (requestId !== permissionLoadSeq) return;

      if (response.status === 'success' && response.data) {
        const current = useAuthStore.getState().user;
        const merged = mergeCorporateIdentity(current, response.data.user);
        if (merged && merged !== current) {
          useAuthStore.setState({ user: merged });
        }
        set({
          roles: response.data.roles ?? [],
          groups: response.data.groups ?? [],
          permissions: new Set(response.data.permissions ?? []),
          scopes: response.data.scopes ?? null,
          enabledModules: new Set(response.data.entitlements?.enabled ?? []),
          entitlementsLoaded: Array.isArray(response.data.entitlements?.enabled),
          isLoaded: true,
          isLoading: false,
          error: null,
          loadedUserId: response.data.user?.userId ?? null,
        });
      } else {
        throw new Error(response.message || 'Failed to load permissions');
      }
    } catch (error) {
      if (requestId !== permissionLoadSeq) return;
      console.error('[PermissionStore] Failed to load permissions:', error);
      set({
        isLoaded: true, // Mark as loaded so UI can render with defaults
        isLoading: false,
        error: (error as Error).message ?? 'Failed to load permissions',
      });
    }
  },

  reset: () => {
    permissionLoadSeq += 1;
    set({
      roles: [],
      groups: [],
      permissions: new Set(),
      scopes: null,
      enabledModules: new Set(),
      entitlementsLoaded: false,
      isLoaded: false,
      isLoading: false,
      error: null,
      loadedUserId: null,
    });
  },
}));