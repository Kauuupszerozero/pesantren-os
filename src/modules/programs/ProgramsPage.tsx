import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Plus,
  X,
  Trash2,
} from "lucide-react";
import { useAuth } from "../users/AuthContext";
import {
  createActivity,
  createProgram,
  deleteActivity,
  deleteProgram,
  fetchProgramsWithActivities,
  updateActivityProgress,
  type PeriodType,
  type ProgramRecord,
} from "./programsService";

export function ProgramsPage() {
  const { user, hasRole } = useAuth();
  const canManage = hasRole([
    "pimpinan_pondok",
    "admin_sekretariat",
    "kepala_bagian",
  ]);

  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [periodFilter, setPeriodFilter] = useState<PeriodType | "all">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showProgramForm, setShowProgramForm] = useState(false);
  const [title, setTitle] = useState("");
  const [periodType, setPeriodType] = useState<PeriodType>("monthly");
  const [periodLabel, setPeriodLabel] = useState("Desember 2026");
  const [targetSummary, setTargetSummary] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [activeProgramForActivity, setActiveProgramForActivity] = useState<
    string | null
  >(null);
  const [activityTitle, setActivityTitle] = useState("");
  const [activityDate, setActivityDate] = useState(
    new Date().toISOString().slice(0, 10)
  );

  const [editingEvalId, setEditingEvalId] = useState<string | null>(null);
  const [evalNote, setEvalNote] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchProgramsWithActivities(periodFilter);
      setPrograms(data);
    } catch {
      setError("Gagal memuat data program kerja.");
    } finally {
      setLoading(false);
    }
  }, [periodFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateProgram = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim() || !periodLabel.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await createProgram({
        title,
        periodType,
        periodLabel,
        targetSummary,
        userId: user.id,
      });
      setTitle("");
      setTargetSummary("");
      setShowProgramForm(false);
      await loadData();
    } catch {
      setError("Gagal menambah program kerja.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateActivity = async (e: FormEvent, programId: string) => {
    e.preventDefault();
    if (!user || !activityTitle.trim()) return;
    setError(null);
    try {
      await createActivity({
        programId,
        title: activityTitle,
        activityDate,
        userId: user.id,
      });
      setActivityTitle("");
      setActiveProgramForActivity(null);
      await loadData();
    } catch {
      setError("Gagal menambah kegiatan.");
    }
  };

  const handleDeleteProgram = async (id: string, title: string) => {
    if (!canManage) return;
    if (!window.confirm(`Hapus program "${title}" beserta seluruh kegiatannya?`)) return;
    try {
      await deleteProgram(id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus program.");
    }
  };

  const handleDeleteActivity = async (id: string, title: string) => {
    if (!canManage) return;
    if (!window.confirm(`Hapus kegiatan "${title}"?`)) return;
    try {
      await deleteActivity(id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus kegiatan.");
    }
  };

  const handleProgressUpdate = async (
    activityId: string,
    progress: number,
    note: string | null
  ) => {
    setError(null);
    try {
      await updateActivityProgress(activityId, progress, note);
      setEditingEvalId(null);
      await loadData();
    } catch {
      setError("Gagal memperbarui progres kegiatan.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary font-heading">
            M03 • Program Kerja & Kegiatan
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Program tahunan/bulanan, kegiatan harian, progres, dan evaluasi.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setShowProgramForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-secondary text-white text-xs font-semibold hover:bg-secondary-dark"
          >
            {showProgramForm ? (
              <>
                <X className="w-4 h-4" />
                <span>Tutup</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>Program Kerja</span>
              </>
            )}
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showProgramForm && canManage && (
        <form
          onSubmit={handleCreateProgram}
          className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3"
        >
          <h2 className="text-sm font-bold text-primary font-heading">
            Tambah Program Kerja Baru
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Program Kerja
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Program Intensif Tahfidz"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jenis
                </label>
                <select
                  value={periodType}
                  onChange={(e) => setPeriodType(e.target.value as PeriodType)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
                >
                  <option value="monthly">Bulanan</option>
                  <option value="annual">Tahunan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Periode
                </label>
                <input
                  type="text"
                  required
                  value={periodLabel}
                  onChange={(e) => setPeriodLabel(e.target.value)}
                  placeholder="Desember 2026"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Target Capaian (Opsional)
            </label>
            <textarea
              rows={2}
              value={targetSummary}
              onChange={(e) => setTargetSummary(e.target.value)}
              placeholder="Contoh: 100% santri kelas VII menyelesaikan setoran juz 30"
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto bg-secondary hover:bg-secondary-dark disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 rounded-xl inline-flex items-center justify-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitting ? "Menyimpan..." : "Simpan Program"}</span>
          </button>
        </form>
      )}

      <div className="flex items-center gap-1.5">
        {(["all", "monthly", "annual"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setPeriodFilter(tab)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              periodFilter === tab
                ? "bg-primary text-white"
                : "bg-surface border border-slate-200 text-slate-600"
            }`}
          >
            {tab === "all"
              ? "Semua"
              : tab === "monthly"
                ? "Bulanan"
                : "Tahunan"}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-secondary" />
          <span>Memuat program kerja...</span>
        </div>
      ) : programs.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 text-center space-y-2">
          <ClipboardList className="w-7 h-7 text-slate-300 mx-auto" />
          <p className="text-xs text-slate-500">
            Belum ada program kerja tercatat.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {programs.map((prog) => {
            const avgProgress =
              prog.activities.length > 0
                ? Math.round(
                    prog.activities.reduce(
                      (acc, cur) => acc + cur.progressPercent,
                      0
                    ) / prog.activities.length
                  )
                : 0;

            return (
              <section
                key={prog.id}
                className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                        {prog.periodType === "annual" ? "Tahunan" : "Bulanan"} •{" "}
                        {prog.periodLabel}
                      </span>
                      <span className="text-[11px] font-bold text-secondary">
                        {avgProgress}%
                      </span>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteProgram(prog.id, prog.title)}
                          title="Hapus program"
                          className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <h2 className="text-sm font-bold text-primary font-heading mt-1.5">
                      {prog.title}
                    </h2>
                    {prog.targetSummary && (
                      <p className="text-xs text-slate-600 mt-0.5">
                        Target: {prog.targetSummary}
                      </p>
                    )}
                  </div>

                  {canManage && (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveProgramForActivity(
                          activeProgramForActivity === prog.id ? null : prog.id
                        )
                      }
                      className="text-xs font-semibold text-secondary inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-secondary/10"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Kegiatan</span>
                    </button>
                  )}
                </div>

                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-secondary transition-all"
                    style={{ width: `${avgProgress}%` }}
                  />
                </div>

                {activeProgramForActivity === prog.id && (
                  <form
                    onSubmit={(e) => void handleCreateActivity(e, prog.id)}
                    className="bg-canvas rounded-xl p-3 flex flex-col sm:flex-row gap-2"
                  >
                    <input
                      type="text"
                      required
                      value={activityTitle}
                      onChange={(e) => setActivityTitle(e.target.value)}
                      placeholder="Nama kegiatan harian..."
                      className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                    />
                    <input
                      type="date"
                      value={activityDate}
                      onChange={(e) => setActivityDate(e.target.value)}
                      className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-lg bg-primary text-white text-xs font-semibold"
                    >
                      Simpan
                    </button>
                  </form>
                )}

                {prog.activities.length > 0 ? (
                  <div className="divide-y divide-slate-100 pt-1">
                    {prog.activities.map((act) => (
                      <div key={act.id} className="py-2.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-primary flex items-center gap-1.5">
                              {act.progressPercent === 100 && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-secondary shrink-0" />
                              )}
                              <span>{act.title}</span>
                            </p>
                            <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                              <Calendar className="w-3 h-3" />
                              <span>
                                {new Date(act.activityDate).toLocaleDateString(
                                  "id-ID"
                                )}{" "}
                                • Progres: {act.progressPercent}%
                              </span>
                            </p>
                            {act.evaluationNote && (
                              <p className="text-[11px] text-slate-600 mt-1 bg-canvas px-2.5 py-1.5 rounded-lg">
                                Evaluasi: {act.evaluationNote}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {act.progressPercent < 100 && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleProgressUpdate(
                                    act.id,
                                    Math.min(100, act.progressPercent + 25),
                                    act.evaluationNote
                                  )
                                }
                                className="px-2 py-1 rounded-lg bg-secondary/10 text-secondary text-[11px] font-semibold"
                              >
                                +25%
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEvalId(
                                  editingEvalId === act.id ? null : act.id
                                );
                                setEvalNote(act.evaluationNote ?? "");
                              }}
                              className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold"
                            >
                              Evaluasi
                            </button>
                          </div>
                        </div>

                        {editingEvalId === act.id && (
                          <div className="flex gap-2 pt-1">
                            <input
                              type="text"
                              value={evalNote}
                              onChange={(e) => setEvalNote(e.target.value)}
                              placeholder="Tulis catatan evaluasi kegiatan..."
                              className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-300"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                void handleProgressUpdate(
                                  act.id,
                                  act.progressPercent,
                                  evalNote
                                )
                              }
                              className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold"
                            >
                              Simpan
                            </button>
                          </div>
                        )}
                        {canManage && (
                          <div className="pt-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() => void handleDeleteActivity(act.id, act.title)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Hapus Kegiatan</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">
                    Belum ada kegiatan pada program ini.
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
