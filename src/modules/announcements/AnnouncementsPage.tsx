import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Archive,
  Edit3,
  Image as ImageIcon,
  Loader2,
  Megaphone,
  Pin,
  Plus,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";

type AudienceType = "all" | "staff_only" | "wali_santri";
type MediaType = "image" | "video";

interface AnnouncementRow {
  id: string;
  title: string;
  content: string;
  audience: AudienceType;
  is_pinned: boolean;
  media_path: string | null;
  media_type: MediaType | null;
  media_name: string | null;
  created_at: string;
  signedUrl?: string | null;
}

const AUDIENCE_LABEL: Record<AudienceType, string> = {
  all: "Semua Pengguna",
  staff_only: "Internal Pengurus",
  wali_santri: "Wali Santri",
};

const MAX_MEDIA_BYTES = 50 * 1024 * 1024; // 50 MB

export function AnnouncementsPage() {
  const { user, hasRole } = useAuth();
  const canManage = hasRole(["pimpinan_pondok", "admin_it"]);

  const [items, setItems] = useState<AnnouncementRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [audience, setAudience] = useState<AudienceType>("all");
  const [isPinned, setIsPinned] = useState(false);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [existingMediaPath, setExistingMediaPath] = useState<string | null>(
    null
  );
  const [existingMediaType, setExistingMediaType] = useState<MediaType | null>(
    null
  );
  const [existingMediaName, setExistingMediaName] = useState<string | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setContent("");
    setAudience("all");
    setIsPinned(false);
    setMediaFile(null);
    setExistingMediaPath(null);
    setExistingMediaType(null);
    setExistingMediaName(null);
  };

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);

    const { data, error: err } = await supabase
      .from("announcements")
      .select(
        "id, title, content, audience, is_pinned, media_path, media_type, media_name, created_at"
      )
      .eq("is_active", true)
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false });

    if (err) {
      setError("Gagal memuat pengumuman.");
      setLoading(false);
      return;
    }

    const rows = (data as AnnouncementRow[]) ?? [];
    const withUrls = await Promise.all(
      rows.map(async (item) => {
        if (!item.media_path || !supabase) return item;
        const { data: signed } = await supabase.storage
          .from("pesantren-media")
          .createSignedUrl(item.media_path, 3600);
        return { ...item, signedUrl: signed?.signedUrl ?? null };
      })
    );

    setItems(withUrls);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleStartEdit = (item: AnnouncementRow) => {
    setEditingId(item.id);
    setTitle(item.title);
    setContent(item.content);
    setAudience(item.audience);
    setIsPinned(item.is_pinned);
    setMediaFile(null);
    setExistingMediaPath(item.media_path);
    setExistingMediaType(item.media_type);
    setExistingMediaName(item.media_name);
    setShowForm(true);
    setError(null);
  };

  const handlePublishOrUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !title.trim() || !content.trim()) return;

    if (mediaFile && mediaFile.size > MAX_MEDIA_BYTES) {
      setError("Ukuran file foto/video maksimal 50 MB.");
      return;
    }

    setSubmitting(true);
    setError(null);

    let finalMediaPath = existingMediaPath;
    let finalMediaType = existingMediaType;
    let finalMediaName = existingMediaName;

    if (mediaFile) {
      const isVideo = mediaFile.type.startsWith("video/");
      const isImage = mediaFile.type.startsWith("image/");
      if (!isVideo && !isImage) {
        setError("Format file harus berupa foto atau video.");
        setSubmitting(false);
        return;
      }

      const ext = mediaFile.name.split(".").pop() || (isVideo ? "mp4" : "jpg");
      const storagePath = `announcements/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("pesantren-media")
        .upload(storagePath, mediaFile, {
          contentType: mediaFile.type,
          upsert: false,
        });

      if (uploadErr) {
        setError(`Gagal mengunggah media: ${uploadErr.message}`);
        setSubmitting(false);
        return;
      }

      finalMediaPath = storagePath;
      finalMediaType = isVideo ? "video" : "image";
      finalMediaName = mediaFile.name;
    }

    if (editingId) {
      const { error: updateErr } = await supabase
        .from("announcements")
        .update({
          title: title.trim(),
          content: content.trim(),
          audience,
          is_pinned: isPinned,
          media_path: finalMediaPath,
          media_type: finalMediaType,
          media_name: finalMediaName,
        })
        .eq("id", editingId);

      if (updateErr) {
        setError("Gagal memperbarui pengumuman.");
        setSubmitting(false);
        return;
      }
    } else {
      const { error: insertErr } = await supabase.from("announcements").insert({
        title: title.trim(),
        content: content.trim(),
        audience,
        is_pinned: isPinned,
        media_path: finalMediaPath,
        media_type: finalMediaType,
        media_name: finalMediaName,
        published_by: user.id,
      });

      if (insertErr) {
        setError("Gagal menerbitkan pengumuman.");
        setSubmitting(false);
        return;
      }
    }

    resetForm();
    setShowForm(false);
    setSubmitting(false);
    await loadData();
  };

  const handleDeleteAnnouncement = async (item: AnnouncementRow) => {
    if (!supabase || !canManage) return;
    if (!window.confirm(`Hapus permanen pengumuman "${item.title}"?`)) return;
    if (item.media_path) {
      await supabase.storage.from("pesantren-media").remove([item.media_path]);
    }
    const { error: delErr } = await supabase
      .from("announcements")
      .delete()
      .eq("id", item.id);
    if (delErr) {
      setError(`Gagal menghapus pengumuman: ${delErr.message}`);
      return;
    }
    await loadData();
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
            Informasi kegiatan pesantren, dokumentasi foto/video, dan pengumuman resmi.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => {
              if (showForm) {
                resetForm();
                setShowForm(false);
              } else {
                resetForm();
                setShowForm(true);
              }
            }}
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

      {showForm && canManage && (
        <form
          onSubmit={handlePublishOrUpdate}
          className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3"
        >
          <h2 className="text-sm font-bold text-primary font-heading">
            {editingId ? "Edit Pengumuman" : "Terbitkan Pengumuman Baru"}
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
                placeholder="Contoh: Dokumentasi Kegiatan Ramadhan"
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
              placeholder="Tulis informasi lengkap untuk orang tua dan pengurus..."
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Lampiran Foto / Video (Opsional, maks. 50 MB)
            </label>
            <input
              type="file"
              accept="image/*,video/*"
              onChange={(e) => setMediaFile(e.target.files?.[0] ?? null)}
              className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/15"
            />
            {existingMediaPath && !mediaFile && (
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 bg-canvas px-3 py-1.5 rounded-lg">
                <span className="inline-flex items-center gap-1.5 truncate">
                  {existingMediaType === "video" ? (
                    <Video className="w-3.5 h-3.5 text-secondary shrink-0" />
                  ) : (
                    <ImageIcon className="w-3.5 h-3.5 text-secondary shrink-0" />
                  )}
                  <span className="truncate">
                    Media saat ini: {existingMediaName || "Terlampir"}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setExistingMediaPath(null);
                    setExistingMediaType(null);
                    setExistingMediaName(null);
                  }}
                  className="text-red-600 font-semibold ml-2 shrink-0"
                >
                  Hapus Media
                </button>
              </div>
            )}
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
            <span>
              {submitting
                ? "Menyimpan..."
                : editingId
                  ? "Simpan Perubahan"
                  : "Terbitkan & Kirim Notifikasi"}
            </span>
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
              className={`bg-surface rounded-2xl border p-4 space-y-2.5 ${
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

              {item.signedUrl && item.media_type === "image" && (
                <img
                  src={item.signedUrl}
                  alt={item.title}
                  className="w-full max-h-80 object-cover rounded-xl border border-slate-200"
                />
              )}

              {item.signedUrl && item.media_type === "video" && (
                <video
                  src={item.signedUrl}
                  controls
                  playsInline
                  className="w-full max-h-80 rounded-xl border border-slate-200 bg-black"
                />
              )}

              {canManage && (
                <div className="pt-1 flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => handleStartEdit(item)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:text-secondary"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleArchive(item.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-amber-600"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>Arsipkan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAnnouncement(item)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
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
