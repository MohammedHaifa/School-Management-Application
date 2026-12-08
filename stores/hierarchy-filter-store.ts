import { create } from "zustand"
import { persist, createJSONStorage } from "zustand/middleware"

export interface HierarchyFilterValues {
  courseId?: string
  gradeId?: string
  sectionId?: string
}

interface HierarchyFilterState extends HierarchyFilterValues {
  setFilters: (values: HierarchyFilterValues) => void
  /** Merge patch (undefined keys clear that level when cascading from HierarchicalFilter) */
  patchFilters: (values: HierarchyFilterValues) => void
  resetFilters: () => void
}

const empty: HierarchyFilterValues = {
  courseId: undefined,
  gradeId: undefined,
  sectionId: undefined,
}

/**
 * Shared Course → Grade → Section selection across dashboard pages.
 * Session-scoped so a working context follows navigation without lasting forever.
 */
export const useHierarchyFilterStore = create<HierarchyFilterState>()(
  persist(
    (set) => ({
      ...empty,
      setFilters: (values) =>
        set({
          courseId: values.courseId || undefined,
          gradeId: values.gradeId || undefined,
          sectionId: values.sectionId || undefined,
        }),
      patchFilters: (values) =>
        set((state) => ({
          courseId: values.courseId !== undefined ? values.courseId || undefined : state.courseId,
          gradeId: values.gradeId !== undefined ? values.gradeId || undefined : state.gradeId,
          sectionId:
            values.sectionId !== undefined ? values.sectionId || undefined : state.sectionId,
        })),
      resetFilters: () => set({ ...empty }),
    }),
    {
      name: "hierarchy-filter-storage",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        courseId: state.courseId,
        gradeId: state.gradeId,
        sectionId: state.sectionId,
      }),
    },
  ),
)

export function getHierarchyFilters(): HierarchyFilterValues {
  const { courseId, gradeId, sectionId } = useHierarchyFilterStore.getState()
  return { courseId, gradeId, sectionId }
}

export function hasHierarchyFilters(values: HierarchyFilterValues | undefined | null): boolean {
  return Boolean(values?.courseId || values?.gradeId || values?.sectionId)
}
