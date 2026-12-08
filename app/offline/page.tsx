import Image from "next/image"

export const metadata = {
  title: "Offline",
  robots: { index: false, follow: false },
}

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-background px-6 text-center">
      <Image
        src="/icons/icon-192.png"
        alt="EduX"
        width={72}
        height={72}
        className="rounded-2xl shadow-sm"
        priority
      />
      <div className="space-y-2">
        <h1 className="text-xl font-semibold tracking-tight">You are offline</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          EduX needs an internet connection to load school data. Reconnect and try again.
        </p>
      </div>
    </main>
  )
}
