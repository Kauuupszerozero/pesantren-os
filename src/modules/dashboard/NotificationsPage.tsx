import { useCallback, useEffect, useState } from "react";
import { Bell, Check, CheckCheck, Loader2 } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export function NotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    if (!supabase || !user) return;
    setLoading(true);
    const { data } = await supabase
      .from("notifications")
      .select("id, title, message, is_read, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    setItems((data as NotificationRow[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const markAsRead = async (id: string) => {
    if (!supabase) return;
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
    await loadNotifications();
  };

  const markAllRead = async () => {
    if (!supabase || !user) return;
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", user.id)
      .eq("is_read", false);
    await loadNotifications();
  };

  const unreadCount = items.filter((i) => !i.is_read).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary font-heading">
            Pusat Notifikasi
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pemberitahuan khusus akun Anda.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-secondary/10 text-secondary text-xs font-semibold shrink-0"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Tandai Semua</span>
          </button>
        )}
      </div>

      <div className="bg-surface rounded-2xl border border-slate-200 divide-y divide-slate-100">
        {loading ? (
          <div className="p-6 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-secondary" />
            <span>Memuat notifikasi...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Bell className="w-7 h-7 text-slate-300 mx-auto" />
            <p className="text-xs text-slate-500">
              Belum ada notifikasi untuk Anda.
            </p>
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className={`p-4 flex items-start justify-between gap-3 ${
                item.is_read ? "opacity-70" : "bg-emerald-50/30"
              }`}
            >
              <div className="space-y-1 min-w-0">
                <p className="text-sm font-bold text-primary">{item.title}</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {item.message}
                </p>
                <p className="text-[11px] text-slate-400">
                  {new Date(item.created_at).toLocaleString("id-ID")}
                </p>
              </div>
              {!item.is_read && (
                <button
                  type="button"
                  onClick={() => void markAsRead(item.id)}
                  aria-label="Tandai dibaca"
                  className="p-2 rounded-lg bg-secondary/10 text-secondary shrink-0"
                >
                  <Check className="w-4 h-4" />
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
