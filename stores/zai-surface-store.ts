import { create } from "zustand"
import { persist } from "zustand/middleware"
import { resolveZaiSurface, type ZaiSurface } from "@/lib/zai/surfaces"

export type { ZaiSurface }

type ZaiSurfaceState = {
  surface: ZaiSurface
  setSurface: (surface: ZaiSurface) => void
}

export const useZaiSurfaceStore = create<ZaiSurfaceState>()(
  persist(
    (set) => ({
      surface: "learn",
      setSurface: (surface) => set({ surface: resolveZaiSurface(surface) }),
    }),
    {
      name: "zai-surface",
      merge: (persisted, current) => {
        const saved = persisted as Partial<ZaiSurfaceState> | undefined
        return {
          ...current,
          ...saved,
          surface: resolveZaiSurface(saved?.surface ?? current.surface),
        }
      },
    },
  ),
)
