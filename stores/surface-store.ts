import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { AppSurface } from "@/lib/auth/surface-mode"
import { SURFACE_STORAGE_KEY } from "@/lib/auth/surface-mode"

interface SurfaceState {
  /** Active product surface for dual staff+parent users */
  mode: AppSurface
  setMode: (mode: AppSurface) => void
  toggleMode: () => void
  /** Reset when logging out (optional; persist keeps last preference) */
  resetToStaff: () => void
}

export const useSurfaceStore = create<SurfaceState>()(
  persist(
    (set, get) => ({
      mode: "staff",
      setMode: (mode) => set({ mode }),
      toggleMode: () =>
        set({ mode: get().mode === "staff" ? "parent" : "staff" }),
      resetToStaff: () => set({ mode: "staff" }),
    }),
    {
      name: SURFACE_STORAGE_KEY,
      partialize: (s) => ({ mode: s.mode }),
    },
  ),
)

/** Read preferred surface outside React (e.g. login handler). */
export function getPreferredSurface(): AppSurface {
  try {
    if (typeof window === "undefined") return "staff"
    const raw = localStorage.getItem(SURFACE_STORAGE_KEY)
    if (!raw) return "staff"
    const parsed = JSON.parse(raw) as { state?: { mode?: AppSurface } }
    const mode = parsed?.state?.mode
    return mode === "parent" ? "parent" : "staff"
  } catch {
    return "staff"
  }
}
