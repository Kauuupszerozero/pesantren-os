import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  Printer,
  Search,
  X,
  Trash2,
} from "lucide-react";
import { useAuth } from "../users/AuthContext";
import {
  createLetter,
  createLetterSignedUrl,
  deleteLetter,
  fetchLetters,
  updateLetterStatus,
  type LetterRecord,
  type LetterType,
} from "./administrationService";

const STATUS_LABEL: Record<LetterRecord["status"], string> = {
  draft: "Draf",
  pending_approval: "Menunggu Persetujuan",
  approved: "Disetujui",
  archived: "Diarsipkan",
};

export function AdministrationPage() {
  const { user, hasRole } = useAuth();
  const canCreate = hasRole([
    "pimpinan_pondok",
    "admin_sekretariat",
    "kepala_bagian",
  ]);
  const canApprove = hasRole(["pimpinan_pondok", "admin_sekretariat"]);

  const [letters, setLetters] = useState<LetterRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<LetterType | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [letterType, setLetterType] = useState<LetterType>("incoming");
  const [classification, setClassification] = useState("umum");
  const [subject, setSubject] = useState("");
  const [senderOrRecipient, setSenderOrRecipient] = useState("");
  const [letterDate, setLetterDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [summary, setSummary] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLetters(typeFilter, searchQuery);
      setLetters(data);
    } catch {
      setError("Gagal memuat data persuratan.");
    } finally {
      setLoading(false);
    }
  }, [typeFilter, searchQuery]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !subject.trim() || !senderOrRecipient.trim()) return;

    setSubmitting(true);
    setError(null);
    try {
      await createLetter({
        letterType,
        classification,
        subject,
        senderOrRecipient,
        letterDate,
        summary,
        file,
        userId: user.id,
      });
      setSubject("");
      setSenderOrRecipient("");
      setSummary("");
      setFile(null);
      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan data surat."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteLetter = async (id: string, letterNo: string, filePath?: string | null) => {
    if (!canApprove) return;
    if (!window.confirm(`Hapus permanen surat "${letterNo}"?`)) return;
    try {
      await deleteLetter(id, filePath);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus surat.");
    }
  };

  const handleStatusChange = async (
    id: string,
    status: LetterRecord["status"]
  ) => {
    if (!user) return;
    setError(null);
    try {
      await updateLetterStatus(id, status, user.id);
      await loadData();
    } catch {
      setError("Gagal memperbarui status surat.");
    }
  };

  const handleOpenFile = async (filePath: string) => {
    setError(null);
    try {
      const url = await createLetterSignedUrl(filePath);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      setError("Gagal membuka dokumen privat.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary font-heading">
            M02 • Administrasi & Persuratan
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Surat masuk, surat keluar, nomor otomatis, dan arsip privat.
          </p>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-surface text-xs font-semibold text-primary hover:bg-slate-50"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / PDF</span>
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-secondary text-white text-xs font-semibold hover:bg-secondary-dark"
            >
              {showForm ? (
                <>
                  <X className="w-4 h-4" />
                  <span>Tutup</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Catat Surat</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showForm && canCreate && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3 print:hidden"
        >
          <h2 className="text-sm font-bold text-primary font-heading">
            Formulir Catat Surat Baru
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jenis Surat
              </label>
              <select
                value={letterType}
                onChange={(e) => setLetterType(e.target.value as LetterType)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
              >
                <option value="incoming">Surat Masuk</option>
                <option value="outgoing">Surat Keluar</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Klasifikasi
              </label>
              <select
                value={classification}
                onChange={(e) => setClassification(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
              >
                <option value="umum">Umum</option>
                <option value="undangan">Undangan</option>
                <option value="keputusan">Keputusan / SK</option>
                <option value="izin">Perizinan</option>
                <option value="keuangan">Keuangan</option>
                <option value="akademik">Akademik</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal Surat
              </label>
              <input
                type="date"
                value={letterDate}
                onChange={(e) => setLetterDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Perihal Surat
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Contoh: Undangan Rapat Wali Santri"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {letterType === "incoming" ? "Pengirim" : "Tujuan / Penerima"}
              </label>
              <input
                type="text"
                required
                value={senderOrRecipient}
                onChange={(e) => setSenderOrRecipient(e.target.value)}
                placeholder="Nama instansi atau perorangan"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ringkasan (Opsional)
            </label>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Catatan singkat isi surat..."
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Lampiran Dokumen (PDF/Gambar, Opsional)
            </label>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto bg-secondary hover:bg-secondary-dark disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 rounded-xl inline-flex items-center justify-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {submitting
                ? "Menyimpan..."
                : "Simpan & Buat Nomor Otomatis"}
            </span>
          </button>
        </form>
      )}

      <div className="bg-surface rounded-2xl border border-slate-200 p-3 flex flex-col sm:flex-row gap-2 print:hidden">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nomor surat, perihal, atau pengirim..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-secondary"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {(["all", "incoming", "outgoing"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setTypeFilter(tab)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition ${
                typeFilter === tab
                  ? "bg-primary text-white"
                  : "bg-canvas text-slate-600 hover:text-primary"
              }`}
            >
              {tab === "all"
                ? "Semua"
                : tab === "incoming"
                  ? "Masuk"
                  : "Keluar"}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="bg-surface rounded-2xl border border-slate-200 p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-secondary" />
            <span>Memuat arsip surat...</span>
          </div>
        ) : letters.length === 0 ? (
          <div className="bg-surface rounded-2xl border border-slate-200 p-8 text-center space-y-2">
            <FileText className="w-7 h-7 text-slate-300 mx-auto" />
            <p className="text-xs text-slate-500">
              Belum ada surat yang sesuai dengan filter.
            </p>
          </div>
        ) : (
          letters.map((item) => (
            <article
              key={item.id}
              className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-lg bg-primary/5 text-primary border border-primary/15">
                    {item.letterNumber}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      item.letterType === "incoming"
                        ? "bg-sky-50 text-sky-700 border border-sky-200"
                        : "bg-amber-50 text-amber-800 border border-amber-200"
                    }`}
                  >
                    {item.letterType === "incoming"
                      ? "Surat Masuk"
                      : "Surat Keluar"}
                  </span>
                </div>

                <span
                  className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${
                    item.status === "approved"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : item.status === "archived"
                        ? "bg-slate-100 text-slate-600"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                  }`}
                >
                  {STATUS_LABEL[item.status]}
                </span>
              </div>

              <div>
                <h3 className="text-sm font-bold text-primary font-heading">
                  {item.subject}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {item.letterType === "incoming" ? "Dari" : "Kepada"}:{" "}
                  <strong>{item.senderOrRecipient}</strong> •{" "}
                  {new Date(item.letterDate).toLocaleDateString("id-ID")}
                </p>
                {item.summary && (
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {item.summary}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 print:hidden">
                {item.filePath && (
                  <button
                    type="button"
                    onClick={() => void handleOpenFile(item.filePath!)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-canvas text-primary text-xs font-semibold border border-slate-200"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Buka Dokumen</span>
                  </button>
                )}

                {canApprove && item.status === "pending_approval" && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleStatusChange(item.id, "approved")
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-secondary/10 text-secondary text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Setujui</span>
                  </button>
                )}

                {canApprove && item.status === "approved" && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleStatusChange(item.id, "archived")
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>Arsipkan</span>
                  </button>
                )}

                {canApprove && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleDeleteLetter(item.id, item.letterNumber, item.filePath)
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
