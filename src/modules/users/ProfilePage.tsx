import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Loader2,
  LogOut,
  Shield,
  User,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "./AuthContext";

export function ProfilePage() {
  const { user, profile, roles, hasRole, signOut, refreshProfile } = useAuth();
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
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [pendingPhotoFile, setPendingPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setFullName(profile?.fullName ?? "");
    setPhone(profile?.phone ?? "");
  }, [profile]);

  const handleSelectPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;
    setPendingPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    setFeedback(null);
    e.target.value = "";
  };

  const handleCancelPhoto = () => {
    setPendingPhotoFile(null);
    setPhotoPreview(null);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user) return;
    setFeedback(null);
    setSaving(true);

    let nextPhotoPath = profile?.photoPath ?? null;

    if (!isWaliOnly && pendingPhotoFile) {
      const ext = pendingPhotoFile.name.split(".").pop()?.toLowerCase() || "jpg";
      const filePath = `profiles/${user.id}/${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from("pesantren-media")
        .upload(filePath, pendingPhotoFile, { upsert: true });

      if (uploadErr) {
        setSaving(false);
        setFeedback({
          type: "error",
          text: `Gagal mengunggah foto: ${uploadErr.message}`,
        });
        return;
      }
      nextPhotoPath = filePath;
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        photo_path: nextPhotoPath,
      })
      .eq("id", user.id);

    setSaving(false);

    if (error) {
      setFeedback({ type: "error", text: "Gagal menyimpan profil." });
      return;
    }

    setPendingPhotoFile(null);
    setPhotoPreview(null);
    await supabase
      .from("staff")
      .update({
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        photo_path: nextPhotoPath,
      })
      .eq("profile_id", user.id);

    await refreshProfile();
    setFeedback({
      type: "success",
      text: "Profil dan foto berhasil diperbarui.",
    });
  };

  const displayedAvatar = photoPreview || profile?.photoUrl || null;

  return (
    <div className="space-y-4">
      <section className="bg-surface rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-primary text-accent flex items-center justify-center shrink-0 overflow-hidden border border-slate-200 shadow-xs">
            {profile?.photoUrl ? (
              <img
                src={profile.photoUrl}
                alt={profile.fullName || "Foto Profil"}
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-6 h-6" />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-primary font-heading truncate">
              {profile?.fullName || "Pengguna PESANTREN OS"}
            </h1>
            <p className="text-xs text-slate-500 truncate">
              {user?.email ?? "-"}
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100">
          <p className="text-xs font-semibold text-slate-600 mb-2 flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-secondary" />
            Peran & Hak Akses Aktif
          </p>
          {roles.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {roles.map((r) => (
                <span
                  key={r.roleCode}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-secondary/10 text-secondary border border-secondary/20"
                >
                  {r.roleName}
                  {r.departmentName ? ` • ${r.departmentName}` : ""}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              Belum ada peran yang ditetapkan. Hubungi Admin/Sekretariat untuk
              penugasan role.
            </p>
          )}
        </div>
      </section>

      <section className="bg-surface rounded-2xl border border-slate-200 p-5 space-y-4">
        <h2 className="text-sm font-bold text-primary font-heading">
          Perbarui Data Diri
        </h2>

        {feedback && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs flex items-center gap-2 border ${
              feedback.type === "success"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-red-50 text-red-700 border-red-200"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-3">
          {/* Foto Profil + Preview Sebelum Publish (Khusus Staf, Pengajar & Pimpinan) */}
          {!isWaliOnly && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Foto Profil (Preview Sebelum Simpan)
            </label>
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="w-16 h-16 rounded-2xl bg-primary text-accent flex items-center justify-center overflow-hidden shrink-0 border border-slate-200">
                {displayedAvatar ? (
                  <img
                    src={displayedAvatar}
                    alt="Preview foto profil"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-7 h-7" />
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-secondary text-white text-xs font-semibold cursor-pointer hover:bg-secondary/90">
                    <Camera className="w-3.5 h-3.5" />
                    Pilih Foto
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleSelectPhoto}
                      className="hidden"
                    />
                  </label>

                  {pendingPhotoFile && (
                    <button
                      type="button"
                      onClick={handleCancelPhoto}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Batal
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-slate-500 truncate">
                  {pendingPhotoFile
                    ? `Preview: ${pendingPhotoFile.name} — klik Simpan Perubahan untuk publish`
                    : "Disarankan rasio 1:1 (maks. 500 KB)"}
                </p>
              </div>
            </div>
          </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Lengkap
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Contoh: Ust. Ahmad Fauzi"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-secondary/30 focus:border-secondary"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nomor WhatsApp / HP
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-secondary/30 focus:border-secondary"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-primary hover:bg-primary-light disabled:opacity-50 text-white text-sm font-semibold py-2.5 rounded-xl transition flex items-center justify-center gap-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{saving ? "Menyimpan..." : "Simpan Perubahan"}</span>
          </button>
        </form>
      </section>

      <section className="bg-surface rounded-2xl border border-slate-200 p-5">
        {!confirmLogout ? (
          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            className="w-full border border-red-200 text-red-600 hover:bg-red-50 text-sm font-semibold py-2.5 rounded-xl transition flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar dari Akun</span>
          </button>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-slate-600 text-center">
              Yakin ingin mengakhiri sesi di perangkat ini?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmLogout(false)}
                className="py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="py-2.5 rounded-xl bg-red-600 text-white text-xs font-semibold"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Tentang Aplikasi &amp; Lisensi
        </h2>
        <div className="space-y-1.5 text-xs text-slate-600">
          <div className="flex items-center justify-between gap-2">
            <span>Aplikasi</span>
            <strong className="text-primary">PESANTREN OS</strong>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Lisensi</span>
            <strong className="text-primary">Proprietary (All Rights Reserved)</strong>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Pemegang Hak Cipta</span>
            <strong className="text-primary">AlKauuups</strong>
          </div>
        </div>
        <p className="pt-2 border-t border-slate-100 text-center text-[10.5px] text-slate-400">
          &copy; 2026 PESANTREN OS &bull; Seluruh Hak Dilindungi
        </p>
      </section>
    </div>
  );
}
