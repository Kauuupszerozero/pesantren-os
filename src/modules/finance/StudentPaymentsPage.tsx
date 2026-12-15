import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  ListChecks,
  Loader2,
  Plus,
  QrCode,
  Settings,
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

interface BreakdownItem {
  id: string;
  label: string;
  amount: number;
}

interface PaymentSettings {
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
  qris_image_path: string | null;
  payment_instructions: string | null;
  monthly_breakdown: BreakdownItem[] | null;
}

interface AcademicMonthSlot {
  month: number;
  yearOffset: 0 | 1;
  short: string;
  full: string;
  semester: "Ganjil" | "Genap";
}

// Urutan Tahun Ajaran: Juli - Desember (Ganjil), Januari - Juni (Genap)
const ACADEMIC_MONTHS: AcademicMonthSlot[] = [
  { month: 7, yearOffset: 0, short: "Jul", full: "Juli", semester: "Ganjil" },
  { month: 8, yearOffset: 0, short: "Agu", full: "Agustus", semester: "Ganjil" },
  { month: 9, yearOffset: 0, short: "Sep", full: "September", semester: "Ganjil" },
  { month: 10, yearOffset: 0, short: "Okt", full: "Oktober", semester: "Ganjil" },
  { month: 11, yearOffset: 0, short: "Nov", full: "November", semester: "Ganjil" },
  { month: 12, yearOffset: 0, short: "Des", full: "Desember", semester: "Ganjil" },
  { month: 1, yearOffset: 1, short: "Jan", full: "Januari", semester: "Genap" },
  { month: 2, yearOffset: 1, short: "Feb", full: "Februari", semester: "Genap" },
  { month: 3, yearOffset: 1, short: "Mar", full: "Maret", semester: "Genap" },
  { month: 4, yearOffset: 1, short: "Apr", full: "April", semester: "Genap" },
  { month: 5, yearOffset: 1, short: "Mei", full: "Mei", semester: "Genap" },
  { month: 6, yearOffset: 1, short: "Jun", full: "Juni", semester: "Genap" },
];

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

function getDefaultAcademicStartYear() {
  const now = new Date();
  return now.getMonth() + 1 >= 7 ? now.getFullYear() : now.getFullYear() - 1;
}

