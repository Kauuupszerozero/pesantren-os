import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Camera, Edit3, Loader2, X } from "lucide-react";
import { supabase } from "../../lib/supabase";

export interface ProfileBiodataAccount {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  photoPath: string | null;
  nip: string | null;
  gender: string | null;
  birthPlace: string | null;
  birthDate: string | null;
  address: string | null;
  education: string | null;
  specialty: string | null;
  joinYear: number | null;
  bioNotes: string | null;
  roles: Array<{ roleName: string }>;
}

interface ProfileBiodataModalProps {
  account: ProfileBiodataAccount | null;
  photoUrl: string | null;
  onClose: () => void;
  onUpdated: () => Promise<void>;
  onError: (msg: string) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function ProfileBiodataModal({
  account,
  photoUrl,
  onClose,
  onUpdated,
  onError,
}: ProfileBiodataModalProps) {
  const [editing, setEditing] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    nip: "",
    gender: "L",
    birth_place: "",
    birth_date: "",
    education: "",
    specialty: "",
    join_year: "",
    address: "",
    bio_notes: "",
  });

  useEffect(() => {
    if (!account) return;
    setEditing(false);
    setForm({
      full_name: account.fullName || "",
      phone: account.phone || "",
      nip: account.nip || "",
      gender: account.gender || "L",
      birth_place: account.birthPlace || "",
      birth_date: account.birthDate || "",
      education: account.education || "",
      specialty: account.specialty || "",
      join_year: account.joinYear ? String(account.joinYear) : "",
      address: account.address || "",
      bio_notes: account.bioNotes || "",
    });
  }, [account]);

  if (!account) return null;

  const handleUploadPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !supabase) return;
    setUploadingPhoto(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const filePath = `profiles/${account.id}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("pesantren-media")
        .upload(filePath, file, { upsert: true });

      if (upErr) {
        onError(`Gagal mengunggah foto profil: ${upErr.message}`);
        return;
      }

      const { error: updErr } = await supabase
        .from("profiles")
        .update({ photo_path: filePath })
        .eq("id", account.id);

      if (updErr) {
        onError(`Gagal menyimpan path foto: ${updErr.message}`);
        return;
      }

      await supabase
        .from("staff")
        .update({ photo_path: filePath })
        .eq("profile_id", account.id);

      await onUpdated();
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !form.full_name.trim()) return;
    setSaving(true);

    const bioPayload = {
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        nip: form.nip.trim() || null,
        gender: form.gender || null,
        birth_place: form.birth_place.trim() || null,
        birth_date: form.birth_date || null,
        education: form.education.trim() || null,
        specialty: form.specialty.trim() || null,
        join_year: form.join_year ? Number(form.join_year) : null,
        address: form.address.trim() || null,
        bio_notes: form.bio_notes.trim() || null,
      };
    const { error: updErr } = await supabase
      .from("profiles")
      .update(bioPayload)
      .eq("id", account.id);
    if (!updErr) {
      await supabase
        .from("staff")
        .update({
          full_name: bioPayload.full_name,
          phone: bioPayload.phone,
          gender: bioPayload.gender,
          birth_place: bioPayload.birth_place,
          birth_date: bioPayload.birth_date,
          education: bioPayload.education,
          specialty: bioPayload.specialty,
          join_year: bioPayload.join_year,
          address: bioPayload.address,
          bio_notes: bioPayload.bio_notes,
        })
        .eq("profile_id", account.id);
    }

    setSaving(false);
    if (updErr) {
      onError(`Gagal menyimpan biodata: ${updErr.message}`);
      return;
    }

    setEditing(false);
    await onUpdated();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 p-5 space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-20 h-20 rounded-2xl bg-primary text-white font-bold text-xl flex items-center justify-center overflow-hidden shrink-0 border-2 border-primary/20 shadow">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={account.fullName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>{getInitials(account.fullName)}</span>
              )}
            </div>

            <div className="min-w-0">
              <h2 className="text-base font-bold text-primary font-heading truncate">
                {account.fullName}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {account.email || "-"}
                {account.nip ? ` • NIP: ${account.nip}` : ""}
              </p>
              <div className="flex flex-wrap gap-1 mt-1.5">
                {account.roles.length > 0 ? (
                  account.roles.map((r, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-semibold"
                    >
                      {r.roleName}
                    </span>
                  ))
                ) : (
                  <span className="text-[10px] text-slate-400">Belum ada jabatan</span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="Tutup biodata"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tombol Foto & Edit */}
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-white text-xs font-semibold cursor-pointer hover:bg-primary/90">
            {uploadingPhoto ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Camera className="w-3.5 h-3.5" />
            )}
            {uploadingPhoto ? "Mengunggah..." : "Ubah / Unggah Foto"}
            <input
              type="file"
              accept="image/*"
              disabled={uploadingPhoto}
              onChange={handleUploadPhoto}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-primary hover:bg-slate-100"
          >
            <Edit3 className="w-3.5 h-3.5" />
            {editing ? "Batal Edit" : "Edit Biodata Staf / Pimpinan"}
          </button>
        </div>

        {editing ? (
          <form onSubmit={handleSave} className="space-y-3 pt-2 border-t border-slate-100 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">No. HP / WhatsApp</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">
                  NIP / Kode Pengajar
                </label>
                <input
                  type="text"
                  value={form.nip}
                  onChange={(e) => setForm({ ...form, nip: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Jenis Kelamin</label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="L">Laki-laki (Ustaz)</option>
                  <option value="P">Perempuan (Ustazah)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Tempat Lahir</label>
                <input
                  type="text"
                  value={form.birth_place}
                  onChange={(e) => setForm({ ...form, birth_place: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Tanggal Lahir</label>
                <input
                  type="date"
                  value={form.birth_date}
                  onChange={(e) => setForm({ ...form, birth_date: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">
                  Pendidikan / Alumnus
                </label>
                <input
                  type="text"
                  value={form.education}
                  onChange={(e) => setForm({ ...form, education: e.target.value })}
                  placeholder="mis: S1 Pendidikan Islam / Alumnus Gontor"
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">
                  Bidang Ajar / Amanah
                </label>
                <input
                  type="text"
                  value={form.specialty}
                  onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                  placeholder="mis: Tahfidz, Fiqih, Pengasuhan"
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Tahun Bergabung</label>
                <input
                  type="number"
                  value={form.join_year}
                  onChange={(e) => setForm({ ...form, join_year: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600">Alamat Lengkap</label>
              <textarea
                rows={2}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600">Catatan Tambahan</label>
              <textarea
                rows={2}
                value={form.bio_notes}
                onChange={(e) => setForm({ ...form, bio_notes: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-secondary text-white text-xs font-semibold hover:bg-secondary/90 disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Simpan Perubahan Biodata
            </button>
          </form>
        ) : (
          <div className="space-y-3 pt-2 border-t border-slate-100 text-xs">
            <div className="grid grid-cols-2 gap-2.5 bg-slate-50 rounded-2xl p-3.5 border border-slate-100">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-semibold">NIP / Kode Staf</p>
                <p className="font-medium text-slate-800">{account.nip || "—"}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-semibold">No. HP / WA</p>
                <p className="font-medium text-slate-800">{account.phone || "—"}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Jenis Kelamin</p>
                <p className="font-medium text-slate-800">
                  {account.gender === "P" ? "Perempuan (Ustazah)" : account.gender === "L" ? "Laki-laki (Ustaz)" : "—"}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Tempat, Tgl Lahir</p>
                <p className="font-medium text-slate-800">
                  {account.birthPlace || "—"}
                  {account.birthDate ? `, ${account.birthDate}` : ""}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Pendidikan / Alumnus</p>
                <p className="font-medium text-slate-800">{account.education || "—"}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Bidang Ajar / Amanah</p>
                <p className="font-medium text-slate-800">{account.specialty || "—"}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Tahun Bergabung</p>
                <p className="font-medium text-slate-800">{account.joinYear || "—"}</p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 p-3.5 space-y-2">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Alamat Lengkap</p>
                <p className="text-slate-700 mt-0.5">{account.address || "—"}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Catatan</p>
                <p className="text-slate-700 mt-0.5">{account.bioNotes || "—"}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
