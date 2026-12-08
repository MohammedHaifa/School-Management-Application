import { AppLoader } from "@/components/shared/app-loader"

export default function Loading() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <AppLoader label="Loading" />
    </div>
  )
}