export function StudentPaymentsPage() {
  const { user, hasRole } = useAuth();
  const canManage = hasRole([
    "pimpinan_pondok",
    "admin_it",
    "admin_sekretariat",
    "bendahara",
  ]);

  const defaultStartYear = getDefaultAcademicStartYear();
  const [startYear, setStartYear] = useState(defaultStartYear);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [monthlyRows, setMonthlyRows] = useState<MonthlyPaymentRow[]>([]);
  const [otherRows, setOtherRows] = useState<OtherPaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Input Admin untuk ceklis bulanan (nominal, uraian, tanggal bayar)
  const [defaultMonthlyAmount, setDefaultMonthlyAmount] = useState("500000");
  const [defaultMonthlyNotes, setDefaultMonthlyNotes] = useState(
    "SPP Bulanan & Uang Makan"
  );
  const [monthlyPaidDate, setMonthlyPaidDate] = useState(
    new Date().toISOString().slice(0, 10)
  );

  // Daftar Rincian Komponen Pembayaran Bulanan
  const [breakdownItems, setBreakdownItems] = useState<BreakdownItem[]>([]);
  const [newBreakdownLabel, setNewBreakdownLabel] = useState("");
  const [newBreakdownAmount, setNewBreakdownAmount] = useState("");
  const [savingBreakdown, setSavingBreakdown] = useState(false);

  // Form pembayaran lainnya
  const [showOtherForm, setShowOtherForm] = useState(false);
  const [otherTitle, setOtherTitle] = useState("");
  const [otherAmount, setOtherAmount] = useState("");
  const [otherDueDate, setOtherDueDate] = useState("");
  const [otherPaid, setOtherPaid] = useState(false);
  const [otherPaidDate, setOtherPaidDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [otherNotes, setOtherNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Pengaturan Transfer Bank & QRIS
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings | null>(
    null
  );
  const [qrisSignedUrl, setQrisSignedUrl] = useState<string | null>(null);
  const [copiedRek, setCopiedRek] = useState(false);
  const [showSettingsForm, setShowSettingsForm] = useState(false);
  const [bankName, setBankName] = useState("");
  const [bankNumber, setBankNumber] = useState("");
  const [bankHolder, setBankHolder] = useState("");
  const [instructions, setInstructions] = useState("");
  const [qrisFile, setQrisFile] = useState<File | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadSettings = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase
      .from("payment_settings")
      .select(
        "bank_name, bank_account_number, bank_account_holder, qris_image_path, payment_instructions, monthly_breakdown"
      )
      .eq("id", 1)
      .maybeSingle();

    if (data) {
      const s = data as PaymentSettings;
      setPaymentSettings(s);
      setBankName(s.bank_name || "");
      setBankNumber(s.bank_account_number || "");
      setBankHolder(s.bank_account_holder || "");
      setInstructions(s.payment_instructions || "");
      const list = Array.isArray(s.monthly_breakdown) ? s.monthly_breakdown : [];
      setBreakdownItems(list);
      if (list.length > 0) {
        const total = list.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
        setDefaultMonthlyAmount(String(total));
      }

      if (s.qris_image_path) {
        const { data: signed } = await supabase.storage
          .from("pesantren-media")
          .createSignedUrl(s.qris_image_path, 3600);
        setQrisSignedUrl(signed?.signedUrl ?? null);
      } else {
        setQrisSignedUrl(null);
      }
    }
  }, []);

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
        .in("year", [startYear, startYear + 1]),
      supabase
        .from("student_other_payments")
        .select("id, student_id, title, amount, is_paid, due_date, paid_at, notes")
        .eq("student_id", selectedStudentId)
        .order("created_at", { ascending: false }),
    ]);

    if (mRes.error || oRes.error) {
      setError("Gagal memuat data pembayaran.");
    } else {
      const allMonthly = (mRes.data as MonthlyPaymentRow[]) ?? [];
      const academicOnly = allMonthly.filter(
        (r) =>
          (r.year === startYear && r.month >= 7) ||
          (r.year === startYear + 1 && r.month <= 6)
      );
      setMonthlyRows(academicOnly);
      setOtherRows((oRes.data as OtherPaymentRow[]) ?? []);
    }
  }, [selectedStudentId, startYear]);

  useEffect(() => {
    void loadSettings();
    void loadStudents();
  }, [loadSettings, loadStudents]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const handleToggleMonth = async (slot: AcademicMonthSlot) => {
    if (!supabase || !canManage || !selectedStudentId || !user) return;
    setError(null);
    setSuccessMsg(null);

    const targetYear = startYear + slot.yearOffset;
    const existing = monthlyRows.find(
      (r) => r.year === targetYear && r.month === slot.month
    );
    const nextPaid = existing ? !existing.is_paid : true;
    const amountVal = existing?.amount ?? (Number(defaultMonthlyAmount) || 0);
    const notesVal =
      existing?.notes ?? (defaultMonthlyNotes.trim() || "SPP Bulanan");
    const paidAtVal = nextPaid
      ? monthlyPaidDate
        ? new Date(`${monthlyPaidDate}T12:00:00`).toISOString()
        : new Date().toISOString()
      : null;

    const { error: upsertErr } = await supabase
      .from("student_monthly_payments")
      .upsert(
        {
          student_id: selectedStudentId,
          year: targetYear,
          month: slot.month,
          amount: amountVal,
          is_paid: nextPaid,
          paid_at: paidAtVal,
          notes: notesVal,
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

  const saveBreakdownToDb = async (nextItems: BreakdownItem[]) => {
    if (!supabase || !user || !canManage) return;
    setSavingBreakdown(true);
    setError(null);

    const { error: saveErr } = await supabase.from("payment_settings").upsert({
      id: 1,
      bank_name: paymentSettings?.bank_name ?? "",
      bank_account_number: paymentSettings?.bank_account_number ?? "",
      bank_account_holder: paymentSettings?.bank_account_holder ?? "",
      qris_image_path: paymentSettings?.qris_image_path ?? null,
      payment_instructions: paymentSettings?.payment_instructions ?? null,
      monthly_breakdown: nextItems,
      updated_by: user.id,
    });

    if (saveErr) {
      setError(`Gagal menyimpan rincian bulanan: ${saveErr.message}`);
      setSavingBreakdown(false);
      return;
    }

    setBreakdownItems(nextItems);
    const total = nextItems.reduce((sum, i) => sum + (Number(i.amount) || 0), 0);
    if (total > 0) {
      setDefaultMonthlyAmount(String(total));
    }
    setSavingBreakdown(false);
  };

  const handleAddBreakdownItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!newBreakdownLabel.trim()) return;
    const item: BreakdownItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: newBreakdownLabel.trim(),
      amount: Number(newBreakdownAmount) || 0,
    };
    const next = [...breakdownItems, item];
    setNewBreakdownLabel("");
    setNewBreakdownAmount("");
    await saveBreakdownToDb(next);
  };

  const handleDeleteBreakdownItem = async (id: string) => {
    const next = breakdownItems.filter((item) => item.id !== id);
    await saveBreakdownToDb(next);
  };

  const handleAddOtherPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !selectedStudentId || !otherTitle.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    const paidAtVal = otherPaid
      ? otherPaidDate
        ? new Date(`${otherPaidDate}T12:00:00`).toISOString()
        : new Date().toISOString()
      : null;

    const { error: insertErr } = await supabase
      .from("student_other_payments")
      .insert({
        student_id: selectedStudentId,
        title: otherTitle.trim(),
        amount: Number(otherAmount) || 0,
        is_paid: otherPaid,
        due_date: otherDueDate || null,
        paid_at: paidAtVal,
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

  const handleSavePaymentSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !canManage) return;
    setSavingSettings(true);
    setError(null);
    setSuccessMsg(null);

    let qrisPath = paymentSettings?.qris_image_path ?? null;

    if (qrisFile) {
      if (!qrisFile.type.startsWith("image/")) {
        setError("File QRIS harus berupa gambar (PNG/JPG).");
        setSavingSettings(false);
        return;
      }
      const ext = qrisFile.name.split(".").pop() || "png";
      const targetPath = `qris/qris-pesantren-${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from("pesantren-media")
        .upload(targetPath, qrisFile, {
          contentType: qrisFile.type,
          upsert: true,
        });

      if (uploadErr) {
        setError(`Gagal mengunggah gambar QRIS: ${uploadErr.message}`);
        setSavingSettings(false);
        return;
      }
      qrisPath = targetPath;
    }

    const { error: saveErr } = await supabase.from("payment_settings").upsert({
      id: 1,
      bank_name: bankName.trim(),
      bank_account_number: bankNumber.trim(),
      bank_account_holder: bankHolder.trim(),
      qris_image_path: qrisPath,
      payment_instructions: instructions.trim() || null,
      monthly_breakdown: breakdownItems,
      updated_by: user.id,
    });

    if (saveErr) {
      setError(`Gagal menyimpan metode pembayaran: ${saveErr.message}`);
      setSavingSettings(false);
      return;
    }

    setQrisFile(null);
    setShowSettingsForm(false);
    setSavingSettings(false);
    setSuccessMsg("Informasi Transfer Bank & QRIS berhasil disimpan.");
    await loadSettings();
  };

  const handleCopyRekening = async () => {
    if (!paymentSettings?.bank_account_number) return;
    try {
      await navigator.clipboard.writeText(paymentSettings.bank_account_number);
      setCopiedRek(true);
      setTimeout(() => setCopiedRek(false), 2000);
    } catch {
      setError("Gagal menyalin nomor rekening.");
    }
  };

  const handleDownloadQris = async () => {
    if (!qrisSignedUrl) return;
    try {
      const response = await fetch(qrisSignedUrl);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = "QRIS-Pesantren.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(qrisSignedUrl, "_blank", "noopener,noreferrer");
    }
  };

  const activeStudent = students.find((s) => s.id === selectedStudentId);
  const paidMonthsCount = monthlyRows.filter((r) => r.is_paid).length;
  const unpaidOtherCount = otherRows.filter((r) => !r.is_paid).length;
  const breakdownTotal = breakdownItems.reduce(
    (sum, item) => sum + (Number(item.amount) || 0),
    0
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary font-heading">
            Pembayaran Santri
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {canManage
              ? "Kelola ceklis SPP (Juli–Juni), rincian komponen, tanggal bayar, dan rekening/QRIS."
              : "Pantau status lunas/belum lunas, tanggal bayar, rincian biaya, dan kanal transfer/QRIS."}
          </p>
        </div>

        <select
          value={startYear}
          onChange={(e) => setStartYear(Number(e.target.value))}
          className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs font-semibold text-primary"
        >
          {[defaultStartYear - 1, defaultStartYear, defaultStartYear + 1].map(
            (yr) => (
              <option key={yr} value={yr}>
                TA {yr}/{yr + 1} (Jul–Jun)
              </option>
            )
          )}
        </select>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
          {successMsg}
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
          {/* Kontrol Admin / Bendahara */}
          {canManage && (
            <div className="bg-surface rounded-2xl border border-slate-200 p-3.5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div>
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

                <div>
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

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Uraian Pembayaran
                  </label>
                  <input
                    type="text"
                    value={defaultMonthlyNotes}
                    onChange={(e) => setDefaultMonthlyNotes(e.target.value)}
                    placeholder="SPP Bulanan & Uang Makan"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Tanggal Lunas Bayar
                  </label>
                  <input
                    type="date"
                    value={monthlyPaidDate}
                    onChange={(e) => setMonthlyPaidDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {!canManage && students.length > 1 && (
            <div className="bg-surface rounded-2xl border border-slate-200 p-3.5">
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
                    TA {startYear}/{startYear + 1}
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

          {/* Ceklis Pembayaran Bulanan (Juli - Juni) dengan Tanggal Lunas & Nominal */}
          <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-primary font-heading">
                Ceklis Pembayaran Bulanan (TA {startYear}/{startYear + 1})
              </h3>
              <p className="text-[11px] text-slate-500">
                {canManage
                  ? "Urutan Semester Ganjil (Jul–Des) dan Genap (Jan–Jun). Ketuk bulan untuk menandai Lunas / Belum Lunas."
                  : "Semester Ganjil (Jul–Des) & Semester Genap (Jan–Jun) beserta tanggal lunas dan nominalnya."}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {ACADEMIC_MONTHS.map((slot) => {
                const targetYear = startYear + slot.yearOffset;
                const row = monthlyRows.find(
                  (r) => r.year === targetYear && r.month === slot.month
                );
                const isPaid = Boolean(row?.is_paid);
                const paidDateText = row?.paid_at
                  ? new Date(row.paid_at).toLocaleDateString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })
                  : null;
                return (
                  <button
                    key={`${targetYear}-${slot.month}`}
                    type="button"
                    disabled={!canManage}
                    onClick={() => void handleToggleMonth(slot)}
                    className={`rounded-xl border p-3 text-left transition ${
                      isPaid
                        ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                        : "bg-canvas border-slate-200 text-slate-600"
                    } ${canManage ? "hover:border-secondary cursor-pointer" : "cursor-default"}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">
                        {slot.short} &apos;{String(targetYear).slice(-2)}
                      </span>
                      {isPaid ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </div>
                    <p
                      className={`text-[10px] font-semibold mt-1 ${
                        isPaid ? "text-emerald-700" : "text-amber-700"
                      }`}
                    >
                      {isPaid ? "Lunas" : "Belum Lunas"}
                    </p>
                    {row && row.amount > 0 && (
                      <p className="text-[10px] font-semibold text-primary mt-0.5 truncate">
                        {formatRupiah(row.amount)}
                      </p>
                    )}
                    <p className="text-[9px] text-slate-500 mt-0.5 truncate">
                      {isPaid && paidDateText
                        ? `Tgl: ${paidDateText}`
                        : slot.semester}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* List Daftar Rincian Komponen Pembayaran Bulanan */}
          <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ListChecks className="w-4 h-4 text-secondary" />
                <div>
                  <h3 className="text-sm font-bold text-primary font-heading">
                    Daftar Rincian Pembayaran Bulanan
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Keterangan komponen biaya bulanan agar orang tua mengetahui peruntukan dan nominalnya.
                  </p>
                </div>
              </div>
              {breakdownTotal > 0 && (
                <span className="text-xs font-bold text-primary bg-primary/5 px-3 py-1.5 rounded-xl shrink-0">
                  Total: {formatRupiah(breakdownTotal)}
                </span>
              )}
            </div>

            {canManage && (
              <form
                onSubmit={handleAddBreakdownItem}
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  required
                  value={newBreakdownLabel}
                  onChange={(e) => setNewBreakdownLabel(e.target.value)}
                  placeholder="Nama komponen (mis: SPP Pendidikan / Uang Makan)"
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  required
                  min="0"
                  value={newBreakdownAmount}
                  onChange={(e) => setNewBreakdownAmount(e.target.value)}
                  placeholder="Nominal (Rp)"
                  className="sm:w-40 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={savingBreakdown}
                  className="px-3.5 py-2 rounded-xl bg-secondary text-white text-xs font-semibold disabled:opacity-60"
                >
                  {savingBreakdown ? "Menyimpan..." : "+ Tambah Rincian"}
                </button>
              </form>
            )}

            {breakdownItems.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                Belum ada daftar rincian komponen bulanan yang ditambahkan.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 text-xs">
                {breakdownItems.map((item, idx) => (
                  <li
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <span className="text-slate-700 font-medium">
                      {idx + 1}. {item.label}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-primary">
                        {formatRupiah(item.amount)}
                      </span>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteBreakdownItem(item.id)}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {/* Tabel Rincian Status Per Bulan (Jul - Jun) */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <h4 className="text-xs font-bold text-primary">
                Riwayat & Status Pembayaran Per Bulan (TA {startYear}/
                {startYear + 1})
              </h4>
              <div className="divide-y divide-slate-100 text-xs">
                {ACADEMIC_MONTHS.map((slot) => {
                  const targetYear = startYear + slot.yearOffset;
                  const row = monthlyRows.find(
                    (r) => r.year === targetYear && r.month === slot.month
                  );
                  const isPaid = Boolean(row?.is_paid);
                  const displayAmount =
                    row && row.amount > 0 ? row.amount : breakdownTotal;
                  return (
                    <div
                      key={`detail-${targetYear}-${slot.month}`}
                      className="py-2 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-semibold text-primary">
                          {slot.full} {targetYear}{" "}
                          <span className="text-[10px] font-normal text-slate-400">
                            ({slot.semester})
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {row?.notes || "SPP Bulanan"}
                          {isPaid && row?.paid_at
                            ? ` • Lunas tgl ${new Date(
                                row.paid_at
                              ).toLocaleDateString("id-ID", {
                                day: "2-digit",
                                month: "long",
                                year: "numeric",
                              })}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {displayAmount > 0 && (
                          <span className="font-semibold text-slate-700">
                            {formatRupiah(displayAmount)}
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            isPaid
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-amber-50 text-amber-800 border-amber-200"
                          }`}
                        >
                          {isPaid ? "Lunas" : "Belum Lunas"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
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
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Tanggal Bayar (Jika Lunas)
                    </label>
                    <input
                      type="date"
                      value={otherPaidDate}
                      onChange={(e) => setOtherPaidDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                  <input
                    type="text"
                    value={otherNotes}
                    onChange={(e) => setOtherNotes(e.target.value)}
                    placeholder="Uraian / rincian pembayaran..."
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
                        {row.notes ? ` • ${row.notes}` : ""}
                        {row.due_date
                          ? ` • Tempo: ${new Date(
                              row.due_date
                            ).toLocaleDateString("id-ID")}`
                          : ""}
                        {row.paid_at
                          ? ` • Lunas tgl ${new Date(
                              row.paid_at
                            ).toLocaleDateString("id-ID")}`
                          : ""}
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

          {/* Metode Pembayaran: Transfer Bank & Kode QRIS */}
          <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-primary font-heading">
                  Metode Pembayaran (Transfer Bank & QRIS)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Transfer langsung atau scan/unduh kode QRIS resmi pesantren.
                </p>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => setShowSettingsForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-primary hover:bg-slate-50"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>{showSettingsForm ? "Tutup" : "Atur Rekening & QRIS"}</span>
                </button>
              )}
            </div>

            {showSettingsForm && canManage && (
              <form
                onSubmit={handleSavePaymentSettings}
                className="rounded-xl bg-canvas border border-slate-200 p-3.5 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Nama Bank
                    </label>
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="Contoh: BSI / BRI / Mandiri"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Nomor Rekening
                    </label>
                    <input
                      type="text"
                      value={bankNumber}
                      onChange={(e) => setBankNumber(e.target.value)}
                      placeholder="7123456789"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Atas Nama
                    </label>
                    <input
                      type="text"
                      value={bankHolder}
                      onChange={(e) => setBankHolder(e.target.value)}
                      placeholder="Yayasan Pesantren..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Upload Gambar Kode QRIS (PNG/JPG)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setQrisFile(e.target.files?.[0] ?? null)}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Catatan / Konfirmasi Pembayaran
                  </label>
                  <input
                    type="text"
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Contoh: Kirim bukti transfer ke WhatsApp Bendahara (0812...)"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-4 py-2 rounded-xl bg-secondary text-white text-xs font-semibold disabled:opacity-60"
                >
                  {savingSettings ? "Menyimpan..." : "Simpan Pengaturan"}
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Kartu Transfer Bank */}
              <div className="rounded-xl border border-slate-200 bg-canvas p-4 space-y-2">
                <div className="flex items-center gap-2 text-primary">
                  <Building2 className="w-4 h-4 text-secondary" />
                  <h4 className="text-xs font-bold uppercase tracking-wide">
                    Transfer Bank
                  </h4>
                </div>
                {paymentSettings?.bank_account_number ? (
                  <>
                    <p className="text-xs font-semibold text-slate-700">
                      {paymentSettings.bank_name || "Bank Transfer"}
                    </p>
                    <div className="flex items-center justify-between gap-2 bg-surface border border-slate-200 rounded-xl px-3 py-2">
                      <span className="text-sm font-mono font-bold text-primary">
                        {paymentSettings.bank_account_number}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyRekening()}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-secondary"
                      >
                        {copiedRek ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Salin</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-xs text-slate-600">
                      a.n.{" "}
                      <strong>
                        {paymentSettings.bank_account_holder || "-"}
                      </strong>
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-slate-500">
                    Nomor rekening belum diatur oleh Bendahara / Admin IT.
                  </p>
                )}
              </div>

              {/* Kartu Kode QRIS */}
              <div className="rounded-xl border border-slate-200 bg-canvas p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-primary">
                    <QrCode className="w-4 h-4 text-secondary" />
                    <h4 className="text-xs font-bold uppercase tracking-wide">
                      Kode QRIS
                    </h4>
                  </div>
                  {qrisSignedUrl && (
                    <button
                      type="button"
                      onClick={() => void handleDownloadQris()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary text-white text-[11px] font-semibold hover:bg-primary/90"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh QRIS</span>
                    </button>
                  )}
                </div>

                {qrisSignedUrl ? (
                  <div className="bg-white rounded-xl border border-slate-200 p-3 flex justify-center">
                    <img
                      src={qrisSignedUrl}
                      alt="Kode QRIS Pesantren"
                      className="max-h-56 object-contain rounded-lg"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Gambar kode QRIS belum diunggah oleh Bendahara / Admin IT.
                  </p>
                )}
              </div>
            </div>

            {paymentSettings?.payment_instructions && (
              <p className="text-xs text-slate-600 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
                {paymentSettings.payment_instructions}
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
