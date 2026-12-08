import { App } from "@capacitor/app"
import { Capacitor, registerPlugin } from "@capacitor/core"

interface EduXSessionPlugin {
  clear(): Promise<void>
  installDomain(): Promise<{ domain?: string | null }>
}

const EduXSession = registerPlugin<EduXSessionPlugin>("EduXSession", {
  web: () => ({
    clear: async () => {},
    installDomain: async () => ({ domain: null }),
  }),
})

export function isEduXNativeApp(): boolean {
  if (typeof window === "undefined") return false
  return navigator.userAgent.includes("EduXApp") || Capacitor.isNativePlatform()
}

function domainFromUrl(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    return new URL(url).searchParams.get("domain")
  } catch {
    return null
  }
}

/** Domain from an Android/iOS link that opened the app, if the WebView URL itself has none. */
export async function domainFromAppLaunch(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null
  try {
    const launch = await App.getLaunchUrl()
    return domainFromUrl(launch?.url)
  } catch {
    return null
  }
}

/** Play install referrer (`domain=`), used the first time the Android app opens. */
export async function domainFromInstallReferrer(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null
  try {
    const result = await EduXSession.installDomain()
    const domain = result?.domain?.trim()
    return domain || null
  } catch {
    return null
  }
}

/** Clears WebView cookies so a shared phone does not keep the previous school session. */
export async function clearEduXWebViewSession(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    await EduXSession.clear()
  } catch {
    // The landing page still drops its saved host in localStorage.
  }
}
