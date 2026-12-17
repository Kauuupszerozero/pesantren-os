import { supabase } from "./supabase";

export const VAPID_PUBLIC_KEY =
  "BPENwVoMQy6zOt3JI5iauhJNmSiEHrNLEkpqcfgTTem5rDzOOQCBTPQNNShXwaSRnDstT_1t0NVQf4bsX9UoN10";

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray.buffer as ArrayBuffer;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

export async function subscribeUserToWebPush(userId: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (!isWebPushSupported()) {
    return { ok: false, error: "Perangkat tidak mendukung Web Push." };
  }
  if (!supabase) {
    return { ok: false, error: "Supabase belum terkonfigurasi." };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return {
        ok: false,
        error: "Izin notifikasi ditolak. Aktifkan di pengaturan HP/browser.",
      };
    }

    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }

    const json = subscription.toJSON();
    const endpoint = json.endpoint;
    const p256dh = json.keys?.p256dh;
    const auth = json.keys?.auth;

    if (!endpoint || !p256dh || !auth) {
      return { ok: false, error: "Data langganan push tidak lengkap." };
    }

    const { error } = await supabase.from("push_subscriptions").upsert(
      {
        user_id: userId,
        endpoint,
        p256dh,
        auth,
        user_agent: navigator.userAgent.slice(0, 240),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" }
    );

    if (error) {
      return { ok: false, error: error.message };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Gagal mendaftarkan notifikasi latar belakang.",
    };
  }
}

export async function triggerBackgroundPush(params: {
  title: string;
  message: string;
  targetRoles: string[];
  url?: string;
}): Promise<number> {
  if (!supabase) return 0;
  try {
    const { data, error } = await supabase.functions.invoke("send-push", {
      body: {
        title: params.title,
        message: params.message,
        target_roles: params.targetRoles,
        url: params.url ?? "/notifikasi",
      },
    });
    if (error) return 0;
    return Number((data as { sent?: number } | null)?.sent ?? 0);
  } catch {
    return 0;
  }
}
