import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";

interface StudentItem {
  id: string;
  nis: string;
  full_name: string;
  dormitory_room: string | null;
}

interface MonthlyPaymentRow {
  id: string;
  student_id: string;
  year: number;
  month: number;
  amount: number;
  is_paid: boolean;
  paid_at: string | null;
  notes: string | null;
}

interface OtherPaymentRow {
  id: string;
  student_id: string;
  title: string;
  amount: number;
  is_paid: boolean;
  due_date: string | null;
  paid_at: string | null;
  notes: string | null;
}

const MONTHS = [
  { num: 1, short: "Jan", full: "Januari" },
  { num: 2, short: "Feb", full: "Februari" },
  { num: 3, short: "Mar", full: "Maret" },
  { num: 4, short: "Apr", full: "April" },
  { num: 5, short: "Mei", full: "Mei" },
  { num: 6, short: "Jun", full: "Juni" },
  { num: 7, short: "Jul", full: "Juli" },
  { num: 8, short: "Agu", full: "Agustus" },
  { num: 9, short: "Sep", full: "September" },
  { num: 10, short: "Okt", full: "Oktober" },
  { num: 11, short: "Nov", full: "November" },
  { num: 12, short: "Des", full: "Desember" },
];

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function StudentPaymentsPage() {
  const { user, hasRole } = useAuth();
  const canManage = hasRole([
    "pimpinan_pondok",
    "admin_it",
    "admin_sekretariat",
    "bendahara",
  ]);

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [monthlyRows, setMonthlyRows] = useState<MonthlyPaymentRow[]>([]);
  const [otherRows, setOtherRows] = useState<OtherPaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Pengaturan nominal SPP default saat admin klik ceklis bulan
  const [defaultMonthlyAmount, setDefaultMonthlyAmount] = useState("500000");

  // Form pembayaran lainnya
  const [showOtherForm, setShowOtherForm] = useState(false);
  const [otherTitle, setOtherTitle] = useState("");
  const [otherAmount, setOtherAmount] = useState("");
  const [otherDueDate, setOtherDueDate] = useState("");
  const [otherPaid, setOtherPaid] = useState(false);
  const [otherNotes, setOtherNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadStudents = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const { data, error: err } = await supabase
      .from("students")
      .select("id, nis, full_name, dormitory_room")
      .order("full_name");

    if (err) {
      setError("Gagal memuat data santri.");
      setLoading(false);
      return;
    }

    const list = (data as StudentItem[]) ?? [];
    setStudents(list);
    if (list.length > 0) {
      setSelectedStudentId((prev) => prev || list[0].id);
    }
    setLoading(false);
  }, []);

  const loadPayments = useCallback(async () => {
    if (!supabase || !selectedStudentId) {
      setMonthlyRows([]);
      setOtherRows([]);
      return;
    }
    setError(null);

    const [mRes, oRes] = await Promise.all([
      supabase
        .from("student_monthly_payments")
        .select("id, student_id, year, month, amount, is_paid, paid_at, notes")
        .eq("student_id", selectedStudentId)
        .eq("year", selectedYear)
        .order("month"),
      supabase
        .from("student_other_payments")
        .select("id, student_id, title, amount, is_paid, due_date, paid_at, notes")
        .eq("student_id", selectedStudentId)
        .order("created_at", { ascending: false }),
    ]);

    if (mRes.error || oRes.error) {
      setError("Gagal memuat data pembayaran.");
    } else {
      setMonthlyRows((mRes.data as MonthlyPaymentRow[]) ?? []);
      setOtherRows((oRes.data as OtherPaymentRow[]) ?? []);
    }
  }, [selectedStudentId, selectedYear]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const handleToggleMonth = async (monthNum: number) => {
    if (!supabase || !canManage || !selectedStudentId || !user) return;
    setError(null);

    const existing = monthlyRows.find((r) => r.month === monthNum);
    const nextPaid = existing ? !existing.is_paid : true;
    const amountVal = existing?.amount ?? (Number(defaultMonthlyAmount) || 0);

    const { error: upsertErr } = await supabase
      .from("student_monthly_payments")
      .upsert(
        {
          student_id: selectedStudentId,
          year: selectedYear,
          month: monthNum,
          amount: amountVal,
          is_paid: nextPaid,
          paid_at: nextPaid ? new Date().toISOString() : null,
          updated_by: user.id,
        },
        { onConflict: "student_id,year,month" }
      );

    if (upsertErr) {
      setError(`Gagal memperbarui status bulan: ${upsertErr.message}`);
      return;
    }

    await loadPayments();
  };

  const handleAddOtherPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !selectedStudentId || !otherTitle.trim()) return;
    setSubmitting(true);
    setError(null);

    const { error: insertErr } = await supabase
      .from("student_other_payments")
      .insert({
        student_id: selectedStudentId,
        title: otherTitle.trim(),
        amount: Number(otherAmount) || 0,
        is_paid: otherPaid,
        due_date: otherDueDate || null,
        paid_at: otherPaid ? new Date().toISOString() : null,
        notes: otherNotes.trim() || null,
        created_by: user.id,
      });

    if (insertErr) {
      setError(`Gagal menambah tagihan: ${insertErr.message}`);
      setSubmitting(false);
      return;
    }

    setOtherTitle("");
    setOtherAmount("");
    setOtherDueDate("");
    setOtherPaid(false);
    setOtherNotes("");
    setShowOtherForm(false);
    setSubmitting(false);
    await loadPayments();
  };

  const handleToggleOtherPaid = async (row: OtherPaymentRow) => {
    if (!supabase || !canManage) return;
    const nextPaid = !row.is_paid;
    await supabase
      .from("student_other_payments")
      .update({
        is_paid: nextPaid,
        paid_at: nextPaid ? new Date().toISOString() : null,
      })
      .eq("id", row.id);
    await loadPayments();
  };

  const handleDeleteOther = async (id: string) => {
    if (!supabase || !canManage) return;
    await supabase.from("student_other_payments").delete().eq("id", id);
    await loadPayments();
  };

  const activeStudent = students.find((s) => s.id === selectedStudentId);
  const paidMonthsCount = monthlyRows.filter((r) => r.is_paid).length;
  const unpaidOtherCount = otherRows.filter((r) => !r.is_paid).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary font-heading">
            Pembayaran Santri
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {canManage
              ? "Kelola ceklis SPP bulanan dan tagihan lainnya per santri."
              : "Pantau status lunas/belum lunas pembayaran bulanan dan tagihan lainnya."}
          </p>
        </div>

        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs font-semibold text-primary"
        >
          {[currentYear - 1, currentYear, currentYear + 1].map((yr) => (
            <option key={yr} value={yr}>
              Tahun {yr}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-secondary" />
          <span>Memuat data pembayaran...</span>
        </div>
      ) : students.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 text-center space-y-2">
          <CreditCard className="w-7 h-7 text-slate-300 mx-auto" />
          <p className="text-xs text-slate-500">
            {canManage
              ? "Belum ada data santri di Modul M08 Manajemen Santri."
              : "Akun Anda belum ditautkan ke data santri. Silakan hubungi Admin IT atau Bendahara."}
          </p>
        </div>
      ) : (
        <>
          {/* Pilih Santri (untuk Admin/Bendahara atau jika Wali punya >1 anak) */}
          {(canManage || students.length > 1) && (
            <div className="bg-surface rounded-2xl border border-slate-200 p-3.5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Pilih Santri
                </label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white font-semibold text-primary"
                >
                  {students.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.nis} — {st.full_name}
                    </option>
                  ))}
                </select>
              </div>

              {canManage && (
                <div className="sm:w-52">
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Nominal Bulanan (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={defaultMonthlyAmount}
                    onChange={(e) => setDefaultMonthlyAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              )}
            </div>
          )}

          {/* Ringkasan Status Santri */}
          {activeStudent && (
            <div className="bg-primary text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-accent font-semibold uppercase">
                  {activeStudent.nis}
                  {activeStudent.dormitory_room
                    ? ` • ${activeStudent.dormitory_room}`
                    : ""}
                </p>
                <h2 className="text-base font-bold font-heading mt-0.5">
                  {activeStudent.full_name}
                </h2>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <div>
                  <span className="text-slate-300 block text-[10px]">
                    Bulanan ({selectedYear})
                  </span>
                  <strong className="text-sm text-emerald-300">
                    {paidMonthsCount} / 12 Lunas
                  </strong>
                </div>
                <div>
                  <span className="text-slate-300 block text-[10px]">
                    Tagihan Lain
                  </span>
                  <strong className="text-sm text-accent">
                    {unpaidOtherCount === 0
                      ? "Semua Lunas"
                      : `${unpaidOtherCount} Belum Lunas`}
                  </strong>
                </div>
              </div>
            </div>
          )}

          {/* Ceklis Pembayaran Bulanan (12 Bulan) */}
          <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-primary font-heading">
                  Ceklis Pembayaran Bulanan ({selectedYear})
                </h3>
                <p className="text-[11px] text-slate-500">
                  {canManage
                    ? "Ketuk kotak bulan untuk menandai Lunas atau Belum Lunas."
                    : "Visualisasi status pembayaran SPP per bulan."}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {MONTHS.map((m) => {
                const row = monthlyRows.find((r) => r.month === m.num);
                const isPaid = Boolean(row?.is_paid);
                return (
                  <button
                    key={m.num}
                    type="button"
                    disabled={!canManage}
                    onClick={() => void handleToggleMonth(m.num)}
                    className={`rounded-xl border p-3 text-left transition ${
                      isPaid
                        ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                        : "bg-canvas border-slate-200 text-slate-600"
                    } ${canManage ? "hover:border-secondary cursor-pointer" : "cursor-default"}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{m.short}</span>
                      {isPaid ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </div>
                    <p
                      className={`text-[10px] font-semibold mt-1.5 ${
                        isPaid ? "text-emerald-700" : "text-amber-700"
                      }`}
                    >
                      {isPaid ? "Lunas" : "Belum Lunas"}
                    </p>
                    {row && row.amount > 0 && (
                      <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                        {formatRupiah(row.amount)}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Pembayaran Lainnya */}
          <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-primary font-heading">
                  Pembayaran Lainnya
                </h3>
                <p className="text-[11px] text-slate-500">
                  Daftar ulang, seragam, kitab, ujian, atau kegiatan santri.
                </p>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => setShowOtherForm((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-secondary text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showOtherForm ? "Tutup" : "Tambah Tagihan"}</span>
                </button>
              )}
            </div>

            {showOtherForm && canManage && (
              <form
                onSubmit={handleAddOtherPayment}
                className="rounded-xl bg-canvas border border-slate-200 p-3 space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Nama Pembayaran *
                    </label>
                    <input
                      type="text"
                      required
                      value={otherTitle}
                      onChange={(e) => setOtherTitle(e.target.value)}
                      placeholder="Contoh: Daftar Ulang / Kitab"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Nominal (Rp) *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={otherAmount}
                      onChange={(e) => setOtherAmount(e.target.value)}
                      placeholder="250000"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Jatuh Tempo (Opsional)
                    </label>
                    <input
                      type="date"
                      value={otherDueDate}
                      onChange={(e) => setOtherDueDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                  <input
                    type="text"
                    value={otherNotes}
                    onChange={(e) => setOtherNotes(e.target.value)}
                    placeholder="Catatan tambahan (opsional)..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={otherPaid}
                      onChange={(e) => setOtherPaid(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Langsung tandai sudah Lunas</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold disabled:opacity-60"
                >
                  {submitting ? "Menyimpan..." : "Simpan Pembayaran"}
                </button>
              </form>
            )}

            {otherRows.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">
                Belum ada data pembayaran lainnya.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {otherRows.map((row) => (
                  <li
                    key={row.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-primary">
                          {row.title}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            row.is_paid
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-amber-50 text-amber-800 border-amber-200"
                          }`}
                        >
                          {row.is_paid ? "Lunas" : "Belum Lunas"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {formatRupiah(row.amount)}
                        {row.due_date
                          ? ` • Tempo: ${new Date(row.due_date).toLocaleDateString("id-ID")}`
                          : ""}
                        {row.notes ? ` • ${row.notes}` : ""}
                      </p>
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleToggleOtherPaid(row)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                            row.is_paid
                              ? "border-slate-200 text-slate-600 hover:bg-slate-50"
                              : "bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700"
                          }`}
                        >
                          {row.is_paid ? "Batalkan Lunas" : "Tandai Lunas"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteOther(row.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
