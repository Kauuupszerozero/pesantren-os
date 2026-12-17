import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Award,
  Download,
  Loader2,
  Plus,
  Printer,
  X,
  Trash2,
} from "lucide-react";
import { useAuth } from "../users/AuthContext";
import {
  createEvaluation,
  deleteEvaluation,
  fetchPeriodReport,
  type PeriodReportSummary,
  type ReportPeriodMode,
} from "./reportsService";

function formatRupiah(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function ReportsPage() {
  const { user, hasRole } = useAuth();
  const canViewFinance = hasRole([
    "pimpinan_pondok",
    "bendahara",
    "admin_sekretariat",
  ]);
  const canEvaluate = hasRole([
    "pimpinan_pondok",
    "admin_sekretariat",
    "kepala_bagian",
  ]);

  const now = new Date();
  const defaultMonth = now.toISOString().slice(0, 7);
  const defaultYear = String(now.getFullYear());

  const [mode, setMode] = useState<ReportPeriodMode>("monthly");
  const [periodValue, setPeriodValue] = useState(defaultMonth);
  const [report, setReport] = useState<PeriodReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showEvalForm, setShowEvalForm] = useState(false);
  const [subjectName, setSubjectName] = useState("");
  const [score, setScore] = useState("85");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleDeleteEvaluation = async (id: string, name: string) => {
    if (!canEvaluate) return;
    if (!window.confirm(`Hapus evaluasi "${name}"?`)) return;
    try {
      await deleteEvaluation(id);
      await loadReport();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus evaluasi.");
    }
  };

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPeriodReport(mode, periodValue, canViewFinance);
      setReport(data);
    } catch {
      setError("Gagal memuat rekapitulasi laporan.");
    } finally {
      setLoading(false);
    }
  }, [mode, periodValue, canViewFinance]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleModeChange = (nextMode: ReportPeriodMode) => {
    setMode(nextMode);
    setPeriodValue(nextMode === "monthly" ? defaultMonth : defaultYear);
  };

  const handleCreateEval = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !subjectName.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await createEvaluation({
        periodLabel: periodValue,
        subjectName,
        score: Number(score) || 0,
        notes,
        userId: user.id,
      });
      setSubjectName("");
      setNotes("");
      setShowEvalForm(false);
      await loadReport();
    } catch {
      setError("Gagal menyimpan evaluasi kinerja.");
    } finally {
      setSubmitting(false);
    }
  };

  const exportCsv = () => {
    if (!report) return;
    const rows = [
      ["Periode", periodValue],
      ["Surat Masuk", String(report.lettersIncoming)],
      ["Surat Keluar", String(report.lettersOutgoing)],
      ["Surat Disetujui", String(report.lettersApproved)],
      ["Total Program", String(report.programsTotal)],
      ["Total Kegiatan Periode", String(report.activitiesTotal)],
      ["Rata-rata Progres Kegiatan (%)", String(report.avgActivityProgress)],
    ];
    if (canViewFinance && report.financeIncome !== null && report.financeExpense !== null) {
      rows.push(["Pemasukan (Rp)", String(report.financeIncome)]);
      rows.push(["Pengeluaran (Rp)", String(report.financeExpense)]);
    }
    const csv = "\uFEFF" + rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-pesantren-${periodValue}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary font-heading">
            M05 • Pelaporan & Evaluasi
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Rekapitulasi bulanan/tahunan lintas modul dan evaluasi kinerja.
          </p>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={exportCsv}
            disabled={!report}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-surface text-xs font-semibold text-primary disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-surface text-xs font-semibold text-primary"
          >
            <Printer className="w-4 h-4" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      <div className="bg-surface rounded-2xl border border-slate-200 p-3 flex flex-wrap items-center gap-2 print:hidden">
        <button
          type="button"
          onClick={() => handleModeChange("monthly")}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
            mode === "monthly"
              ? "bg-primary text-white"
              : "bg-canvas text-slate-600"
          }`}
        >
          Bulanan
        </button>
        <button
          type="button"
          onClick={() => handleModeChange("annual")}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
            mode === "annual"
              ? "bg-primary text-white"
              : "bg-canvas text-slate-600"
          }`}
        >
          Tahunan
        </button>

        {mode === "monthly" ? (
          <input
            type="month"
            value={periodValue}
            onChange={(e) => setPeriodValue(e.target.value)}
            className="ml-auto px-3 py-1.5 text-xs rounded-xl border border-slate-300"
          />
        ) : (
          <input
            type="number"
            min="2020"
            max="2035"
            value={periodValue}
            onChange={(e) => setPeriodValue(e.target.value)}
            className="ml-auto w-24 px-3 py-1.5 text-xs rounded-xl border border-slate-300"
          />
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading || !report ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-secondary" />
          <span>Menyusun laporan...</span>
        </div>
      ) : (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-secondary">
                Administrasi & Persuratan
              </h2>
              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                <div className="bg-canvas rounded-xl p-2.5">
                  <p className="text-lg font-bold text-primary font-heading">
                    {report.lettersIncoming}
                  </p>
                  <p className="text-[11px] text-slate-500">Masuk</p>
                </div>
                <div className="bg-canvas rounded-xl p-2.5">
                  <p className="text-lg font-bold text-primary font-heading">
                    {report.lettersOutgoing}
                  </p>
                  <p className="text-[11px] text-slate-500">Keluar</p>
                </div>
                <div className="bg-canvas rounded-xl p-2.5">
                  <p className="text-lg font-bold text-secondary font-heading">
                    {report.lettersApproved}
                  </p>
                  <p className="text-[11px] text-slate-500">Disetujui</p>
                </div>
              </div>
            </div>

            <div className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-secondary">
                Program & Kegiatan
              </h2>
              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                <div className="bg-canvas rounded-xl p-2.5">
                  <p className="text-lg font-bold text-primary font-heading">
                    {report.programsTotal}
                  </p>
                  <p className="text-[11px] text-slate-500">Program</p>
                </div>
                <div className="bg-canvas rounded-xl p-2.5">
                  <p className="text-lg font-bold text-primary font-heading">
                    {report.activitiesTotal}
                  </p>
                  <p className="text-[11px] text-slate-500">Kegiatan</p>
                </div>
                <div className="bg-canvas rounded-xl p-2.5">
                  <p className="text-lg font-bold text-secondary font-heading">
                    {report.avgActivityProgress}%
                  </p>
                  <p className="text-[11px] text-slate-500">Rata Progres</p>
                </div>
              </div>
            </div>
          </section>

          {canViewFinance && report.financeIncome !== null && report.financeExpense !== null && (
            <section className="bg-primary text-white rounded-2xl p-4 space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-accent">
                Rekap Keuangan Periode {periodValue}
              </h2>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <p className="text-[11px] text-slate-300">Pemasukan</p>
                  <p className="text-base font-bold font-heading">
                    {formatRupiah(report.financeIncome)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-300">Pengeluaran</p>
                  <p className="text-base font-bold font-heading">
                    {formatRupiah(report.financeExpense)}
                  </p>
                </div>
              </div>
            </section>
          )}

          <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-accent-dark" />
                <h2 className="text-sm font-bold text-primary font-heading">
                  Evaluasi Kinerja
                </h2>
              </div>

              {canEvaluate && (
                <button
                  type="button"
                  onClick={() => setShowEvalForm((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-secondary/10 text-secondary text-xs font-semibold print:hidden"
                >
                  {showEvalForm ? (
                    <>
                      <X className="w-3.5 h-3.5" />
                      <span>Tutup</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Evaluasi</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {showEvalForm && canEvaluate && (
              <form
                onSubmit={handleCreateEval}
                className="bg-canvas rounded-xl p-3 space-y-2 print:hidden"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={subjectName}
                    onChange={(e) => setSubjectName(e.target.value)}
                    placeholder="Bagian / Nama Pengurus"
                    className="sm:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                  />
                  <input
                    type="number"
                    min="0"
                    max="100"
                    required
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    placeholder="Skor 0-100"
                    className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                  />
                </div>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Catatan evaluasi..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold"
                >
                  {submitting ? "Menyimpan..." : "Simpan Evaluasi"}
                </button>
              </form>
            )}

            {report.evaluations.length === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada catatan evaluasi kinerja.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {report.evaluations.map((ev) => (
                  <li
                    key={ev.id}
                    className="py-2.5 flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-bold text-primary">
                        {ev.subjectName}{" "}
                        <span className="font-normal text-slate-400">
                          • {ev.periodLabel}
                        </span>
                      </p>
                      {ev.notes && (
                        <p className="text-xs text-slate-600 mt-0.5">
                          {ev.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-secondary/10 text-secondary">
                        {ev.score}/100
                      </span>
                      {canEvaluate && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteEvaluation(ev.id, ev.subjectName)}
                          title="Hapus evaluasi"
                          className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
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
