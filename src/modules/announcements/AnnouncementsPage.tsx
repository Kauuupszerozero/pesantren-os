import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Archive,
  Loader2,
  Megaphone,
  Pin,
  Plus,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";

type AudienceType = "all" | "staff_only" | "wali_santri";

interface AnnouncementRow {
  id: string;
  title: string;
  content: string;
  audience: AudienceType;
  is_pinned: boolean;
  created_at: string;
}

const AUDIENCE_LABEL: Record<AudienceType, string> = {
  all: "Semua Pengguna",
  staff_only: "Internal Pengurus",
  wali_santri: "Wali Santri",
};

export function AnnouncementsPage() {
  const { user, hasRole } = useAuth();
  const canPublish = hasRole([
    "pimpinan_pondok",
    "admin_sekretariat",
    "kepala_bagian",
  ]);

  const [items, setItems] = useState<AnnouncementRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [audience, setAudience] = useState<AudienceType>("all");
  const [isPinned, setIsPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("announcements")
      .select("id, title, content, audience, is_pinned, created_at")
      .eq("is_active", true)
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false });

    if (err) {
      setError("Gagal memuat pengumuman.");
    } else {
      setItems((data as AnnouncementRow[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !title.trim() || !content.trim()) return;
    setSubmitting(true);
    setError(null);

    const { error: err } = await supabase.from("announcements").insert({
      title: title.trim(),
      content: content.trim(),
      audience,
      is_pinned: isPinned,
      published_by: user.id,
    });

    if (err) {
      setError("Gagal menerbitkan pengumuman.");
    } else {
      setTitle("");
      setContent("");
      setIsPinned(false);
      setShowForm(false);
      await loadData();
    }
    setSubmitting(false);
  };

  const handleArchive = async (id: string) => {
    if (!supabase) return;
    await supabase
      .from("announcements")
      .update({ is_active: false })
      .eq("id", id);
    await loadData();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary font-heading">
            M06 • Komunikasi & Informasi
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pengumuman resmi pesantren & pengiriman notifikasi otomatis.
          </p>
        </div>

        {canPublish && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-secondary text-white text-xs font-semibold"
          >
            {showForm ? (
              <>
                <X className="w-4 h-4" />
                <span>Tutup</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>Pengumuman</span>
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

      {showForm && canPublish && (
        <form
          onSubmit={handlePublish}
          className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3"
        >
          <h2 className="text-sm font-bold text-primary font-heading">
            Terbitkan Pengumuman Baru
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Judul Pengumuman
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Jadwal Libur Awal Ramadhan"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Target Audiens
              </label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as AudienceType)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
              >
                <option value="all">Semua Pengguna</option>
                <option value="staff_only">Internal Pengurus</option>
                <option value="wali_santri">Wali Santri</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Isi Pengumuman
            </label>
            <textarea
              rows={3}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tulis informasi resmi pesantren..."
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Sematkan di bagian atas (Penting)</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto bg-secondary hover:bg-secondary-dark disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 rounded-xl inline-flex items-center justify-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitting ? "Menerbitkan..." : "Terbitkan & Kirim Notifikasi"}</span>
          </button>
        </form>
      )}

      {loading ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-secondary" />
          <span>Memuat pengumuman...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 text-center space-y-2">
          <Megaphone className="w-7 h-7 text-slate-300 mx-auto" />
          <p className="text-xs text-slate-500">
            Belum ada pengumuman aktif.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <article
              key={item.id}
              className={`bg-surface rounded-2xl border p-4 space-y-2 ${
                item.is_pinned ? "border-accent" : "border-slate-200"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {item.is_pinned && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                      <Pin className="w-3 h-3" />
                      <span>Penting</span>
                    </span>
                  )}
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/5 text-primary">
                    {AUDIENCE_LABEL[item.audience]}
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">
                  {new Date(item.created_at).toLocaleDateString("id-ID")}
                </span>
              </div>

              <h2 className="text-sm font-bold text-primary font-heading">
                {item.title}
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                {item.content}
              </p>

              {canPublish && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => void handleArchive(item.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-red-600"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>Arsipkan</span>
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
