import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Bell,
  CheckSquare,
  Loader2,
  RefreshCw,
  Users,
  Wallet,
} from "lucide-react";
import { useAuth } from "../users/AuthContext";
import {
  fetchDashboardSummary,
  type DashboardSummary,
} from "./dashboardService";

export function DashboardPage() {
  const { profile, user, roles, hasRole } = useAuth();
  const displayName = profile?.fullName || user?.email || "Pengguna";
  const canViewAdminMetrics = hasRole(["pimpinan_pondok", "admin_sekretariat"]);
  const canViewFinance = hasRole([
    "pimpinan_pondok",
    "bendahara",
    "admin_sekretariat",
  ]);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDashboardSummary(canViewAdminMetrics);
      setSummary(data);
    } catch {
      setError("Gagal memuat ringkasan dashboard. Periksa koneksi atau migrasi SQL.");
    } finally {
      setLoading(false);
    }
  }, [canViewAdminMetrics]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <div className="space-y-4">
      <section className="bg-primary text-white rounded-2xl p-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-wider text-accent font-semibold">
            M01 • Dashboard Terpadu
          </p>
          <h1 className="text-xl font-bold mt-1 font-heading truncate">
            Assalamu&apos;alaikum, {displayName}
          </h1>
          <p className="text-xs text-slate-200 mt-1.5">
            Peran:{" "}
            <span className="font-semibold text-white">
              {roles.length > 0
                ? roles.map((r) => r.roleName).join(", ")
                : "Belum ditetapkan"}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          aria-label="Muat ulang dashboard"
          className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </section>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl p-4 text-xs flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold shrink-0"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {loading && !summary ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-secondary" />
          <p className="text-xs text-slate-500">Memuat data dashboard...</p>
        </div>
      ) : (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-surface rounded-2xl border border-slate-200 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-medium">
                  Pengguna Aktif
                </span>
                <Users className="w-4 h-4 text-primary" />
              </div>
              <p className="text-2xl font-bold text-primary font-heading mt-2">
                {summary?.activeUsersCount !== null &&
                summary?.activeUsersCount !== undefined
                  ? summary.activeUsersCount
                  : "—"}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {canViewAdminMetrics ? "Akun terdaftar" : "Khusus pimpinan/admin"}
              </p>
            </div>

            <Link
              to="/tugas"
              className="bg-surface rounded-2xl border border-slate-200 p-4 hover:border-secondary transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-medium">
                  Tugas Aktif
                </span>
                <CheckSquare className="w-4 h-4 text-secondary" />
              </div>
              <p className="text-2xl font-bold text-primary font-heading mt-2">
                {summary?.pendingTasksCount ?? 0}
              </p>
              <p className="text-[11px] text-secondary font-medium mt-1">
                Belum selesai
              </p>
            </Link>

            <Link
              to="/notifikasi"
              className="bg-surface rounded-2xl border border-slate-200 p-4 hover:border-secondary transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-medium">
                  Notifikasi
                </span>
                <Bell className="w-4 h-4 text-accent-dark" />
              </div>
              <p className="text-2xl font-bold text-primary font-heading mt-2">
                {summary?.unreadNotificationsCount ?? 0}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">Belum dibaca</p>
            </Link>

            <Link
              to={canViewFinance ? "/modul/keuangan" : "/modul"}
              className="bg-surface rounded-2xl border border-slate-200 p-4 hover:border-secondary transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-medium">
                  {canViewFinance ? "Keuangan" : "Direktori"}
                </span>
                <Wallet className="w-4 h-4 text-secondary" />
              </div>
              <p className="text-sm font-bold text-primary font-heading mt-3">
                {canViewFinance ? "Modul M04 Siap Dibangun" : "Lihat Modul"}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {canViewFinance ? "Akses bendahara/pimpinan" : "Akses operasional"}
              </p>
            </Link>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-primary font-heading">
                  Tugas Belum Selesai
                </h2>
                <Link
                  to="/tugas"
                  className="text-xs font-semibold text-secondary inline-flex items-center gap-1"
                >
                  <span>Kelola</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {summary && summary.pendingTasks.length > 0 ? (
                <ul className="divide-y divide-slate-100">
                  {summary.pendingTasks.map((task) => (
                    <li
                      key={task.id}
                      className="py-2.5 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-medium text-slate-700 truncate">
                        {task.title}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                        {task.status === "in_progress" ? "Dikerjakan" : "Menunggu"}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500 py-3">
                  Belum ada tugas aktif. Tambahkan tugas baru melalui menu Tugas.
                </p>
              )}
            </div>

            <div className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-primary font-heading">
                  Notifikasi Terbaru
                </h2>
                <Link
                  to="/notifikasi"
                  className="text-xs font-semibold text-secondary inline-flex items-center gap-1"
                >
                  <span>Semua</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {summary && summary.recentNotifications.length > 0 ? (
                <ul className="divide-y divide-slate-100">
                  {summary.recentNotifications.map((item) => (
                    <li key={item.id} className="py-2.5 space-y-0.5">
                      <p className="text-xs font-semibold text-primary">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {item.message}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500 py-3">
                  Tidak ada notifikasi baru yang belum dibaca.
                </p>
              )}
            </div>
          </section>

          {canViewAdminMetrics && (
            <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-secondary" />
                <h2 className="text-sm font-bold text-primary font-heading">
                  Aktivitas Terbaru (Audit Log)
                </h2>
              </div>

              {summary && summary.recentActivities.length > 0 ? (
                <ul className="divide-y divide-slate-100">
                  {summary.recentActivities.map((act) => (
                    <li
                      key={act.id}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-slate-700 font-medium">
                        {act.action} ({act.tableName})
                      </span>
                      <span className="text-slate-400 text-[11px] shrink-0">
                        {new Date(act.createdAt).toLocaleDateString("id-ID")}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">
                  Belum ada catatan aktivitas sistem.
                </p>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
