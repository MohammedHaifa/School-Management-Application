import { getPushVapidKey, savePushSubscription } from "@/lib/api/communication"

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")
  const raw = window.atob(base64)
  const output = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i)
  }
  return output
}

export function notificationPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported"
  return Notification.permission
}

export async function ensureServiceWorkerRegistration() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null
  const standalone = window.matchMedia("(display-mode: standalone)").matches
  if (process.env.NODE_ENV !== "production" && !standalone) {
    return navigator.serviceWorker.getRegistration()
  }
  const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" })
  void registration.update()
  return registration
}

export async function subscribeToWebPush(): Promise<{ ok: boolean; reason?: string }> {
  if (typeof window === "undefined") return { ok: false, reason: "unsupported" }
  if (!("Notification" in window) || !("PushManager" in window) || !("serviceWorker" in navigator)) {
    return { ok: false, reason: "unsupported" }
  }

  const vapid = await getPushVapidKey()
  if (!vapid?.configured || !vapid.publicKey) {
    return { ok: false, reason: "not_configured" }
  }

  let permission = Notification.permission
  if (permission === "default") {
    permission = await Notification.requestPermission()
  }
  if (permission !== "granted") {
    return { ok: false, reason: "denied" }
  }

  const registration = await ensureServiceWorkerRegistration()
  if (!registration) return { ok: false, reason: "no_service_worker" }

  const existing = await registration.pushManager.getSubscription()
  const subscription =
    existing ||
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapid.publicKey),
    }))
  await savePushSubscription(subscription.toJSON())
  return { ok: true }
}
