import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Bell,
  CheckCircle2,
  CheckSquare,
  Clock,
  CreditCard,
  GraduationCap,
  Loader2,
  RefreshCw,
  Users,
  Wallet,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";
import {
  fetchDashboardSummary,
  type DashboardSummary,
} from "./dashboardService";

interface WaliChildPaymentSummary {
  studentName: string | null;
  studentPhotoUrl: string | null;
  paidMonths: number[];
  unpaidOtherCount: number;
}

const ACADEMIC_SLOTS = [
  { label: "Jul", month: 7, offset: 0 },
  { label: "Agu", month: 8, offset: 0 },
  { label: "Sep", month: 9, offset: 0 },
  { label: "Okt", month: 10, offset: 0 },
  { label: "Nov", month: 11, offset: 0 },
  { label: "Des", month: 12, offset: 0 },
  { label: "Jan", month: 1, offset: 1 },
  { label: "Feb", month: 2, offset: 1 },
  { label: "Mar", month: 3, offset: 1 },
  { label: "Apr", month: 4, offset: 1 },
  { label: "Mei", month: 5, offset: 1 },
  { label: "Jun", month: 6, offset: 1 },
];

export function DashboardPage() {
  const { profile, user, roles, hasRole } = useAuth();
  const displayName = profile?.fullName || user?.email || "Pengguna";

  const isWaliOnly =
    hasRole("wali_santri") &&
    !hasRole([
      "pimpinan_pondok",
      "admin_it",
      "admin_sekretariat",
      "bendahara",
      "kepala_bagian",
      "ustaz_pengurus",
    ]);

  const canViewAdminMetrics = hasRole([
    "pimpinan_pondok",
    "admin_it",
    "admin_sekretariat",
  ]);
  const canViewFinance = hasRole([
    "pimpinan_pondok",
    "admin_it",
    "bendahara",
    "admin_sekretariat",
  ]);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [waliSummary, setWaliSummary] = useState<WaliChildPaymentSummary>({
    studentName: null,
    studentPhotoUrl: null,
    paidMonths: [],
    unpaidOtherCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const now = new Date();
  const currentYear = now.getMonth() + 1 >= 7 ? now.getFullYear() : now.getFullYear() - 1;

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDashboardSummary(canViewAdminMetrics);
      setSummary(data);

      if (isWaliOnly && supabase) {
        const { data: stdData } = await supabase
          .from("students")
          .select("id, full_name, photo_path")
          .limit(1);

        const child = stdData?.[0];
        if (child) {
          const [mRes, oRes] = await Promise.all([
            supabase
              .from("student_monthly_payments")
              .select("year, month, is_paid")
              .eq("student_id", child.id)
              .in("year", [currentYear, currentYear + 1]).eq("is_paid", true),
            supabase
              .from("student_other_payments")
              .select("id")
              .eq("student_id", child.id)
              .eq("is_paid", false),
          ]);

          let studentPhotoUrl: string | null = null;
          if (child.photo_path) {
            const { data: signed } = await supabase.storage
              .from("pesantren-media")
              .createSignedUrl(child.photo_path, 3600);
            studentPhotoUrl = signed?.signedUrl ?? null;
          }
          setWaliSummary({
            studentName: child.full_name,
            studentPhotoUrl,
            paidMonths: (mRes.data ?? []).filter((r) => (r.year === currentYear && r.month >= 7) || (r.year === currentYear + 1 && r.month <= 6)).map((r) => r.month),
            unpaidOtherCount: (oRes.data ?? []).length,
          });
        } else {
          setWaliSummary({
            studentName: null,
            studentPhotoUrl: null,
            paidMonths: [],
            unpaidOtherCount: 0,
          });
        }
      }
    } catch {
      setError(
        "Gagal memuat ringkasan dashboard. Periksa koneksi atau migrasi SQL."
      );
    } finally {
      setLoading(false);
    }
  }, [canViewAdminMetrics, currentYear, isWaliOnly]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <div className="space-y-4">
      <section className="bg-primary text-white rounded-2xl p-5 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <Link
            to="/profil"
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 border border-white/25 text-white font-bold text-base flex items-center justify-center overflow-hidden shrink-0"
            title="Lihat / ubah foto profil"
          >
            {profile?.photoUrl ? (
              <img
                src={profile.photoUrl}
                alt={displayName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span>{displayName.trim().slice(0, 2).toUpperCase()}</span>
            )}
          </Link>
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
      ) : isWaliOnly ? (
        <>
          {/* Ringkasan Khusus Akun Orang Tua (Tanpa Tugas & Pengguna Aktif) */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Link
              to="/modul/santri"
              className="bg-surface rounded-2xl border border-slate-200 p-4 hover:border-secondary transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-medium">
                  Data Santri / Anak
                </span>
                <GraduationCap className="w-4 h-4 text-primary" />
              </div>
              <p className="text-base font-bold text-primary font-heading mt-2 truncate">
                {waliSummary.studentName ?? "Belum Tertaut"}
              </p>
              <p className="text-[11px] text-secondary font-medium mt-1">
                Lihat profil & asrama
              </p>
            </Link>

            <Link
              to="/modul/pembayaran"
              className="bg-surface rounded-2xl border border-slate-200 p-4 hover:border-secondary transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-medium">
                  Pembayaran TA {currentYear}/{currentYear + 1}
                </span>
                <CreditCard className="w-4 h-4 text-secondary" />
              </div>
              <p className="text-2xl font-bold text-primary font-heading mt-2">
                {waliSummary.paidMonths.length}/12
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {waliSummary.unpaidOtherCount > 0
                  ? `${waliSummary.unpaidOtherCount} tagihan lain belum lunas`
                  : "Bulan lunas tercatat"}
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
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-primary font-heading">
                  Ceklis Pembayaran Bulanan (TA {currentYear}/{currentYear + 1})
                </h2>
                <Link
                  to="/modul/pembayaran"
                  className="text-xs font-semibold text-secondary inline-flex items-center gap-1"
                >
                  <span>Detail</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                {ACADEMIC_SLOTS.map((slot) => {
                  const isPaid = waliSummary.paidMonths.includes(slot.month);
                  const label = slot.label;
                  return (
                    <div
                      key={label}
                      className={`rounded-xl border px-2 py-2 text-center ${
                        isPaid
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : "bg-canvas border-slate-200 text-slate-500"
                      }`}
                    >
                      <span className="text-[11px] font-bold block">
                        {label}
                      </span>
                      {isPaid ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mx-auto mt-1" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 text-slate-400 mx-auto mt-1" />
                      )}
                    </div>
                  );
                })}
              </div>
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
        </>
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
                {canViewFinance ? "Modul M04 Keuangan" : "Lihat Modul"}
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
